import { actor, assertSchool } from './server';
import {hasLessonRecord,LEGACY_MEDIA_BASES} from './live-mapping.js';
import {readRubricRows,appendRubric,appendWeeklyReview,readReviewVersions} from './lesson-review-store.js';
import {readNotes,appendNote,feedbackKey} from './feedback-notes.js';
import {readDayStatuses,appendDayStatus} from './day-status.js';
import {lessonRecordId,reviewerRole,reviewerName,mayEditReview,weeklyReview,rubricReview} from './lesson-reviews.js';
import { service, checked } from './database';
import { prepareUsageImport } from './usage-import.js';
import { importRowSchool } from './consultant-schools.js';
import {readScope,recordQuery,readAllPages} from './read-query.js';
// Only the private Site server holds the bearer token. No browser keys or arbitrary SQL.
const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const headers = { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' };
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
async function request(path, method = 'GET', body, extra = {}, metadata=false) { const r = await fetch(base + path, { method,cache:'no-store', headers: { ...headers,...metadata?{Prefer:'count=exact'}:{}, ...extra }, body: body === undefined ? undefined : JSON.stringify(body) }); if (!r.ok)
    throw Error('Database request failed: ' + r.status + ' ' + (await r.text()).slice(0, 400)); const text = await r.text(),data=text?JSON.parse(text):null;
    const total=r.headers.get('content-range')?.match(/\/(\d+)$/)?.[1];return metadata?{rows:data,count:total===undefined?null:Number(total)}:data; }
async function all(table,order,scope={}){return readAllPages(async(offset,metadata)=>{const result=await request('/rest/v1/'+table+'?'+new URLSearchParams({select:'*',order,...scope,limit:'1000',offset:String(offset)}),'GET',undefined,{},metadata);return metadata?result:{rows:result,count:null};});}

// Resolve the stored lesson and its school before a reviewer can open it or write feedback.
export async function reviewerLesson(id,a) {
    if (a.role !== 'admin') throw Error('403:School Success staff access required');
    const recordId = lessonRecordId.parse(id);
    const query = new URLSearchParams({...readScope(a,true),id:'eq.'+recordId,select:'*'});
    const [row] = await request('/rest/v1/teacher_records?'+query);
    if (!row || !hasLessonRecord(row)) throw Error('403:Lesson unavailable for this account');
    assertSchool(a,row.Center || row.Institution);
    return row;
}
// Lesson records planned in one week — one teacher's, or (no teacher) the whole school's for the week overview —
// with their reviews and "Noted" marks (review screens). The caller checks the school with assertSchool first.
export async function weekLessonRows({school,teacher='',from,to}) {
    const records=(await all('teacher_records','id',{Center:'eq.'+school,...(teacher?{FullName:'eq.'+teacher}:{}),and:'(planned_lesson_on.gte.'+from+',planned_lesson_on.lte.'+to+')',lesson_stage:'not.is.null'}))
        .filter(r=>r.Center===school&&(!teacher||r.FullName===teacher)&&r.lesson_stage&&r.planned_lesson_on>=from&&r.planned_lesson_on<=to&&hasLessonRecord(r));
    const ids=records.map(r=>String(r.id)).filter(id=>lessonRecordId.safeParse(id).success),scope={school:'eq.'+school},reviews=[],notes=[];
    for(let i=0;i<ids.length;i+=200){
        const batch=ids.slice(i,i+200);
        const [legacy,rubrics,noted]=await Promise.all([
            request('/rest/v1/portal_evidence_reviews?'+new URLSearchParams({...scope,record_id:'in.('+batch.join(',')+')',select:'record_id,school,feedback,updated_at,reviewer'})),
            readRubricRows(batch,scope,all),readNotes(batch,scope,all)]);
        reviews.push(...legacy,...rubrics);notes.push(...noted);
    }
    return {records,reviews,notes};
}
// Parent connect (13 December 2026): the grade and section of one teacher's own lesson plans since a date. Only those
// two columns are read.
export async function teacherClassRows({school,teacher,from}) {
    const rows=await all('teacher_records','id',{Center:'eq.'+school,FullName:'eq.'+teacher,planned_lesson_on:'gte.'+from,select:'Center,FullName,Grade,Section,planned_lesson_on'});
    return rows.filter(r=>r.Center===school&&r.FullName===teacher&&r.planned_lesson_on>=from).map(r=>({Grade:r.Grade,Section:r.Section}));
}
// "Teachers active" on My day (owner decision, 30 November 2026): who planned at least one lesson in these dates,
// within the caller's schools. Only the school, teacher and planned date are read.
export async function weekPlanners(a,from,to) {
    const scope=readScope(a,true);
    const rows=await all('teacher_records','id',{...scope,select:'Center,FullName,planned_lesson_on',and:scope.and?'('+scope.and.slice(1,-1)+',planned_lesson_on.gte.'+from+',planned_lesson_on.lte.'+to+')':'(planned_lesson_on.gte.'+from+',planned_lesson_on.lte.'+to+')',lesson_stage:'not.is.null'});
    const allowed=a.allowedSchools?new Set(a.allowedSchools):null,seen=new Map();
    for(const r of rows){if(!r.Center||!r.FullName||!(r.planned_lesson_on>=from&&r.planned_lesson_on<=to)||allowed&&!allowed.has(r.Center))continue;seen.set(JSON.stringify([r.Center,r.FullName]),{school:r.Center,teacher:r.FullName});}
    return [...seen.values()];
}
// Day status (owner decision, 28 November 2026). The caller checks the school (and, for a teacher, that it is their
// own day) before either call.
export async function dayStatuses(query){return readDayStatuses(query,all);}
// Library-plan links (owner decision, 3 December 2026; docs/school-success-library-v2.md §4). The caller has checked
// the teacher's session and the Library pilot. The plan rows of one saved submission, for this school and teacher only.
export async function submissionPlans({school,teacher,submissionId}){
    const rows=await request('/rest/v1/teacher_records?'+new URLSearchParams({Center:'eq.'+school,FullName:'eq.'+teacher,submission_id:'eq.'+submissionId,select:'id,Center,FullName,submission_id,lesson_reflection,lesson_stage'}));
    return (rows||[]).filter(r=>r.Center===school&&r.FullName===teacher&&r.submission_id===submissionId&&r.lesson_stage);
}
// Insert-if-absent: a retry of the same link is fine; a link is never changed or removed.
export async function appendLibraryLink(row){
    const inserted=await request('/rest/v1/success_entries?on_conflict=id&select=id','POST',row,{Prefer:'resolution=ignore-duplicates,return=representation'});
    return {saved:true,alreadySaved:!inserted?.length};
}
export async function libraryLinkRows(school){return all('success_entries','id',{school:'eq.'+school,kind:'eq.library-plan-link',select:'id,school,payload,updated'});}
export async function saveDayStatus(row){return appendDayStatus(row,request);}
// Highlights may only mark sentences of the lessons a review covers.
function checkHighlights(review,covered){
    if((review.highlights||[]).some(h=>!covered.includes(String(h.record))))throw Error('Highlights must be on the lessons this review covers.');
}
// Drafts from a pasted reply are a School Success team tool: the quality record is kept only for the team's reviews.
const teamAssist=(a,assist)=>a&&!a.leader&&assist?assist:null;
export async function saveWeeklyReview({school,teacher,grade,section,subject,weekStart,weekEnd,recordIds,requestId,review,assist},a) {
    checkHighlights(review,recordIds.map(String));
    return appendWeeklyReview({school,teacher,grade,section,subject,weekStart,weekEnd,recordIds,reviewer:a.email,reviewerName:reviewerName(a.name),reviewerRole:reviewerRole(a),requestId,review,assist:teamAssist(a,assist)},request);
}
export async function saveLessonRubric(row,a,input) {
    checkHighlights(input.review,[String(row.id)]);
    return appendRubric({recordId:String(row.id),school:row.Center || row.Institution,reviewer:a.email,reviewerName:reviewerName(a.name),reviewerRole:reviewerRole(a),requestId:input.requestId,review:input.review,assist:teamAssist(a,input.assist)},request);
}
// Edit a saved review (owner decision, 27 November 2026): a new version is stored and the earlier versions are kept.
// The caller has already checked the lesson with reviewerLesson (school access). Permission follows the first
// version's reviewer (mayEditReview); an edit must start from the latest version, so two editors cannot overwrite
// each other's change unseen.
export async function editReview(row,a,input) {
    const recordId=String(row.id),school=row.Center || row.Institution;
    const versions=await readReviewVersions(recordId,school,request);
    const target=versions.find(v=>v.review_id===input.reviewKey);
    if(!target)throw Error('404:This review was not found. Refresh and try again.');
    const root=target.root||target.review_id;
    const family=versions.filter(v=>(v.root||v.review_id)===root).sort((x,y)=>String(x.updated_at).localeCompare(String(y.updated_at))||String(x.review_id).localeCompare(String(y.review_id)));
    const original=family.find(v=>!v.root)||family[0];
    if(family.at(-1).review_id!==target.review_id)throw Error('409:This review was changed by someone else. Refresh to see the latest version, then edit it.');
    if(!mayEditReview(a,{by:original.by,owner:original.owner}))throw Error('403:You can edit reviews given by your school\'s principal, coordinator or management. Reviews from the School Success team can be changed by the reviewer or Super Admin.');
    const who={reviewer:a.email,reviewerName:reviewerName(a.name),reviewerRole:reviewerRole(a),requestId:input.requestId,edits:root,assist:teamAssist(a,input.assist)};
    if(original.weekly){
        const w=original.weekly,review=weeklyReview.parse(input.review);
        checkHighlights(review,(w.recordIds||[]).map(String));
        return {...await appendWeeklyReview({school,teacher:w.teacher,grade:w.grade,section:w.section,subject:w.subject,weekStart:w.weekStart,weekEnd:w.weekEnd,recordIds:w.recordIds,review,...who},request),edited:true};
    }
    if('focus' in input.review)throw Error('This is a period review; it has no focus for next week.');
    const review=rubricReview.parse(input.review);
    checkHighlights(review,[recordId]);
    return {...await appendRubric({recordId,school,review,...who},request),edited:true};
}
// Re-read just the selected lessons when issuing file access. Older clients omit the row IDs.
export async function reportLessonRows({school, from, to}, recordIds) {
    const query = recordQuery(from, to, {role: 'admin', allowedSchools: [school]});
    if (!recordIds?.length) return all('teacher_records', 'id', query);
    const batches = [];
    for (let i = 0; i < recordIds.length; i += 80) {
        const ids = recordIds.slice(i, i + 80);
        batches.push(all('teacher_records', 'id', {...query, id: 'in.(' + ids.join(',') + ')'}));
    }
    return (await Promise.all(batches)).flat();
}
async function hash(s) { return [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map(x => x.toString(16).padStart(2, '0')).join(''); }
async function storage(name) { const saved = await service().from('success_import_state').select('value').eq('key', 'legacy:' + name).maybeSingle(); if (saved.error)
    throw saved.error; return saved.data?.value || (name === 'school_crm_data.json' ? { contacts: {} } : []); }
async function unusedLegacyStorage(name) { const r = await fetch(base + '/storage/v1/object/teacher_uploads/' + name, { headers }); if (r.status === 404)
    return name === 'school_crm_data.json' ? { contacts: {} } : []; if (!r.ok)
    throw Error('Legacy CRM storage read failed: ' + r.status); return r.json(); }
async function rawGateway(req) {
    try {
        if (req.method !== 'POST')
            return json({ error: 'POST required' }, 405);
        const b = await req.json();
        if (b.action === 'read') {
            if (!/^\d{4}-\d{2}-\d{2}$/.test(b.from) || !/^\d{4}-\d{2}-\d{2}$/.test(b.to))
                return json({ error: 'Date range required' }, 400);
            if (![b.from, b.to].every(s => Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s) || b.from > b.to)
                return json({ error: 'Invalid date range' }, 400);
            if (new Date(b.to).getTime() - new Date(b.from).getTime() > 99 * 86400000)
                return json({ error: 'Select at most 100 days' }, 400);
            const a=await actor(),teacher=a.role!=='admin',scope=readScope(a);
            const [records,roster,contacts,calls,visits,reviews,legacyContacts,legacyCalls,calendars,tickets]=await Promise.all([
             teacher&&!a.name?[]:all('teacher_records','id',recordQuery(b.from,b.to,a)),
             teacher?a.teachers.map(name=>({name,school:a.school})):request('/rest/v1/rpc/school_success_roster','POST',{}),
             teacher?[]:all('portal_contacts','school,entity_type',scope),teacher?[]:all('portal_call_logs','id',scope),
             teacher?[]:all('classroom_observations','id',scope),teacher?[]:all('portal_evidence_reviews','record_id',scope),
             teacher?{contacts:{}}:storage('school_crm_data.json'),teacher?[]:storage('school_call_logs_store.json'),
             teacher?[]:all('portal_school_plans','school',scope),teacher?[]:all('portal_tickets','created_at.desc',scope)
            ]);
            const lessonIds=records.filter(hasLessonRecord).map(r=>r.id);
            const [rubricRows,notes]=teacher?[[],[]]:await Promise.all([readRubricRows(lessonIds,scope,all),readNotes(lessonIds,scope,all)]);
            return json({ records, roster, contacts, calls, visits, reviews:reviews.concat(rubricRows), notes, legacyContacts, legacyCalls, calendars, tickets });
        }
        if (b.action === 'evidenceStatus') {
            if (!/^[a-f0-9-]{36}$/i.test(b.id) || !b.actor || !b.school || !b.teacher)
                throw Error('Invalid submission receipt');
            const rows = await request('/rest/v1/teacher_records?submission_id=eq.' + b.id + '&select=submission_id,Center,FullName,Uploaded_By,implementation_id,lesson_stage,lesson_version');
            if (rows.some(r => r.Uploaded_By !== b.actor || r.Center !== b.school || r.FullName !== b.teacher))
                return json({ error: 'Submission access denied' }, 403);
            return json({ saved: rows.length > 0, submissionId: b.id, periods: rows.length, alreadySaved: rows.length > 0, resumable: rows.length > 0 && rows.every(r => r.lesson_stage), version: rows[0]?.lesson_version || 0 });
        }
        if (b.action === 'findLessons') {
            if (!b.actor || !b.school || !b.teacher || !/^\d{4}-\d{2}-\d{2}$/.test(b.date) || !Number.isFinite(Date.parse(b.date)) || new Date(b.date).toISOString().slice(0, 10) !== b.date)
                throw Error('Select a teacher and valid planned lesson date');
            const q = new URLSearchParams({ select: 'id,submission_id,Center,FullName,Uploaded_By,planned_lesson_on,lesson_stage,Grade,Section,Subject,Book', Center: 'eq.' + b.school, FullName: 'eq.' + b.teacher, Uploaded_By: 'eq.' + b.actor, planned_lesson_on: 'eq.' + b.date, lesson_stage: 'not.is.null', order: 'id', limit: '1000' });
            const rows = await request('/rest/v1/teacher_records?' + q);
            if (rows.length >= 1000)
                throw Error('Too many lessons for this date. Contact your administrator.');
            return json({ rows: rows.filter(r => r.Center === b.school && r.FullName === b.teacher && r.Uploaded_By === b.actor && r.planned_lesson_on === b.date && r.lesson_stage && r.submission_id) });
        }
        if (b.action === 'teacherLessons') {
            // One teacher's own saved lessons in a planned-date window, plus the review feedback recorded on exactly
            // those lesson records. Scoped like findLessons: school, teacher and the submitting account.
            const valid = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s;
            if (!b.actor || !b.school || !b.teacher || !valid(b.from) || !valid(b.to) || b.from > b.to || Date.parse(b.to) - Date.parse(b.from) > 120 * 86400000)
                throw Error('Invalid lesson summary request');
            const q = new URLSearchParams({ select: 'id,submission_id,Center,FullName,Uploaded_By,planned_lesson_on,lesson_stage,lesson_period_id,Grade,Section,Subject,Book,evidence_submitted_at,lesson_reflection', Center: 'eq.' + b.school, FullName: 'eq.' + b.teacher, Uploaded_By: 'eq.' + b.actor, and: '(planned_lesson_on.gte.' + b.from + ',planned_lesson_on.lte.' + b.to + ')', lesson_stage: 'not.is.null', order: 'planned_lesson_on.desc,id', limit: '1000' });
            const rows = (await request('/rest/v1/teacher_records?' + q)).filter(r => r.Center === b.school && r.FullName === b.teacher && r.Uploaded_By === b.actor && r.lesson_stage && r.submission_id && r.planned_lesson_on >= b.from && r.planned_lesson_on <= b.to);
            const ids = rows.map(r => String(r.id)).filter(id => lessonRecordId.safeParse(id).success), scope = { school: 'eq.' + b.school }, reviews = [], notes = [];
            for (let i = 0; i < ids.length; i += 200) {
                const batch = ids.slice(i, i + 200);
                const [legacy, rubrics, noted] = await Promise.all([
                    request('/rest/v1/portal_evidence_reviews?' + new URLSearchParams({ ...scope, record_id: 'in.(' + batch.join(',') + ')', select: 'record_id,school,feedback,updated_at,reviewer' })),
                    readRubricRows(batch, scope, all),
                    readNotes(batch, scope, all)
                ]);
                reviews.push(...[...legacy, ...rubrics].filter(r => batch.includes(String(r.record_id)) && r.feedback));
                notes.push(...noted);
            }
            return json({ rows, reviews, notes });
        }
        if (b.action === 'readLesson') {
            if (!/^[a-f0-9-]{36}$/i.test(b.id) || !b.actor || !b.school || !b.teacher)
                throw Error('Invalid lesson access');
            const rows = await request('/rest/v1/teacher_records?submission_id=eq.' + b.id + '&select=*&order=id');
            if (!rows.length || rows.some(r => r.Uploaded_By !== b.actor || r.Center !== b.school || r.FullName !== b.teacher || !r.lesson_stage))
                return json({ error: 'Lesson access denied' }, 403);
            return json({ rows });
        }
        if (b.action === 'readLessonReviews') {
            if (!Array.isArray(b.ids) || !b.ids.length || b.ids.length > 10 || b.ids.some(id => !/^\d+$/.test(String(id))))
                throw Error('Invalid lesson review lookup');
            const a=await actor();
            if (a.role!=='admin') throw Error('School Success staff access required');
            const scope=readScope(a);
            const [legacy,rubrics,notes]=await Promise.all([
                request('/rest/v1/portal_evidence_reviews?'+new URLSearchParams({...scope,record_id:'in.('+b.ids.join(',')+')',select:'record_id,school,feedback,updated_at,reviewer'})),
                readRubricRows(b.ids,scope,all),
                readNotes(b.ids,scope,all)
            ]);
            return json({rows:[...legacy,...rubrics],notes});
        }
        if (b.action === 'noteFeedback') {
            // A teacher marks one piece of feedback on their own lesson as read. The lesson record must be theirs
            // (school, teacher and submitting account) and the feedback must exist on it.
            if (!lessonRecordId.safeParse(String(b.recordId)).success || typeof b.key !== 'string' || !b.key || b.key.length > 200 || !b.actor || !b.school || !b.teacher)
                throw Error('Invalid feedback');
            const [row] = await request('/rest/v1/teacher_records?' + new URLSearchParams({ id: 'eq.' + b.recordId, select: 'id,Center,FullName,Uploaded_By,lesson_stage' }));
            if (!row || row.Center !== b.school || row.FullName !== b.teacher || row.Uploaded_By !== b.actor || !row.lesson_stage)
                return json({ error: '403:Feedback not found' }, 403);
            const scope = { school: 'eq.' + b.school };
            const [legacy, rubrics] = await Promise.all([
                request('/rest/v1/portal_evidence_reviews?' + new URLSearchParams({ ...scope, record_id: 'eq.' + b.recordId, select: 'record_id,school,feedback,updated_at' })),
                readRubricRows([b.recordId], scope, all)
            ]);
            if (![...legacy, ...rubrics].some(r => String(r.record_id) === String(b.recordId) && r.feedback && feedbackKey(r) === b.key))
                return json({ error: 'This feedback has changed. Refresh to see the latest.' }, 409);
            return json(await appendNote({ recordId: String(b.recordId), school: b.school, teacher: b.teacher, key: b.key, owner: b.actor }, request));
        }
        if (b.action === 'savePreparation') {
            if (!Array.isArray(b.rows) || !b.rows.length || b.rows.length > 10 || !b.actor)
                throw Error('Use 1 to 10 class periods');
            return json(await request('/rest/v1/rpc/school_success_save_preparation', 'POST', { p_rows: b.rows, p_actor: b.actor }));
        }
        if (b.action === 'appendLessonEvidence') {
            if (!/^[a-f0-9-]{36}$/i.test(b.id) || !/^[a-f0-9-]{36}$/i.test(b.updateId) || !Number.isInteger(b.version) || !b.actor || !Array.isArray(b.rows) || b.rows.length < 1 || b.rows.length > 10)
                throw Error('Invalid lesson update');
            return json(await request('/rest/v1/rpc/school_success_append_lesson_evidence', 'POST', { p_submission: b.id, p_actor: b.actor, p_update: b.updateId, p_version: b.version, p_conducted: b.conductedOn, p_rows: b.rows }));
        }
        if (b.action === 'submitEvidence') {
            if (!Array.isArray(b.rows) || !b.rows.length || b.rows.length > 10 || !b.actor)
                throw Error('Use 1 to 10 class periods');
            return json(await request('/rest/v1/rpc/school_success_submit_evidence', 'POST', { p_rows: b.rows, p_actor: b.actor }));
        }
        if (b.action === 'importUsage') {
            if (typeof b.preview !== 'boolean' || typeof b.actor !== 'string')
                throw Error('Invalid import request');
            const prepared = prepareUsageImport(b.rows, b.actor);
            const result = await request('/rest/v1/rpc/school_success_import_usage', 'POST', { p_rows: prepared.records, p_actor: b.actor, p_source: String(b.source || 'UserMetrics').slice(0, 2000), p_preview: b.preview });
            const dates = prepared.records.map(r => String(r.StartTime).slice(0, 10)).sort();
            return json({ ...result, total: prepared.total, period: dates.length ? { from: dates[0], to: dates[dates.length - 1] } : null, rejected: [...prepared.rejected, ...(result.rejected || [])] });
        }
        if (b.action === 'contact') {
            const d = b.data;
            if (!d || !d.school || !['Principal', 'Owner', 'Coordinator'].includes(d.entity) || !d.name || !d.phone)
                throw Error('Invalid contact');
            const payload = { school: d.school, entity_type: d.entity, name: d.name, phone: d.phone, updated_at: new Date().toISOString() };
            if (b.version) {
                const rows = await request('/rest/v1/portal_contacts?school=eq.' + encodeURIComponent(d.school) + '&entity_type=eq.' + encodeURIComponent(d.entity) + '&updated_at=eq.' + encodeURIComponent(b.version), 'PATCH', payload, { Prefer: 'return=representation' });
                if (!rows.length)
                    return json({ error: 'Record changed; refresh before saving' }, 409);
            }
            else
                await request('/rest/v1/portal_contacts', 'POST', payload, { Prefer: 'return=representation' });
            return json({ ok: true });
        }
        if (b.action === 'ticket') {
            const d = b.data;
            if (!d?.school || !d.title?.trim() || d.title.length > 200 || !d.description?.trim() || !['Open', 'In Progress', 'Resolved'].includes(d.status) || !['Low', 'Normal', 'High', 'Urgent'].includes(d.priority) || !/^\d{4}-\d{2}-\d{2}$/.test(d.date) || d.status === 'Resolved' && !d.resolution?.trim() || d.status !== 'Resolved' && !/^\d{4}-\d{2}-\d{2}$/.test(d.followup))
                throw Error('Invalid ticket; include the next action or resolution notes');
            const id = b.id || crypto.randomUUID();
            if (!/^[a-f0-9-]{36}$/i.test(id))
                throw Error('Invalid ticket ID');
            let previous = null;
            if (b.id) {
                const rows = await request('/rest/v1/portal_tickets?id=eq.' + id + '&select=*');
                previous = rows[0];
                if (!previous || previous.school !== d.school)
                    throw Error('Ticket school cannot change');
                if (!Number.isInteger(b.version) || b.version !== previous.version)
                    return json({ error: 'Record changed; refresh before saving' }, 409);
            }
            const record = { id, school: d.school, title: d.title.trim(), description: d.description.trim(), status: d.status, priority: d.priority, opened_on: d.date, next_action_on: d.followup || null, resolution: d.resolution || '', resolved_at: d.status === 'Resolved' ? (previous?.resolved_at || new Date().toISOString()) : null, archived_at: d.archived ? (previous?.archived_at || new Date().toISOString()) : null, version: previous ? previous.version + 1 : 1, created_by: previous?.created_by || b.actor, updated_by: b.actor, updated_at: new Date().toISOString() };
            if (previous) {
                const rows = await request('/rest/v1/portal_tickets?id=eq.' + id + '&version=eq.' + b.version, 'PATCH', record, { Prefer: 'return=representation' });
                if (!rows.length)
                    return json({ error: 'Record changed; refresh before saving' }, 409);
            }
            else
                await request('/rest/v1/portal_tickets', 'POST', record);
            return json({ ok: true, id });
        }
        if (b.action === 'call') {
            const d = b.data;
            if (!d?.school || !d.notes || !['Open Action Item', 'In Progress', 'Successfully Resolved'].includes(d.status))
                throw Error('Invalid call');
            if (d.outcome) {
                if (!['Not attempted', 'Connected', 'No answer', 'Callback requested', 'Rescheduled'].includes(d.outcome))
                    throw Error('Invalid call outcome');
                d.status = d.outcome === 'Connected' ? 'Successfully Resolved' : 'Open Action Item';
                if (d.outcome !== 'Connected' && !d.followup)
                    throw Error('Set the next call date');
                if (d.nextAction && (!d.actionOwner || !d.followup))
                    throw Error('Next action needs an owner and date');
            }
            const id = b.id || crypto.randomUUID();
            if (!/^[a-zA-Z0-9:_-]{1,180}$/.test(id))
                throw Error('Invalid record ID');
            if (d.recordType !== undefined && !['Connect call', 'Ticket'].includes(d.recordType))
                throw Error('Choose Connect call or Ticket');
            const payload = { School: d.school, 'Record Type': d.recordType || 'Connect call', 'Entity Type': d.entity, 'Contact Name': d.name, 'Module Tab': d.module, 'Call Date': d.date, 'Next Follow-up Date': d.followup, 'Next Follow-up Time': d.followup ? d.followupTime || '' : '', 'Discussion Notes': d.notes, 'Call Outcome': d.outcome || '', 'Next Action': d.nextAction || '', 'Action Owner': d.actionOwner || '', 'Action Done': d.actionDone === true, 'Call Closed': d.closed === true, Status: d.status, _web_version: crypto.randomUUID() };
            if (d.ticketId) {
                if (!/^[a-f0-9-]{36}$/i.test(d.ticketId))
                    throw Error('Invalid linked ticket');
                const ticket = await request('/rest/v1/portal_tickets?id=eq.' + d.ticketId + '&school=eq.' + encodeURIComponent(d.school) + '&select=id');
                if (!ticket.length)
                    throw Error('Linked ticket must belong to the same school');
            }
            let previous = null;
            if (b.id) {
                const rows = await request('/rest/v1/portal_call_logs?id=eq.' + encodeURIComponent(id) + '&select=completed_at');
                previous = rows[0];
            }
            const record = { id, school: d.school, payload, ticket_id: d.ticketId || null, completed_at: d.status === 'Successfully Resolved' ? (previous?.completed_at || new Date().toISOString()) : null, archived_at: d.archived ? new Date().toISOString() : null };
            if (b.version) {
                const rows = await request('/rest/v1/portal_call_logs?id=eq.' + encodeURIComponent(id) + (String(b.version).startsWith('created:') ? '&payload->>_web_version=is.null&created_at=eq.' + encodeURIComponent(b.version.slice(8)) : '&payload->>_web_version=eq.' + encodeURIComponent(b.version)), 'PATCH', record, { Prefer: 'return=representation' });
                if (!rows.length)
                    return json({ error: 'Record changed; refresh before saving' }, 409);
            }
            else
                await request('/rest/v1/portal_call_logs', 'POST', record, { Prefer: 'return=representation' });
            return json({ ok: true, id });
        }
        if (b.action === 'observation') {
            const d = b.data;
            if (!d?.school || !d.teacher || !d.date)
                throw Error('Invalid observation');
            const row = { school: d.school, teacher: d.teacher, class_section: d.grade, subject: d.subject, topic: d.topic, visit_date: d.date, rubric_json: d.rubrics, high_points: d.strengths, recommendations: d.improvements + '\n\nAgreed actions: ' + d.actions + '\nFollow-up: ' + d.followup, academic_mentor: b.actor };
            if (b.id)
                throw Error('Existing observations are read-only here; use Streamlit to edit them until conflict handling is migrated');
            await request('/rest/v1/classroom_observations', 'POST', row);
            return json({ ok: true });
        }
        if (b.action === 'review') {
            const d = b.data;
            if (!/^\d+$/.test(String(b.id)) || !d?.school || !d.teacher)
                throw Error('Invalid review');
            await request('/rest/v1/portal_evidence_reviews?on_conflict=record_id', 'POST', { record_id: String(b.id), school: d.school, teacher: d.teacher, status: 'Reviewed', feedback: d.review || '', next_step: '', reviewer: b.actor, updated_at: new Date().toISOString() }, { Prefer: 'resolution=merge-duplicates' });
            return json({ ok: true });
        }
        return json({ error: 'Unsupported operation' }, 400);
    }
    catch (e) {
        return json({ error: String(e.message) }, String(e.message).includes('Lesson changed') ? 409 : 400);
    }
}
export async function gateway(body) {
    const a = await actor();
    // School leaders read their school's records and lesson reviews; every other data action is consultant-only.
    if (a.leader && !['read', 'readLessonReviews'].includes(body.action))
        throw Error('403:This part of School Success is available to consultants only.');
    if (body.action !== 'read') {
        const school = body.school || body.data?.school || body.rows?.[0]?.Center;
        if (school)
            assertSchool(a, school);
        if (a.role !== 'admin' && ['importUsage', 'contact', 'call', 'ticket', 'observation', 'review'].includes(body.action))
            throw Error('403:Administrative access required');
        // Only the teacher can say they have read their feedback.
        if (body.action === 'noteFeedback' && (a.role !== 'school-teacher' || body.school !== a.school || body.teacher !== a.name || body.actor !== a.email))
            throw Error('403:Only the teacher can mark their feedback as noted');
        if (body.action === 'importUsage' && a.allowedSchools) {
            // Every row's school (whatever its column is called) must be one of the consultant's schools.
            for (const row of body.rows) {
                const source = importRowSchool(row);
                if (source) assertSchool(a, source);
            }
        }
        if (body.rows && body.action !== 'importUsage')
            for (const row of body.rows) {
                assertSchool(a, row.Center);
                if (a.role !== 'admin' && (row.Center !== a.school || row.FullName !== a.name))
                    throw Error('403:Teacher record mismatch');
            }
        if (body.id && ['call', 'ticket', 'review'].includes(body.action)) {
            const table = body.action === 'call' ? 'portal_call_logs' : body.action === 'ticket' ? 'portal_tickets' : 'teacher_records';
            const record = await checked(service().from(table).select('*').eq('id', body.id).maybeSingle());
            if (record) {
                assertSchool(a, record.school || record.Center);
                if (school && (record.school || record.Center) !== school)
                    throw Error('403:Record school cannot change');
            }
        }
    }
    const response = await rawGateway(new Request('https://internal.vision/gateway', { method: 'POST', body: JSON.stringify(body) }));
    const value = await response.json();
    if (!response.ok)
        throw Error((response.status === 409 ? '409:' : '') + (value.error || 'Database request failed'));
    if (body.action === 'read') {
        const visible = s => !a.allowedSchools || a.allowedSchools.includes(s);
        for (const field of ['roster', 'contacts', 'calls', 'visits', 'reviews', 'calendars', 'tickets'])
            value[field] = (value[field] || []).filter(r => visible(r.school));
        value.records = (value.records || []).filter(r => visible(r.Center || r.Institution) && (a.role === 'admin' || (r.Center === a.school && r.FullName === a.name && r.Uploaded_By === a.email)));
        value.legacyContacts = { contacts: Object.fromEntries(Object.entries(value.legacyContacts?.contacts || {}).filter(([s]) => visible(s))) };
        value.legacyCalls = (value.legacyCalls || []).filter(r => visible(r.School));
        if (a.leader) {
            // The CRM (contacts, connect calls, tickets and their legacy copies) is the consultants' own record.
            for (const f of ['contacts', 'calls', 'tickets', 'legacyCalls'])
                value[f] = [];
            value.legacyContacts = { contacts: {} };
        }
        if (a.role !== 'admin') {
            value.roster = value.roster.filter(r => r.school === a.school);
            for (const f of ['contacts', 'calls', 'visits', 'reviews', 'calendars', 'tickets', 'legacyCalls'])
                value[f] = [];
            value.legacyContacts = { contacts: {} };
        }
    }
    return value;
}
export function publicBase() { return process.env.SUCCESS_R2_PUBLIC_BASE_URL || LEGACY_MEDIA_BASES[0]; }


// One saved lesson of the signed-in teacher (all its periods), and which of its records already have a review
// (plan edits and cancellations, 4 December 2026). Scoped like readLesson: school, teacher and submitting account.
export async function teacherLessonRows({id,school,teacher,actorEmail}){
 if(!/^[a-f0-9-]{36}$/i.test(String(id||''))||!school||!teacher||!actorEmail)throw Error('Invalid lesson access');
 const rows=await request('/rest/v1/teacher_records?submission_id=eq.'+id+'&select=*&order=id');
 if(!rows.length||rows.some(r=>r.Uploaded_By!==actorEmail||r.Center!==school||r.FullName!==teacher||!r.lesson_stage))throw Error('403:Lesson access denied');
 return {rows,reviewed:await reviewedRecordIds(rows.map(r=>r.id),school)};
}
// Which of these lesson records (one school) already have a written review.
export async function reviewedRecordIds(recordIds,school){
 const ids=[...new Set((recordIds||[]).map(String))].filter(x=>lessonRecordId.safeParse(x).success),scope={school:'eq.'+school},out=new Set();
 for(let i=0;i<ids.length;i+=200){
  const batch=ids.slice(i,i+200);
  const [legacy,rubrics]=await Promise.all([
   request('/rest/v1/portal_evidence_reviews?'+new URLSearchParams({...scope,record_id:'in.('+batch.join(',')+')',select:'record_id,feedback'})),
   readRubricRows(batch,scope,all)]);
  for(const r of [...legacy,...rubrics])if(String(r.feedback||'').trim())out.add(String(r.record_id));
 }
 return out;
}
