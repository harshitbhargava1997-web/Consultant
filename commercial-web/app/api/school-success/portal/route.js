import {withRequest} from '@/lib/school-success/server';
import { classifyImportRows } from '@/lib/school-success/consultant-schools';
// Loaded when needed: only consultants adding or importing schools use it.
const consultantStore = () => import('@/lib/school-success/consultant-store');
import { ensureCrmArchive, applyCrmArchive } from '@/lib/school-success/crm-archive';
import { loadArchives, isArchived, removedSchools, directoryChanges } from '@/lib/school-success/directory';
import { env } from '@/lib/school-success/environment';
import { r2UploadsConfigured, loadR2Config } from '@/lib/school-success/r2-evidence';
import { ticketSchema } from '@/lib/school-success/crm';
import { reportSettingsSchema, defaultReportSettings } from '@/lib/school-success/reports';
import { gateway, publicBase } from '@/lib/school-success/live';
import { mapLive } from '@/lib/school-success/live-mapping';
import { actor, database, checkOrigin, failure, assertSchool, assertConsultant, schoolTeachers, streamJson } from '@/lib/school-success/server';
import { schemas } from '@/lib/school-success/domain';
import { attachReflectionText, reflectionFetcher } from '@/lib/school-success/reflection-text';
import { r2Request } from '@/lib/school-success/r2-evidence';
import { service } from '@/lib/school-success/database';
import { configStore } from '@/lib/school-success/teacher-pin';
// Published academic planner holidays count as school holidays in reports (owner decision, 7 December 2026).
import { plannerCalendars, SUMMARY_PREFIX } from '@/lib/school-success/academic-planner';
import { ensureShortLink, shortUrl } from '@/lib/school-success/short-link';
// Teachers' plan edits are shown, cancelled plans leave the lists (plan-changes.js, 4 December 2026).
import {loadPlanChanges} from '@/lib/school-success/plan-change-store';
// Saved lesson plans are kept for the period they are planned for, even when saved earlier (1 December 2026).
import { inReportPeriod } from '@/lib/school-success/lesson-plan-items';
import { listVisits } from '@/lib/school-success/classroom-visits-store';
import { observationEntry } from '@/lib/school-success/classroom-visits';
import { assertMemberEmailFree } from '@/lib/school-success/module-access';
// Per-school feature switches (13 December 2026): school leaders' screens show a feature only when it is switched on.
import { schoolFeatures } from '@/lib/school-success/features';
async function hash(s) { return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))).map(x => x.toString(16).padStart(2, '0')).join(''); }
async function handlerGET(req) {
    try {
        const started=performance.now(),a=await actor(req),authDone=performance.now(),db=database(),url=new URL(req.url),today=new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'});
        const from=url.searchParams.get('from')||today.slice(0,8)+'01',to=url.searchParams.get('to')||today,admin=a.role==='admin';
        // Teacher links use lesson lookup for their saved work. The landing page needs only identity and upload settings.
        if (a.role === 'school-teacher' && url.searchParams.get('view') === 'teacher') {
            const config = await loadR2Config(env, db);
            return streamJson({actor: {...a, allowedSchools: undefined, userId: undefined}, entries: [], members: [],
                roster: a.teachers.map(name => ({name, school: a.school})), period: {from, to},
                source: 'Vision · School Success', uploadsEnabled: r2UploadsConfigured(config), mediaPublicBase: publicBase(),
                teacherSubmissionsEnabled: true, importsEnabled: false
            }, {headers: {'Server-Timing': `auth;dur=${(authDone-started).toFixed(1)}, total;dur=${(performance.now()-started).toFixed(1)}`}});
        }
        const rawTask=gateway({action:'read',from,to}),mappedTask=rawTask.then(async raw=>mapLive({...raw,records:(await loadPlanChanges(raw.records)).records},publicBase()));
        // A planner read that fails never stops the portal: reports then use the saved school calendars only.
        const plannerTask = admin ? Promise.resolve().then(() => configStore(service()).list(SUMMARY_PREFIX)).catch(() => []) : Promise.resolve([]);
        // Shared classroom visits (7 December 2026) join the old observations in reports; a failed read never stops the portal.
        const visitTask = admin ? Promise.resolve().then(() => listVisits(configStore(service()), { schools: a.allowedSchools || null, from, to, viewer: { kind: 'leader', owner: '-' } })).catch(() => []) : Promise.resolve([]);
        const featureTask = a.leader ? schoolFeatures(configStore(service()), a.allowedSchools || []) : Promise.resolve(undefined);
        const [mapped,localRows,saved,allMemberRows,archiveRows,config,crmArchive]=await Promise.all([
         mappedTask,admin?db.prepare("SELECT * FROM portal_entries WHERE kind='school'").all():{results:[]},
         admin?db.prepare("SELECT value FROM portal_config WHERE key='reportSettings'").first():null,
         admin?db.prepare('SELECT * FROM portal_members ORDER BY school,name').all():{results:[]},
         loadArchives(db),loadR2Config(env,db),admin&&!a.leader?ensureCrmArchive(db,async()=>(await mappedTask).entries):{ids:[]}
        ]);
        const raw=await rawTask,dataDone=performance.now();
        const local=localRows.results.map(r=>({...JSON.parse(r.payload),id:r.id,kind:r.kind,version:r.version}));
        // Removed schools (30 November 2026) are left out of everything below; their records stay stored.
        const removed=removedSchools(archiveRows),kept=s=>!removed.has(s);
        const allEntries=[...applyCrmArchive(mapped.entries,crmArchive).filter(r=>r.kind!=='submission'||r.date>=from&&r.date<=to||inReportPeriod(r,from,to)),...local.filter(r=>!a.allowedSchools||a.allowedSchools.includes(r.school)),...(await visitTask).map(observationEntry)].filter(r=>kept(r.school||r.name));
        const parsed = reportSettingsSchema.safeParse(saved ? JSON.parse(saved.value) : null);
        const reportSettings = parsed.success ? parsed.data : defaultReportSettings;
        const saved_calendars = Object.fromEntries((raw.calendars || []).map((r) => [r.school, Array.isArray(r.calendar_dates) ? r.calendar_dates : []]));
        const planned = plannerCalendars(await plannerTask);
        const calendars = Object.fromEntries([...new Set([...Object.keys(saved_calendars), ...Object.keys(planned)])].filter(s => !a.allowedSchools || a.allowedSchools.includes(s)).map(s => [s, [...new Set([...(saved_calendars[s] || []), ...(planned[s] || [])])].sort()]));
        const allMembers=allMemberRows.results.filter(r=>(!a.allowedSchools||a.allowedSchools.includes(r.school))&&kept(r.school));
        const archives = archiveRows.filter(r=>(!a.allowedSchools||a.allowedSchools.includes(r.school))&&kept(r.school)), active = (r) => !isArchived(archives, r.school || r.name, r.teacher || '');
        const entries = allEntries.filter(active), members = allMembers.filter((r) => !isArchived(archives, r.school, r.name));
        const roster = [...new Map([...mapped.roster.filter(r => kept(r.school)), ...allMembers].map((r) => [JSON.stringify([r.school, r.name]), { school: r.school, name: r.name }])).values()];
        const activeRoster = roster.filter(r => !isArchived(archives, r.school, r.name));
        const directory = a.role === 'admin' ? { archives, schools: [...new Set([...allEntries.map(r => r.school || r.name), ...roster.map(r => r.school), ...archives.map(r => r.school)])].filter(Boolean).sort(), teachers: [...new Map([...roster, ...archives.filter(r => r.kind === 'teacher').map(r => ({ school: r.school, name: r.teacher }))].map(r => [JSON.stringify([r.school, r.name]), r])).values()], members: allMembers, removed: a.isSuperAdmin ? archiveRows.filter(r => r.kind === 'school' && r.archived && r.removed).map(r => ({ school: r.school, removedAt: r.removedAt || r.updatedAt || '', removedBy: r.removedByName || r.removedBy || '' })).sort((x, y) => x.school.localeCompare(y.school)) : undefined } : undefined;
        const visibleEntries = a.role === 'admin' ? entries : entries.filter(r => (r.kind === 'school' && (r.school || r.name) === a.school) || (r.kind === 'submission' && r.school === a.school && r.teacher === a.name && (a.role !== 'school-teacher' || r.uploadedBy === a.email))), archivedEntries = a.role === 'admin' ? allEntries.filter(r => !active(r)) : undefined;
        // Written after-class reflections are small server-built documents in the lesson's evidence folder;
        // attach their text for the records this caller is already allowed to read.
        await attachReflectionText([...visibleEntries, ...(archivedEntries || [])], reflectionFetcher({ base: publicBase(), get: (key, url) => r2UploadsConfigured(config) ? r2Request(config, key, 'GET') : fetch(url, { signal: AbortSignal.timeout(8000) }) }));
        return streamJson({ actor: {...a,allowedSchools:undefined,userId:undefined}, entries: visibleEntries, members, directory, features: await featureTask, crmArchive: a.role === 'admin' && !a.leader ? { createdAt: crmArchive.createdAt, count: crmArchive.ids.length } : undefined, archivedEntries, archivedRoster: a.role === 'admin' ? roster.filter(r => isArchived(archives, r.school, r.name)) : undefined, roster: a.role === 'admin' ? activeRoster : a.role === 'school-teacher' ? a.teachers.map((name) => ({ name, school: a.school })) : [], source: 'Vision · School Success', period: { from, to }, counts: a.role === 'admin' ? mapped.counts : undefined, reportSettings: a.role === 'admin' ? reportSettings : undefined, calendars: a.role === 'admin' ? calendars : undefined, uploadsEnabled: r2UploadsConfigured(config), mediaPublicBase: publicBase(), teacherSubmissionsEnabled: true, importsEnabled: a.role === 'admin' }, { headers: { 'Cache-Control': 'no-store','Server-Timing':`auth;dur=${(authDone-started).toFixed(1)}, data;dur=${(dataDone-authDone).toFixed(1)}, total;dur=${(performance.now()-started).toFixed(1)}` } });
    }
    catch (e) {
        return failure(e);
    }
}
async function handlerPOST(req) {
    try {
        checkOrigin(req);
        const a = await actor(req), db = database();
        // School leaders do not change schools, people, access, school links, the CRM or shared report defaults.
        assertConsultant(a);
        const b = await req.json();
        const now = new Date().toISOString();
        // Consultants may add new schools (owner decision, 30 November 2026); see the school branch below.
        if(b.data?.school)assertSchool(a,b.data.school);if(b.school)assertSchool(a,b.school);
        if(b.action==='member'&&!a.isSuperAdmin)throw Error('403:Only Super Admin may change access');
        // Archive and restore one school or teacher, or several at once (directoryBulk); Super Admin can also remove an
        // archived school or bring it back (30 November 2026). The rules are in directoryChanges.
        if (b.action === 'directoryArchive' || b.action === 'directoryBulk') {
            if (a.role !== 'admin')
                throw Error('403:Admin required');
            const bulk = b.action === 'directoryBulk', target = bulk ? b.target : b.target, items = bulk ? b.items : [{ school: b.school, teacher: b.teacher }];
            const op = bulk ? b.op : typeof b.archived === 'boolean' ? (b.archived ? 'archive' : 'restore') : '';
            if (!['school', 'teacher'].includes(target) || !op) throw Error('Choose a school or teacher to archive or restore');
            for (const item of Array.isArray(items) ? items : []) if (typeof item?.school === 'string') assertSchool(a, item.school.trim());
            const changes = directoryChanges({ op, target, items, archives: await loadArchives(db), actor: a, now });
            if (changes.length) await db.batch(changes.flatMap(c => [db.prepare('INSERT INTO portal_config(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').bind(c.key, JSON.stringify(c.value)), db.prepare('INSERT INTO portal_audit(id,actor,action,record,created) VALUES(?,?,?,?,?)').bind(crypto.randomUUID(), a.email, c.audit, c.key, now)]));
            if (!bulk) { const value = changes[0]?.value || { kind: target, school: String(b.school).trim(), teacher: target === 'teacher' ? String(b.teacher).trim() : '', archived: op === 'archive' }; return Response.json({ ok: true, ...value }); }
            return Response.json({ ok: true, changed: changes.length });
        }
        if (b.action === 'schoolLink') {
            if (a.role !== 'admin')
                throw Error('403:Admin required');
            if(typeof b.school!=='string'||!b.school.trim()||b.school.length>1000)throw Error('Choose a School Success school');
            const school = b.school, archives = await loadArchives(db);
            if (isArchived(archives, school))
                throw Error('403:Restore this school before sharing its teacher link');
            const teachers=await schoolTeachers(school,archives);
            if (!teachers.length)
                throw Error('No active teachers found for this school');
            const saved = await db.prepare('SELECT value FROM portal_config WHERE key=?').bind('schoolLinkToken:' + school).first();
            const token = saved?.value || crypto.randomUUID();
            await db.batch([db.prepare('INSERT INTO portal_config(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').bind('schoolLink:' + token, JSON.stringify({ school, teachers,scope:'school-success' })), db.prepare('INSERT INTO portal_config(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').bind('schoolLinkToken:' + school, token)]);
            // The short link (schoolsuccess.in/<school-name>-<code>) is created once per school; the full link keeps working.
            const shortId = await ensureShortLink(configStore(service()), { access: token, school });
            return Response.json({ url: new URL('/school-success?' + new URLSearchParams({ school, access: token, view: 'teacher' }), req.url).href, shortUrl: shortUrl(req.url, shortId) }, { headers: { 'Cache-Control': 'no-store' } });
        }
        if (b.action === 'reportSettings') {
            if (a.role !== 'admin')
                throw Error('403:Admin required');
            const settings = reportSettingsSchema.parse(b.data);
            await db.prepare("INSERT INTO portal_config(key,value) VALUES('reportSettings',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").bind(JSON.stringify(settings)).run();
            return Response.json({ ok: true });
        }
        if (b.action === 'member') {
            if (a.role !== 'admin')
                throw Error('403:Admin required');
            const { email, name, school } = b.data;
            if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !name?.trim() || !school?.trim())
                throw Error('Valid email, name and school are required');
            // Teachers are stored by email: a new teacher must not silently replace another teacher who has the same email
            // (that teacher would vanish from the school link). Only Super Admin editing this teacher may change them.
            const existing = await db.prepare('SELECT * FROM portal_members WHERE email=?').bind(email.toLowerCase().trim()).first();
            assertMemberEmailFree(existing, { name, school, originalEmail: b.data.originalEmail }, a);
            await db.prepare("INSERT INTO portal_members(email,role,school,name) VALUES(?,'teacher',?,?) ON CONFLICT(email) DO UPDATE SET school=excluded.school,name=excluded.name").bind(email.toLowerCase().trim(), school.trim(), name.trim()).run();
            return Response.json({ ok: true });
        }
        if (b.action === 'import') {
            if (a.role !== 'admin')
                throw Error('403:Admin required');
            if (b.format !== 'usage' || !Array.isArray(b.data) || b.data.length < 1 || b.data.length > 20000 || typeof b.preview !== 'boolean')
                throw Error('Choose 1–20,000 usage rows and validate before importing');
            // A consultant imports rows for their schools; a school name new to School Success joins their schools
            // (when "Can add new schools" is on); a school already in the directory but not theirs is not imported.
            let rows = b.data, ownRejected = [], newSchools = [];
            if (a.allowedSchools) {
                const { addConsultantSchools, directorySchools } = await consultantStore();
                const sorted = classifyImportRows(rows, { allowed: a.allowedSchools, known: await directorySchools(), canAddSchools: a.canAddSchools });
                rows = sorted.keep; ownRejected = sorted.rejected; newSchools = sorted.newSchools;
                if (newSchools.length) {
                    if (b.preview) for (const s of newSchools) { if (!a.allowedSchools.includes(s)) a.allowedSchools.push(s); }
                    else await addConsultantSchools(a, newSchools, 'import');
                }
            }
            if (!rows.length)
                return Response.json({ total: b.data.length, newRows: 0, inserted: 0, skipped: 0, enriched: 0, rejected: ownRejected, period: null, newSchools });
            const value = await gateway({ action: 'importUsage', rows, source: String(b.source || 'UserMetrics').slice(0, 2000), preview: b.preview, actor: a.email });
            return Response.json({ ...value, total: b.data.length, rejected: [...(value.rejected || []), ...ownRejected], newSchools });
        }
        if (a.role !== 'admin')
            throw Error('403:Admin required');
        if (b.kind === 'call' || b.kind === 'ticket') {
            const snapshot = await ensureCrmArchive(db, async () => { const raw = await gateway({ action: 'read', from: now.slice(0, 10), to: now.slice(0, 10) }); return (await mapLive(raw, publicBase())).entries; });
            if (b.kind === 'call' && b.id && snapshot.ids.includes(b.id))
                throw Error('Historical conversation notes are archived and read-only. Create a new connect call.');
        }
        if (b.kind === 'ticket') {
            const data = ticketSchema.parse(b.data);
            return Response.json(await gateway({ action: 'ticket', id: b.id, version: b.version, data, actor: a.email }));
        }
        const kind = b.kind;
        if (kind === 'submission') {
            await gateway({ action: 'review', id: b.data?.recordId || b.id, data: b.data, actor: a.email });
            return Response.json({ ok: true });
        }
        const schema = schemas[kind];
        if (!schema)
            throw Error('Unsupported record');
        const data = schema.parse(b.data);
        if (kind === 'call' && data.outcome) {
            data.status = data.outcome === 'Connected' ? 'Successfully Resolved' : 'Open Action Item';
            // A closed call (3 December 2026) needs no next call date.
            if (data.outcome !== 'Connected' && !data.followup && !data.closed)
                throw Error('Set the next call date');
            if (data.nextAction && (!data.actionOwner || !data.followup))
                throw Error('Add a responsible person and date for the next action');
        }
        if (kind === 'call' && data.status === 'Successfully Resolved' && data.date > new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }))
            throw Error('A completed call cannot have a future date');
        if (['contact', 'call', 'observation'].includes(kind)) {
            return Response.json(await gateway({ action: kind, id: kind === 'contact' ? undefined : b.id, version: b.version, data, actor: a.email }));
        }
        if (kind !== 'school')
            throw Error('Usage entry is paused until original database import is connected');
        if (a.allowedSchools) {
            const { addConsultantSchools, directorySchools } = await consultantStore();
            // Consultants: edit only their own schools; a new school must be new to School Success, and then joins
            // their schools. An existing school is allocated by Super Admin.
            const name = String(data.name || '').trim();
            if (b.id) assertSchool(a, name);
            else {
                if (!a.canAddSchools) throw Error('403:Ask Super Admin to add this school for you.');
                if ((await directorySchools()).has(name)) throw Error('403:"' + name + '" is already in School Success. Ask Super Admin to allocate it to you.');
                await addConsultantSchools(a, [name], 'added');
            }
        }
        const id = b.id || crypto.randomUUID();
        const prev = await db.prepare('SELECT * FROM portal_entries WHERE id=?').bind(id).first();
        if (prev && prev.kind !== kind)
            throw Error('Record type mismatch');
        if (prev && Number(b.version) !== prev.version)
            throw Error('409:This record changed. Refresh before saving.');
        const statement = prev ? db.prepare('UPDATE portal_entries SET payload=?,school=?,version=version+1,updated=? WHERE id=? AND version=?').bind(JSON.stringify(data), data.school || data.name, now, id, prev.version) : db.prepare('INSERT OR IGNORE INTO portal_entries(id,kind,school,owner,payload,updated) VALUES(?,?,?,?,?,?)').bind(id, kind, data.school || data.name, a.email, JSON.stringify(data), now);
        const result = await statement.run();
        if (!result.meta.changes)
            throw Error('409:Another user updated this record. Refresh and retry.');
        await db.prepare('INSERT INTO portal_audit(id,actor,action,record,created) VALUES(?,?,?,?,?)').bind(crypto.randomUUID(), a.email, prev ? 'update' : 'create', id, now).run();
        return Response.json({ ok: true, id });
    }
    catch (e) {
        return failure(e);
    }
}


export async function GET(req){return withRequest(req,()=>handlerGET(req));}

export async function POST(req){return withRequest(req,()=>handlerPOST(req));}

