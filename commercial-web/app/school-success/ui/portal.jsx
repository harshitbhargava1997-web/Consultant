'use client';
import {requestJson} from '@/lib/school-success/request-json';
import {successFetch} from '@/lib/school-success/client';
import {teacherSession,clearTeacherSession,staleTeacher} from '@/lib/school-success/teacher-session';
import {linkParams,setShortLink} from '@/lib/school-success/link-params';
import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
const SuccessSignIn=dynamic(()=>import('./success-sign-in'),{loading:()=> <main className="ss-auth"><p>Opening sign-in…</p></main>});
const LeaderApp=dynamic(()=>import('./leader-app'),{loading:()=> <section className="card">Opening your dashboard…</section>});
const LessonReviewWorkspace=dynamic(()=>import('./lesson-review'),{loading:()=> <section className="card">Loading lesson reviews…</section>});
const LessonReviewDialog=dynamic(()=>import('./lesson-review').then(m=>m.LessonReviewDialog),{ssr:false});
const ReviewScreens=dynamic(()=>import('./review-screens'),{loading:()=> <section className="card">Loading lesson reviews…</section>});
const SchoolCRMPage=dynamic(()=>import('./school-crm-page'),{loading:()=> <section className="card">Opening the school page…</section>});
const MyDay=dynamic(()=>import('./my-day'),{loading:()=> <section className="card">Opening My day…</section>});
const SchoolDirectory=dynamic(()=>import("./school-directory"),{loading:()=> <section className="card">Opening workspace…</section>});
const SchoolPortfolio=dynamic(()=>import("./school-portfolio"),{loading:()=> <section className="card">Opening School 360°…</section>});
const ReportWorkspace=dynamic(()=>import("./report-workspace"),{loading:()=> <section className="card">Opening workspace…</section>});
const UsageImport=dynamic(()=>import("./usage-import"),{loading:()=> <section className="card">Opening workspace…</section>});
const TeacherPortal=dynamic(()=>import("./teacher-portal"),{loading:()=> <section className="card">Opening workspace…</section>});
const VideoAdmin=dynamic(()=>import('./onboarding-video').then(m=>m.VideoAdmin),{loading:()=>null});
const SchoolLeaders=dynamic(()=>import("./school-leaders"),{loading:()=>null});
const ConsultantsAdmin=dynamic(()=>import("./consultants-admin"),{loading:()=>null});
const PeopleAdmin=dynamic(()=>import("./people").then(m=>m.PeopleAdmin),{loading:()=>null});
const LibraryPilotAdmin=dynamic(()=>import("./library-pilot-admin"),{loading:()=>null});
const LibraryAdmin=dynamic(()=>import("./library-admin"),{loading:()=>null});
const Student360Admin=dynamic(()=>import("./student360-admin"),{loading:()=>null});
const TeacherPinAdmin=dynamic(()=>import("./teacher-pin-admin"),{loading:()=>null});
const MediaSettings=dynamic(()=>import("./media-settings"),{loading:()=> <section className="card">Opening workspace…</section>});
const LessonDocumentationLink=dynamic(()=>import("./lesson-doc-link"),{loading:()=> <section className="card">Opening lesson documentation…</section>});
import { parseLessonDocumentationLink, LESSON_DOCS_VIEW } from '@/lib/school-success/lesson-links';
import { targetFunction } from '@/lib/school-success/connect-targets';
import FilterBar from './filter-bar';
const AcademicPlanner = dynamic(() => import('./academic-planner'), { loading: () => null });
const ClassroomVisits = dynamic(() => import('./classroom-visits'), { loading: () => null });
const Growth = dynamic(() => import('./growth'), { loading: () => null });
const CounsellorApp = dynamic(() => import('./growth').then(m => m.CounsellorApp), { loading: () => <main className="welcome"><p>Opening admissions…</p></main> });
import { presetRange, inPeriod, periodLabel } from '@/lib/school-success/periods';
import { scopeData } from '@/lib/school-success/scope';
import { filterSchools, consultantIndex } from '@/lib/school-success/my-day';
import { weekRange } from '@/lib/school-success/day-periods';
import { LayoutDashboard, School, Users, Phone, BookOpen, ClipboardCheck, FolderOpen, Upload, ArrowUpRight, Plus, Search, ChevronRight, Download, CheckCircle, Calendar, LogOut, Menu, X, GraduationCap, MessageCircle, CalendarDays, Megaphone, Settings, KeyRound, Database, ShieldCheck, Video, FlaskConical, UserCog, Contact, Star, Presentation } from 'lucide-react';
import { ADMIN_AREAS, ADMIN_CARDS, visibleAreas, visibleCards, areaOf } from '@/lib/school-success/admin-areas';
import { rubricConfig } from '@/lib/school-success/rubrics';
import { csv, statuses } from '@/lib/school-success/domain';
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
const modules = ['Lesson Plan', 'Content / Book', 'E-book', 'Additional Materials'];
// School leaders (principals and coordinators) see only their school's reports, reviews and visits.
const LEADER_PAGES = ['School 360°', 'Teacher 360°', 'Lesson reviews', 'Classroom visits', 'Academic planner'];
const nav = [['Overview', LayoutDashboard], ['School CRM', Phone], ['User management', School], ['School 360°', School], ['Teacher 360°', Users], ['Student 360°', GraduationCap], ['Lesson reviews', ClipboardCheck], ['Classroom visits', ClipboardCheck], ['Academic planner', CalendarDays], ['Growth 360°', Megaphone], ['Data & imports', Upload], ['Library', BookOpen], ['Media settings', FolderOpen]];
// Icons for the six areas and for cards that are not earlier menu items (five areas for staff, 14 December 2026).
const AREA_ICONS = { 'Today': LayoutDashboard, 'Schools': School, 'Teaching': Presentation, 'People and access': Users, 'Content': BookOpen, 'Data': Upload, 'Settings': Settings };
const CARD_ICONS = { ...Object.fromEntries(nav), 'Teacher portal': GraduationCap, 'Classroom visits': Star, 'um:directory': School, 'um:students': Contact, 'um:leaders': UserCog, 'um:consultants': Users, 'Teacher PINs': KeyRound, 'link:/school-success/access': ShieldCheck, 'um:pilot': FlaskConical, 'link:/school-success/migration': Database, 'um:video': Video };
const rubricNames = Object.keys(rubricConfig);
function download(name, data, type = 'text/csv') { const url = URL.createObjectURL(new Blob([data], { type })); const a = document.createElement('a'); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); }
function Field({ label, children }) { return <label className="field"><span>{label}</span>{children}</label>; }
function Empty({ title, detail }) { return <div className="empty"><div className="empty-icon"><FolderOpen size={25}/></div><h3>{title}</h3><p>{detail}</p></div>; }
function Pill({ status }) { return <span className={'pill ' + (status === 'Successfully Resolved' ? 'green' : status === 'In Progress' ? 'blue' : 'amber')}>{status}</span>; }
export default function Portal({ shortLink = null } = {}) {
    // A short school link (schoolsuccess.in/sunrise-4821) passes the school link behind it.
    setShortLink(shortLink);
    const [reviewId,setReviewId]=useState('');
    // Lesson reviews: day-wise, weekly subject-wise and week overview screens, or the earlier lesson list
    // (owner decision, 26 November 2026).
    const [reviewMode,setReviewMode]=useState('screens'),[weeklyReload,setWeeklyReload]=useState(0);
    const openReview=row=>setReviewId(String(row.recordId || row.id));
    const [crmRecord, setCrmRecord] = useState(null), [docLink, setDocLink] = useState(null), [signInHref, setSignInHref] = useState('/');
    // School Success's own sign-in: '' (signed in), 'signin', 'change' (set own password) or 'noaccess'.
    const [auth, setAuth] = useState({ step: '', message: '' }), [counsellor, setCounsellor] = useState(null);
    // User management: the schools and teachers directory, or the School leaders panel (Super Admin).
    const [userTab, setUserTab] = useState('directory');
    const [school360View,setSchool360View]=useState({level:'portfolio',school:'',teacherKey:'',includeArchived:false,status:'all',sort:'name',tab:'teachers',evidenceTeacher:'',category:'all',review:'all',order:'oldest',evidencePage:1});
    const [data, setData] = useState(null), [page, setPage] = useState('Overview'), [school, setSchool] = useState(''), [query, setQuery] = useState(''), [error, setError] = useState(''), [notice, setNotice] = useState(''), [busy, setBusy] = useState(false), [modal, setModal] = useState(''), [form, setForm] = useState({}), [mobile, setMobile] = useState(false), [from, setFrom] = useState(() => presetRange('thisWeek', today()).from), [to, setTo] = useState(() => presetRange('thisWeek', today()).to), [statusFilter, setStatusFilter] = useState('Active'), [entity, setEntity] = useState('Principal'), [draft, setDraft] = useState(''), [importType, setImportType] = useState('usage'), [importRows, setImportRows] = useState(null), [importName, setImportName] = useState(''), [files, setFiles] = useState([]), [category, setCategory] = useState('Activity'), [teacherFilter, setTeacherFilter] = useState(''), [targets, setTargets] = useState([10, 30, 10, 10]), [holidays, setHolidays] = useState(''), [schoolLinks, setSchoolLinks] = useState({});
    async function refresh(period) {
        const params = linkParams();
        // School links send the teacher only through the PIN session header (see successFetch).
        const query = new URLSearchParams({...period || {from, to}, ...Object.fromEntries([...params].filter(([key]) => key === 'access' || (key === 'teacher' && !params.has('access'))))});
        if (params.has('access')) query.set('view', 'teacher');
        let d;
        try { d = await requestJson(() => successFetch('/api/school-success/portal?' + query)); }
        // The saved teacher is forgotten (back to choosing a name) when the PIN session ended, or when that name is no
        // longer on the school's teacher list (renamed, archived or replaced); otherwise the phone would be stuck.
        catch (e) { if (!(params.has('access') && teacherSession() && (e.status === 401 || staleTeacher(e)))) throw e; clearTeacherSession(); d = await requestJson(() => successFetch('/api/school-success/portal?' + query)); }
        setData(d);
        if (d.actor.role !== 'admin' || (params.get('view') === 'teacher' && !d.actor.leader)) {setPage('Teacher portal');setSchool(d.actor.school);}
        else if (d.actor.leader) setPage(p => LEADER_PAGES.includes(p) ? p : 'School 360°');
    }
    useEffect(() => {
        // A Teacher 360° "Open lesson documentation" link: load exactly its period through the authorised read.
        const params = linkParams(), docView = params.get('view') === LESSON_DOCS_VIEW, link = docView ? parseLessonDocumentationLink(location.search) : null;
        if (docView) { setDocLink({ link }); setSignInHref('/?next=' + encodeURIComponent(location.pathname + location.search)); if (link) { setFrom(link.from); setTo(link.to); } }
        refresh(link ? { from: link.from, to: link.to } : undefined).then(() => { if (docView) setPage('Lesson documentation'); }).catch(e => {
            // Staff (principals, coordinators, school management, consultants) sign in here, in School Success.
            // School links keep their own teacher name + PIN sign-in.
            if (!params.has('access') && e.status === 401) setAuth({ step: 'signin', message: '' });
            else if (!params.has('access') && e.status === 403 && /initial .*password/i.test(e.message)) setAuth({ step: 'change', message: '' });
            // Admissions counsellors: School Growth 360° only (owner decision, 8 December 2026).
            else if (!params.has('access') && e.status === 403 && /Growth 360° only/.test(e.message)) requestJson(() => successFetch('/api/school-success/growth', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'me' }) })).then(r => setCounsellor(r.me)).catch(x => setError(x.message));
            else if (!params.has('access') && e.status === 403 && /module access|School Success/i.test(e.message)) setAuth({ step: 'noaccess', message: '' });
            else setError(e.message);
        });
        const s = params.get('school'); if (s)
        setSchool(s); }, []);
    // My day and Connect targets (30 November 2026): who planned lessons this week, consultants (Super Admin) and the
    // weekly call targets. Loaded once for consultants and Super Admin; the CRM's weekly table uses the same targets.
    const [dayInfo, setDayInfo] = useState(null), [dayError, setDayError] = useState('');
    // School CRM (30 November 2026): one page per school, or the earlier list of all records (tabs, editor, templates, archive).
    const [crmFocus, setCrmFocus] = useState(0);
    // Pinned schools (1 December 2026): saved with the staff member's account, first in the CRM list and the School filter.
    const [pins, setPins] = useState([]);
    useEffect(() => { if (!data?.actor || data.actor.role !== 'admin' || data.actor.leader) return; successFetch('/api/school-success/crm-pins').then(async r => { const d = await r.json().catch(() => ({})); if (r.ok) setPins(d.schools || []); }).catch(() => {}); }, [data?.actor?.email]);
    async function togglePin(s, pinned) { const before = pins; setPins(p => pinned ? [...p.filter(x => x !== s), s] : p.filter(x => x !== s)); try { const r = await successFetch('/api/school-success/crm-pins', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ school: s, pinned }) }), d = await r.json().catch(() => ({})); if (!r.ok) throw Error(d.error || 'Could not save the pin'); setPins(d.schools || []); } catch (e) { setPins(before); setError(e.message); } }
    // The filter bar (30 November 2026): Super Admin's Consultant filter ('' = all, the unassigned value, or a userId).
    const [consultant, setConsultant] = useState('');
    const staff = data?.actor?.role === 'admin' && !data?.actor?.leader;
    async function loadDay() { try { setDayInfo(await requestJson(() => successFetch('/api/school-success/my-day'))); setDayError(''); } catch (e) { setDayError(e.message); } }
    useEffect(() => { if (staff) loadDay(); }, [staff]);
    // Every page except My day gets the data narrowed to the chosen consultant's schools (Super Admin).
    const consultants = dayInfo?.consultants || [];
    const allSchools = [...new Set([...(data?.entries || []).map(r => r.school || r.name), ...(data?.members || []).map(r => r.school), ...(data?.roster || []).map((r) => r.school)])].filter(Boolean).sort();
    const scopeSet = data?.actor?.isSuperAdmin && consultant ? new Set(filterSchools(consultant, consultants, allSchools)) : null;
    const shown = scopeData(data, scopeSet);
    const entries = shown?.entries || [], members = shown?.members || [];
    const schools = allSchools.filter(s => !scopeSet || scopeSet.has(s));
    const selected = school || schools[0] || '';
    const filter = (kind) => entries.filter(r => r.kind === kind && (!school || (r.school || r.name) === school));
    const calls = filter('call'), contacts = filter('contact'), submissions = filter('submission'), usage = filter('usage').filter(r => r.date >= from && r.date <= to), visits = filter('observation');
    const due = calls.filter(r => !r.archived && r.status !== 'Successfully Resolved' && r.followup <= today());
    const contact = entries.find(r => r.kind === 'contact' && r.school === selected && r.entity === entity);
    const targetOf = dayInfo?.targets ? targetFunction(dayInfo.targets.settings, dayInfo.targets.plans, today()) : undefined;
    const isAdmin = data?.actor.role === 'admin', isLeader = Boolean(data?.actor.leader);
    const teacherNames = [...new Set([...(shown?.roster || []).filter((m) => !school || m.school === school).map((m) => m.name), ...members.filter(m => !school || m.school === school).map(m => m.name), ...filter('usage').map(r => r.teacher), ...submissions.map(r => r.teacher)])];
    function chooseConsultant(value) { setConsultant(value); if (school && value && !filterSchools(value, consultants, allSchools).includes(school)) setSchool(''); }
    function chooseSchool(value) { setSchool(value); if (page === 'School 360°') setSchool360View(old => ({ ...old, level: 'portfolio', school: '', teacherKey: '', restoreScroll: 0 })); }
    function choosePeriod(range) { setFrom(range.from); setTo(range.to); run(() => refresh(range)); }
    // Lesson reviews open on today's week when it is in the period, else the nearest end of the period.
    const reviewDay = today() < from ? from : today() > to ? to : today();
    async function run(fn) { setBusy(true); setError(''); setNotice(''); try {
        await fn();
    }
    catch (e) {
        setError(e.message);
    }
    finally {
        setBusy(false);
    } }
    async function api(body) { const r = await successFetch('/api/school-success/portal', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); const d = await r.json(); if (!r.ok)
        throw Error(d.error); return d; }
    function open(kind, r) { setError(''); setModal(kind); setFiles([]); setForm(r ? { ...r, ...(kind === 'member' ? { originalEmail: r.email } : {}) } : { school: selected, recordType: 'Connect call', date: today(), followup: today(), entity, name: contact?.name || '', status: statuses[0], rubrics: Object.fromEntries(rubricNames.map(n => [n, 'B'])), teacher: data?.actor.role === 'teacher' ? data.actor.name : '', module: modules[0], minutes: 0 }); }
    function update(k, v) { setForm(p => ({ ...p, [k]: v })); }
    async function save(e) { e.preventDefault(); await run(async () => { if (modal === 'submission') {
        const fd = new FormData();
        fd.set('data', JSON.stringify(form));
        files.forEach(f => { fd.append('files', f); fd.append('categories', category); });
        const r = await successFetch('/api/school-success/evidence', { method: 'POST', body: fd });
        const d = await r.json();
        if (!r.ok)
            throw Error(d.error);
    }
    else
        await api({ action: modal === 'member' ? 'member' : 'save', kind: modal, data: form, id: form.id, version: form.version }); await refresh(); setModal(''); setNotice('Saved successfully.'); }); }
    const field = (key, label, type = 'text', required = true) => <Field label={label}><input type={type} required={required} value={form[key] ?? ''} onChange={e => update(key, type === 'number' ? Number(e.target.value) : e.target.value)} min={type === 'number' ? 0 : undefined}/></Field>;
    const select = (key, label, opts) => <Field label={label}><select required disabled={modal === 'contact' && Boolean(form.id) && ['school', 'entity'].includes(key)} value={form[key] ?? ''} onChange={e => update(key, e.target.value)}><option value="">Select…</option>{opts.map(o => <option key={o}>{o}</option>)}</select></Field>;
    const textarea = (key, label, required = true) => <Field label={label}><textarea required={required} rows={3} value={form[key] || ''} onChange={e => update(key, e.target.value)}/></Field>;
    const amount = (m) => usage.filter(r => r.module === m).reduce((n, r) => n + r.minutes, 0);
    const changePage = (p) => { if (p === 'Student 360°' && page !== p) { const w = presetRange('thisWeek', today()); if (from === w.from && to === w.to) choosePeriod(presetRange('thisMonth', today())); } if(p === 'School 360°' && page !== p){setSchool('');setSchool360View(old=>({...old,level:'portfolio',school:'',teacherKey:'',restoreScroll:0}));} setPage(p); setMobile(false); setQuery(''); };
    // A card opens its page, or User management on that tab (five areas, 14 December 2026).
    const openCard = (c) => { if (c.startsWith('um:')) { setUserTab(c.slice(3)); changePage('User management'); } else changePage(c); };
    const search = (r) => JSON.stringify(r).toLowerCase().includes(query.toLowerCase());
    const csvExport = (rows, name) => download(name + '.csv', csv(rows.map(({ id, version, kind, feedbackNotes, ...r }) => r)));
    if (auth.step)
        return <SuccessSignIn mode={auth.step} message={auth.message} onDone={() => location.reload()}/>;
    if (counsellor)
        return <main className="teacher-app-shell"><CounsellorApp me={counsellor}/></main>;
    if (!data)
        return <main className="welcome"><div className="brand-icon"><GraduationCap /></div><h1>School Success</h1><p>{error || 'Opening your academic workspace…'}</p>{error && <button className="button primary" onClick={() => location.reload()}>Try again</button>}</main>;
    // Teachers signed in through their school link get the teacher app alone: no staff sidebar, breadcrumb, usage bar
    // or "New preparation" header (owner-approved design, 24 November 2026).
    // School leaders (principal, coordinator, school management) get the review dashboard only (owner decision,
    // 24 November 2026). Super Admin and consultants keep the full workspace.
    if (data.actor.leader && page !== 'Lesson documentation')
        return <main className="teacher-app-shell leader-shell"><LeaderApp data={data} refresh={refresh}/></main>;
    if (data.actor.role === 'school-teacher' && page === 'Teacher portal')
        return <main className="teacher-app-shell">{error && <div role="alert" className="alert error">{error}</div>}{notice && <div role="status" className="alert success"><CheckCircle size={17}/>{notice}</div>}<TeacherPortal data={data} school={school} refresh={refresh}/></main>;
    return <div className="shell"><aside className={'sidebar ' + (mobile ? 'visible' : '')}><a className="brand" href={isAdmin?"/school-success":"#"}><span className="brand-icon"><GraduationCap size={23}/></span><span>School Success<small>INDEPENDENT MODULE</small></span></a><div className="workspace"><span className="workspace-avatar">SS</span><div>School operations<small>{isLeader ? 'School leader' : isAdmin ? 'Administrator' : 'Teacher workspace'}</small></div><span className="live-dot"/></div><p className="nav-label">WORKSPACE</p><nav>{isAdmin ? visibleAreas(Boolean(data.actor.isSuperAdmin)).filter(a => a.key !== 'Settings').map(a => { const Icon = AREA_ICONS[a.key]; const on = areaOf(page, userTab) === a.key; return <button key={a.key} className={on ? 'active' : ''} aria-current={on ? 'page' : undefined} onClick={() => changePage(a.key === 'Today' ? 'Overview' : 'area:' + a.key)}><Icon size={18}/>{a.key}{a.key === 'Schools' && due.length > 0 && <b className="nav-count">{due.length}</b>}</button>; }) : <button className={page === 'Teacher portal' ? 'active' : ''} onClick={() => changePage('Teacher portal')}><GraduationCap size={18}/>Teacher portal</button>}{isAdmin && visibleAreas(Boolean(data.actor.isSuperAdmin)).some(a => a.key === 'Settings') && <button className={'ss-gear' + (areaOf(page, userTab) === 'Settings' ? ' active' : '')} onClick={() => changePage('area:Settings')}><Settings size={18}/>Settings</button>}{isAdmin&&<a className="button" href="/">← Vision</a>}</nav><div className="sidebar-bottom"><div className="help-card"><span className="live-dot"/> School Success workspace<p>Evidence. Insight. Better classrooms.</p></div><div className="profile"><span className="avatar">{data.actor.name?.slice(0, 1)}</span><div>{data.actor.name}<small>{data.actor.role}</small></div>{!data.actor.anonymous && <a href="/" title="Back to Vision" target="_top"><LogOut size={17}/></a>}</div></div></aside><main><header className="topbar"><button className="icon mobile-toggle" aria-label="Open menu" onClick={() => setMobile(!mobile)}><Menu /></button><div className="breadcrumb">Workspace <ChevronRight size={14}/>{page.startsWith('area:') ? <strong>{page.slice(5)}</strong> : <>{isAdmin && areaOf(page, userTab) && areaOf(page, userTab) !== 'Today' && <><button type="button" className="text-button" onClick={() => changePage('area:' + areaOf(page, userTab))}>{areaOf(page, userTab)}</button><ChevronRight size={14}/></>}<strong>{page}</strong></>}</div><div className="top-right"><span className="today"><Calendar size={15}/>{new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' })}</span><span className="avatar small">{data.actor.name?.slice(0, 1)}</span></div></header><div className="content"><div className="page-heading"><div><div className="eyebrow">ACADEMIC OPERATIONS</div><h1>{page === 'Overview' ? 'Every school. A step forward.' : page.startsWith('area:') ? page.slice(5) : page}</h1><p>{{ 'Overview': 'A clear view of your schools, teaching practice and next conversations.', 'School CRM': 'Build stronger school relationships, one meaningful conversation at a time.', 'User management': 'Add and manage schools, teachers and school leaders (principals, coordinators, school management).', 'School 360°': 'Your complete school portfolio, with school and teacher details.', 'Teacher 360°': 'Connect resource engagement, classroom practice and observation feedback.', 'Lesson reviews': 'Review lesson planning and classroom execution.', 'Classroom visits': 'Observe, reflect and agree on the next step.', 'Academic planner': 'Plan the school year: exams, holidays and activities. Teachers see what is published.', 'Growth 360°': 'Admissions enquiries, campaigns with teachers and form links, for schools with the add-on.', 'Data & imports': 'Bring your existing records into your new workspace.', 'Teacher portal': 'Share what happened in your classroom today.', 'Media settings': 'Activate teacher photos, videos and voice recordings.', 'Library': 'The Library pilot: books teachers open in class.', 'Student 360°': 'Library pilot: every child\'s letter and group checks.', 'Teacher PINs': 'Starting PIN and resets for each school.' }[page] || ADMIN_AREAS.find(a => 'area:' + a.key === page)?.ask}</p></div>{page === 'Teacher portal' ? <button className="button primary" onClick={() => window.dispatchEvent(new Event('teacher-new-preparation'))}><Plus size={17}/>New preparation</button> : <button className="button" onClick={() => run(async () => { await refresh(); setNotice('Workspace refreshed'); })}>Refresh data</button>}</div>
 <div className="alert success"><span>{data.source} · Usage {data.period?.from} to {data.period?.to}</span><button className="button" disabled={busy} onClick={() => run(refresh)}>{busy ? 'Loading…' : 'Refresh data'}</button></div>{error && <div role="alert" className="alert error">{error}</div>}{notice && <div role="status" className="alert success"><CheckCircle size={17}/>{notice}</div>}
 {isAdmin && <FilterBar isSuper={Boolean(data.actor.isSuperAdmin)} consultants={consultants} consultant={consultant} setConsultant={chooseConsultant} unassigned={data.actor.isSuperAdmin ? consultantIndex(consultants, allSchools).unassigned.length : 0} schools={schools} pins={pins} school={school} setSchool={chooseSchool} from={from} to={to} today={today()} busy={busy} onPeriod={choosePeriod} query={query} setQuery={setQuery}/>}
 {page === 'Overview' && <><MyDay data={data} schools={allSchools} school={school} who={consultant} setWho={chooseConsultant} today={today()} refresh={refresh} info={dayInfo} infoError={dayError} reloadInfo={loadDay} onOpenRecord={r => { setSchool(r.school); setCrmRecord({ ...r }); changePage('School CRM'); }} onLogCall={s => { setSchool(s); setCrmFocus(n => n + 1); changePage('School CRM'); }} onOpenSchool={s => { setSchool(s); changePage('School CRM'); }}/><section className="card"><div className="card-head"><div><h2>Resource engagement</h2><p>Current reporting period · {from} to {to}</p></div><button className="text-button" onClick={() => changePage('Teacher 360°')}>Explore reports <ArrowUpRight size={15}/></button></div><div className="resource-grid">{modules.map((m, i) => <div key={m}><div className={'resource-icon c' + i}><BookOpen size={20}/></div><h3>{m}</h3><strong>{Math.round(amount(m))}<small> min</small></strong><div className="bar"><span style={{ width: amount(m) ? Math.max(3, amount(m) / Math.max(1, ...modules.map(amount)) * 100) + '%' : '0%' }}/></div></div>)}</div></section></>}
 {page === 'School CRM' && <SchoolCRMPage data={shown} from={from} to={to} schools={schools} school={school} setSchool={setSchool} today={today()} dayInfo={dayInfo} targetOf={targetOf} refresh={refresh} focusLog={crmFocus} focusRecord={crmRecord} pins={pins} onPin={togglePin} onContact={(e, c, s) => open('contact', c || { school: s, entity: e, name: '', phone: '', email: '' })}/>}
 {page === 'User management' && <><div className="section-actions"><button className="button primary" disabled={!data.actor.isSuperAdmin&&!data.actor.canAddSchools} title={!data.actor.isSuperAdmin&&!data.actor.canAddSchools?'Ask Super Admin to add schools for you':undefined} onClick={() => open('school')}><Plus size={16}/>Add school</button><button className="button" disabled={!schools.length||!data.actor.isSuperAdmin} onClick={() => open('member')}><Plus size={16}/>Add teacher</button>{data.actor.isSuperAdmin && <button className="button" disabled={!schools.length} onClick={() => { setUserTab('leaders'); setTimeout(() => { const el = document.querySelector('.leaders-admin'); el?.scrollIntoView({ behavior: 'smooth', block: 'start' }); (el?.querySelector('.leaders-form input') || el?.querySelector('select'))?.focus({ preventScroll: true }); }, 400); }}><Plus size={16}/>Add school leader</button>}</div>
 <div className="um-tabs" role="tablist" aria-label="User management">{(data.actor.isSuperAdmin?[['directory','Schools & teachers'],['students','Students and parents'],['pilot','Library pilot'],['consultants','Consultants'],['leaders','School leaders'],['video','Teacher video']]:[['directory','Schools & teachers'],['students','Students and parents']]).map(([k,l]) => <button key={k} type="button" role="tab" aria-selected={userTab === k} className={'um-tab' + (userTab === k ? ' on' : '')} onClick={() => setUserTab(k)}>{l}</button>)}</div>
 {userTab === 'students' ? <PeopleAdmin key={school} schools={schools} initialSchool={school}/> : data.actor.isSuperAdmin && userTab === 'pilot' ? <LibraryPilotAdmin/> : data.actor.isSuperAdmin && userTab === 'consultants' ? <ConsultantsAdmin/> : data.actor.isSuperAdmin && userTab === 'video' ? <VideoAdmin schools={schools}/> : data.actor.isSuperAdmin && userTab === 'leaders' ? <SchoolLeaders key={school} schools={schools} initialSchool={school || (schools.length === 1 ? schools[0] : '')}/> : <><SchoolDirectory data={shown} school={school} query={query} onEdit={data.actor.isSuperAdmin?m => open('member', m):undefined} onCRM={s => { setSchool(s); changePage('School CRM'); }} onChanged={async (target, s) => { await refresh(); if (target === 'school' && school === s)
        setSchool(''); }}/></>}</>}
 {isAdmin && page === 'Student 360°' && <Student360Admin schools={schools} school={school} from={from} to={to} today={today()}/>}
 {isAdmin && page === 'Library' && <LibraryAdmin isSuper={Boolean(data.actor.isSuperAdmin)}/>}
 {isAdmin && page === 'Teacher PINs' && <TeacherPinAdmin schools={schools}/>}
 {isAdmin && page.startsWith('area:') && (() => { const a = ADMIN_AREAS.find(x => x.key === page.slice(5)); if (!a) return null; return <div className={'ss-area area-' + a.key.split(' ')[0].toLowerCase()}>{visibleCards(a, Boolean(data.actor.isSuperAdmin)).map(c => { const card = ADMIN_CARDS[c], Icon = CARD_ICONS[c] || FolderOpen, count = c === 'School CRM' ? due.length : 0;
  const inner = <><span className="ss-area-icon"><Icon size={22}/></span><span className="ss-area-text"><b>{card.name}</b><small>{card.what}</small><i className="ss-area-was">Was: {card.was}</i></span>{count > 0 ? <span className="ss-area-count">{count}<small>due</small></span> : <ChevronRight size={18} className="ss-area-go"/>}</>;
  return c.startsWith('link:') ? <a key={c} className="ss-area-card" href={c.slice(5)}>{inner}</a> : <button key={c} type="button" className="ss-area-card" onClick={() => openCard(c)}>{inner}</button>; })}</div>; })()}
 {isAdmin && page === 'School 360°' && <SchoolPortfolio periodInBar data={shown} schoolFilter={school} query={query} from={from} to={to} setFrom={setFrom} setTo={setTo} refresh={refresh} view={school360View} onViewChange={setSchool360View} onReview={openReview}/>}
 {page === 'Teacher 360°' && <ReportWorkspace periodInBar data={shown} school={school} from={from} to={to} setFrom={setFrom} setTo={setTo} refresh={refresh} mode={page} onReview={openReview}/>}
 {isAdmin && page === 'Lesson reviews' && <div className="section-actions"><button className="button" onClick={() => csvExport(submissions, 'teacher-submissions')}><Download size={16}/>Export submissions (CSV)</button></div>}
 {isAdmin && page === 'Lesson reviews' && <p className="review-mode-switch">{reviewMode==='screens'?<button type="button" className="text-button" onClick={()=>setReviewMode('list')}>Show the list of all lessons in a date range</button>:<button type="button" className="text-button" onClick={()=>setReviewMode('screens')}>← Back to day-wise, weekly and overview reviews</button>}</p>}
 {isAdmin && page === 'Lesson reviews' && reviewMode === 'list' && <LessonReviewWorkspace periodInBar key={school} data={shown} school={school} from={from} to={to} setFrom={setFrom} setTo={setTo} onApply={()=>run(()=>refresh({from,to}))} busy={busy} query={query} onReview={openReview}/>}
 {isAdmin && page === 'Lesson reviews' && reviewMode === 'screens' && <ReviewScreens key={school + from + to} sidePanel data={shown} school={school} from={from} to={to} initial={{ date: reviewDay, week: weekRange(reviewDay).from }} reloadKey={weeklyReload} onSaved={()=>{void refresh().catch(()=>{});}}/>}
 {isAdmin && page === 'Academic planner' && <AcademicPlanner key={school} school={school} schools={schools} onPickSchool={chooseSchool}/>}
 {isAdmin && page === 'Growth 360°' && (school ? <Growth key={school} school={school}/> : <section className="card"><p className="hint">Choose a school in the filter above to open School Growth 360°.</p></section>)}
 {page === 'Classroom visits' && <ClassroomVisits school={school} schools={schools} roster={shown?.roster || []} entries={entries.filter(r => r.kind === 'submission')} from={from} to={to} earlier={visits.filter(r => !r.visit)}/>}
 {page === 'Data & imports' && <UsageImport refresh={refresh} entries={entries} members={members} onPeriod={async (from, to) => { setFrom(from); setTo(to); await refresh({ from, to }); setPage('Teacher 360°'); }}/>}
 {data.actor.isSuperAdmin && page === 'Media settings' && <MediaSettings refresh={refresh}/>}
 {page === 'Teacher portal' && <TeacherPortal data={data} school={school} refresh={refresh}/>}
 {page === 'Lesson documentation' && docLink && <LessonDocumentationLink data={data} link={docLink.link} onClose={() => { history.replaceState(null, '', '/school-success'); setDocLink(null); setPage(data.actor.role === 'admin' ? 'Overview' : 'Teacher portal'); }}/>}
 <footer>School Success <span>Supporting people. Strengthening practice.</span></footer></div></main>
 {isAdmin && reviewId && <LessonReviewDialog key={reviewId} recordId={reviewId} onClose={()=>setReviewId('')} onSaved={async()=>{setReviewId(''); setNotice('Lesson feedback saved.'); setWeeklyReload(n=>n+1); try { await refresh(); } catch { setError('Feedback was saved. Refresh data to see it here.'); }}}/>}
 {modal && <div className="modal-backdrop" onClick={e => { if (e.target === e.currentTarget && !busy)
            setModal(''); }}><section role="dialog" aria-modal="true" aria-labelledby="dialog-title" className="modal"><div className="card-head"><h2 id="dialog-title">{{ school: 'Add a school', member: 'Teacher access', contact: 'School contact', call: 'Log a conversation', usage: 'Usage session', submission: 'Classroom submission', observation: 'Classroom observation' }[modal]}</h2><button className="icon" aria-label="Close dialog" disabled={busy} onClick={() => setModal('')}><X /></button></div>{error && <div role="alert" className="alert error">{error}</div>}<form onSubmit={save}>
 {modal === 'school' ? <>{field('name', 'School name')}{field('city', 'City', 'text', false)}{field('state', 'State / zone', 'text', false)}</> : <>
 {isAdmin ? select('school', 'School', schools) : <p><b>{data.actor.school}</b> · {data.actor.name}</p>}
 {modal === 'member' && <>{field('name', 'Teacher name')}{field('email', 'Teacher email', 'email')}<p className="hint">This adds the teacher to the School Success directory. Share the school link for preparation and evidence.</p></>}
 {modal === 'contact' && <>{select('entity', 'Contact role', ['Principal', 'Owner', 'Coordinator'])}{field('name', 'Contact name')}{field('phone', 'Mobile number', 'tel')}{field('email', 'Email', 'email', false)}</>}
 {modal === 'call' && <>{select('recordType', 'Conversation type', ['Connect call', 'Ticket'])}{select('entity', 'Contact role', ['Principal', 'Owner', 'Coordinator'])}{field('name', 'Contact name')}<div className="form-grid">{field('date', 'Call date', 'date')}{field('followup', 'Next follow-up', 'date')}</div>{select('status', 'Resolution', Array.from(statuses))}{textarea('notes', 'Discussion notes & commitments')}{field('module', 'Related module', 'text', false)}</>}
 {['usage', 'submission', 'observation'].includes(modal) && <><div className="form-grid">{isAdmin && field('teacher', 'Teacher name')}{field('date', 'Lesson / visit date', 'date')}{field('grade', 'Grade')}{modal === 'submission' && field('section', 'Section', 'text', false)}{field('subject', 'Subject')}</div>{field('topic', 'Lesson / topic')}</>}
 {modal === 'usage' && <>{select('module', 'Resource module', modules)}{field('minutes', 'Usage (minutes)', 'number')}</>}
 {modal === 'submission' && <>{textarea('reflection', 'Lesson reflection', false)}{textarea('materials', 'Materials and activities used', false)}<Field label="Evidence category"><select value={category} onChange={e => setCategory(e.target.value)}>{['Activity', 'Lesson Plan', 'Student Written Work', 'Phonics', 'Portfolio', 'Event Pictures', 'Voice Reflection'].map(s => <option key={s}>{s}</option>)}</select></Field><label className="upload-zone"><Upload /><b>Add classroom evidence</b><span>Photos, video, audio or PDF · 50 MB per file · 100 MB total</span><input type="file" multiple accept=".pdf,.png,.jpg,.jpeg,.webp,.mp4,.mov,.mp3,.m4a,.wav,.webm,.ogg" onChange={e => setFiles(Array.from(e.target.files || []))}/></label>{files.map((f, i) => <small key={i}>{f.name} ({(f.size / 1024 / 1024).toFixed(1)} MB)<br /></small>)}</>}
 {modal === 'observation' && <><h3>Classroom rubric</h3><p className="hint">A: strong practice · B: developing · C: needs support</p>{rubricNames.map(n => <Field label={n} key={n}><select value={form.rubrics?.[n] || 'B'} onChange={e => update('rubrics', { ...form.rubrics, [n]: e.target.value })}>{['A', 'B', 'C'].map(s => <option key={s}>{s}</option>)}</select><small>{rubricConfig[n]?.[form.rubrics?.[n] || 'B']}</small></Field>)}{textarea('strengths', 'Observed strengths')}{textarea('improvements', 'Areas for improvement')}{textarea('actions', 'Agreed next steps')}{field('followup', 'Follow-up date', 'date')}</>}
 </>}<div className="modal-actions"><button type="button" className="button" disabled={busy} onClick={() => setModal('')}>Cancel</button><button className="button primary" disabled={busy}>{busy ? 'Saving…' : 'Save ' + (modal === 'submission' ? 'submission' : 'record')}</button></div></form></section></div>}</div>;
}
