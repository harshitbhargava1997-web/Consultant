'use client';
import {requestJson} from '@/lib/school-success/request-json';
import {successFetch} from '@/lib/school-success/client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle, ClipboardList, Camera, ArrowLeft, Languages, BookOpenCheck, KeyRound, LogOut } from 'lucide-react';
import TeacherLogin, {ChangePin} from './teacher-login';
import TeacherPinAdmin from './teacher-pin-admin';
import {clearTeacherSession} from '@/lib/school-success/teacher-session';
import {linkParams} from '@/lib/school-success/link-params';
import {savedLessonUrl} from '@/lib/school-success/saved-lesson-url';
import LessonPlanForm, {newBlock, dayLabel, hindiOptions} from './lesson-plan-form';
import {SummaryStrip, RecentLessons, FeedbackCard, newFeedbackCount} from './teacher-summary';
import {TeacherHome, TabBar, ProfileSheet, PlanReader, todaysLessons} from './teacher-app';
import OnboardingVideo, {videoApi, TrainingButton, TrainingSheet} from './onboarding-video';
import SchoolSharingLinks from './school-sharing-links';
import LessonEvidence from './lesson-evidence';
import {SchoolCalendar} from './school-calendar';
import {TeacherParents} from './parents';
import TeacherGrowth, {GrowthButton} from './growth-teacher';
import {VisitFeedback} from './classroom-visits';
import {unnotedCount} from '@/lib/school-success/classroom-visits';
import {soonFor} from '@/lib/school-success/academic-planner';
import {CalendarDays} from 'lucide-react';
import dynamic from 'next/dynamic';
const LibraryReader = dynamic(() => import('./library-reader'), { loading: () => null });
import { submissionSchema } from '@/lib/school-success/teacher-submissions';
import { planSubmissions, nextSchoolDay, PLAN_TYPES } from '@/lib/school-success/planning-guide';
const day = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function storedType(){try{const v=localStorage.getItem('school-success:plan-type');return PLAN_TYPES.includes(v)?v:'weekly';}catch{return 'weekly';}} // Weekly subject plan first (owner decision, 28 November 2026)
export function emptyPlan(type=storedType(),today=day()){const first=nextSchoolDay(today);return {v:2,type,date:first,shared:{grade:'',section:'A',subject:'',submissionId:crypto.randomUUID()},blocks:[newBlock(type==='weekly'?{date:first}:{})],saved:{}};}
// Restores a planning draft from this tab, including drafts saved by the earlier one-date form.
export function restoreDraft(raw){
 if(!raw||typeof raw!=='object')return null;
 if(Array.isArray(raw.periods)&&uuid.test(raw.id||''))return {...emptyPlan('daily'),date:raw.date,shared:{grade:'',section:'A',subject:'',submissionId:raw.id},blocks:raw.periods.filter(p=>uuid.test(p?.id||'')).map(p=>({...newBlock(),...p,files:undefined}))};
 if(raw.v!==2||!PLAN_TYPES.includes(raw.type)||!Array.isArray(raw.blocks)||!raw.blocks.length||!uuid.test(raw.shared?.submissionId||''))return null;
 if(raw.blocks.some(b=>!uuid.test(b?.id||'')||!uuid.test(b?.submissionId||'')))return null;
 return {...raw,saved:raw.saved&&typeof raw.saved==='object'?raw.saved:{}};
}
export default function TeacherPortal({ data, school, refresh }) {
    const admin = data.actor.role === 'admin', schoolLink = data.actor.role === 'school-teacher', roster = data.roster || [];
    const schools = [...new Set([...roster.map(r => r.school), ...(data.entries || []).map((r) => r.school || r.name)])].filter(Boolean).sort();
    const [selectedSchool, setSchool] = useState(admin ? school || schools[0] || '' : data.actor.school), [teacher, setTeacher] = useState(admin ? '' : data.actor.name);
    const [plan, setPlan] = useState(() => emptyPlan('daily')), [busy, setBusy] = useState(''), [error, setError] = useState(''), [receipt, setReceipt] = useState(null), [mode, setMode] = useState(''), [resumeToken, setResumeToken] = useState(''), [savedLinks, setSavedLinks] = useState([]);
    const [summary, setSummary] = useState(null), [summaryError, setSummaryError] = useState(''), [summaryLoading, setSummaryLoading] = useState(false);
    const top = useRef(null), [pinPanel, setPinPanel] = useState(false), [pinNotice, setPinNotice] = useState('');
    // Teacher app (school-link teachers): the plan being read, the period Add evidence opens on, and the profile menu.
    const [readTarget, setReadTarget] = useState(null), [evPeriod, setEvPeriod] = useState(null), [sheet, setSheet] = useState(false);
    // "How to use" video: shown after PIN sign-in until watched; replay from the profile menu.
    const [video, setVideo] = useState({ id: '', watched: true, replay: false });
    useEffect(() => { if (admin && school) setSchool(school); }, [admin, school]);
    useEffect(() => { const token = new URLSearchParams(location.search).get('resume'); if (token) { setResumeToken(token); setMode('evidence'); } try {
        const stored = JSON.parse(localStorage.getItem('school-success:teacher-lesson-links-v1') || '[]');
        if (Array.isArray(stored)) setSavedLinks(stored.filter(l => typeof l?.url === 'string' && savedLessonUrl(l.url, location.origin) && typeof l.submissionId === 'string'));
    } catch { } }, []);
    useEffect(() => { const open = () => { const url = new URL(location.href); url.searchParams.delete('resume'); window.history.replaceState(null, '', url.href); setMode('preparation'); setResumeToken(''); requestAnimationFrame(() => document.getElementById('teacher-submission-form')?.scrollIntoView({ behavior: 'smooth' })); }; window.addEventListener('teacher-new-preparation', open); return () => window.removeEventListener('teacher-new-preparation', open); }, []);
    const teachers = [...new Set(roster.filter(r => r.school === selectedSchool).map(r => r.name))].sort();
    const teacherValue = admin ? teacher : data.actor.name;
    const contextHeaders = () => { const access = linkParams().get('access'); return access ? { 'X-School-Link': access, 'X-Teacher': encodeURIComponent(teacherValue) } : {}; };

    const [language,setLanguage]=useState(''),[draftReady,setDraftReady]=useState(''),[draftStatus,setDraftStatus]=useState('');
    const t=(en,hi)=>language==='hi'?hi:en;
    useEffect(()=>{try{const v=localStorage.getItem('school-success:language');if(v==='en'||v==='hi')setLanguage(v);}catch{}},[]);
    function chooseLanguage(v){setLanguage(v);try{localStorage.setItem('school-success:language',v);}catch{}}
    const draftKey='school-success:planning-draft:'+JSON.stringify([data.actor.email||data.actor.role,selectedSchool,teacherValue]);
    useEffect(()=>{
      setDraftReady('');
      let restored=null;try{restored=restoreDraft(JSON.parse(sessionStorage.getItem(draftKey)||'null'));}catch{}
      setPlan(restored||emptyPlan());setDraftReady(draftKey);
    },[draftKey]);
    useEffect(()=>{if(draftReady!==draftKey||!teacherValue)return;try{sessionStorage.setItem(draftKey,JSON.stringify(plan));setDraftStatus(t('Draft kept in this browser tab','प्रारूप इस टैब में सुरक्षित है'));}catch{setDraftStatus(t('Draft could not be kept on this device. Keep this tab open.','इस उपकरण पर प्रारूप नहीं सहेजा जा सका। टैब खुला रखें।'));}},[draftReady,draftKey,plan,language]);

    async function request(body) {
        return requestJson(() => successFetch('/api/school-success/evidence', {method: 'POST', headers: {'Content-Type': 'application/json', ...contextHeaders()}, body: JSON.stringify(body)}));
    }
    // A teacher's edit, cancel or note on her own saved plan (owner decision, 4 December 2026).
    async function planChangeApi(body) {
        return requestJson(() => successFetch('/api/school-success/plan-changes', {method: 'POST', headers: {'Content-Type': 'application/json', ...contextHeaders()}, body: JSON.stringify(body)}));
    }
    // Day status in the Planner (owner decision, 28 November 2026): the teacher's own day; a staff member using
    // this portal saves it for the chosen teacher.
    async function dayApi(body) {
        return requestJson(() => successFetch('/api/school-success/day-status', {method: 'POST', headers: {'Content-Type': 'application/json', ...contextHeaders()}, body: JSON.stringify({ ...body, school: selectedSchool, teacher: teacherValue })}));
    }
    async function loadSummary() {
        if (!selectedSchool || !teacherValue) { setSummary(null); return; }
        setSummaryLoading(true); setSummaryError('');
        try { setSummary(await request({ action: 'myLessons', school: selectedSchool, teacher: teacherValue })); }
        catch (e) { setSummaryError(t('Your lesson summary could not be loaded. ','आपका सारांश नहीं खुल सका। ') + (e.message || '')); }
        finally { setSummaryLoading(false); }
    }
    useEffect(() => { setSummary(null); if (language) void loadSummary(); }, [selectedSchool, teacherValue, language]);
    // Library pilot (30 November 2026): the Library tab shows only when Super Admin has turned the pilot on for this teacher.
    const [libraryOpen, setLibraryOpen] = useState(false);
    // Parent connect (13 December 2026): More → Parents shows only when it is switched on for the school.
    const [parentsOpen, setParentsOpen] = useState(false);
    // The school's published academic planner (School calendar), loaded once for the Home line.
    const [calendar, setCalendar] = useState(null);
    // Reads retry; saves are sent once so a dropped connection never logs the same call twice.
    const parentsApi = body => requestJson(() => successFetch('/api/school-success/parents', {method: 'POST', headers: {'Content-Type': 'application/json', ...contextHeaders()}, body: JSON.stringify(body)}), {attempts: body.action === 'status' || body.action === 'home' ? 3 : 1});
    const calendarApi = () => requestJson(() => successFetch('/api/school-success/academic-planner', {method: 'POST', headers: {'Content-Type': 'application/json', ...contextHeaders()}, body: JSON.stringify({action: 'calendar'})}));
    // School Growth 360°: the Growth button while a campaign the teacher is on runs (8 December 2026). Silent when the
    // school does not have the add-on or nothing is running.
    const [growth, setGrowth] = useState(null);
    const growthApi = body => requestJson(() => successFetch('/api/school-success/growth', {method: 'POST', headers: {'Content-Type': 'application/json', ...contextHeaders()}, body: JSON.stringify(body)}));
    const loadGrowth = () => growthApi({action: 'teacher-home'}).then(setGrowth).catch(() => {});
    useEffect(() => { setGrowth(null); if (!schoolLink || !teacherValue) return; void loadGrowth(); }, [schoolLink, teacherValue]);
    useEffect(() => { setCalendar(null); if (!schoolLink || !teacherValue) return; let live = true; calendarApi().then(r => { if (live) setCalendar(r.planner || null); }).catch(() => {}); return () => { live = false; }; }, [schoolLink, teacherValue]);
    // Classroom visits shared with this teacher (7 December 2026): not-yet-noted ones count as new feedback.
    const [visitNew, setVisitNew] = useState(0);
    useEffect(() => { setVisitNew(0); if (!schoolLink || !teacherValue) return; let live = true; requestJson(() => successFetch('/api/school-success/classroom-visits', {method: 'POST', headers: {'Content-Type': 'application/json', ...contextHeaders()}, body: JSON.stringify({action: 'mine'})})).then(r => { if (live) setVisitNew(unnotedCount(r.visits)); }).catch(() => {}); return () => { live = false; }; }, [schoolLink, teacherValue]);
    const myGrades = [...new Set((summary?.lessons || []).flatMap(l => l.periods || []).map(p => p.grade).filter(Boolean))];
    useEffect(() => { setParentsOpen(false); if (!schoolLink || !teacherValue) return; let live = true; parentsApi({action: 'status'}).then(v => { if (live) setParentsOpen(Boolean(v?.on)); }).catch(() => {}); return () => { live = false; }; }, [schoolLink, teacherValue]);
    useEffect(() => { setLibraryOpen(false); if (!schoolLink || !teacherValue) return; let live = true; successFetch('/api/school-success/library').then(r => r.ok ? r.json() : null).then(v => { if (live) setLibraryOpen(Boolean(v?.open)); }).catch(() => {}); return () => { live = false; }; }, [schoolLink, teacherValue]);
    // Training videos (1 December 2026): a Training button in the top bar lists the walkthrough and the lesson plan
    // training video; neither is a gate after the first walkthrough.
    const [training, setTraining] = useState({ videoId: '', open: false }), [trainingSheet, setTrainingSheet] = useState(false);
    const loadTraining = () => videoApi({ action: 'get', kind: 'lessonPlan' }, contextHeaders).then(r => setTraining(x => ({ ...x, ...r }))).catch(() => {});
    useEffect(() => { setTraining({ videoId: '', open: false }); if (schoolLink && teacherValue) void loadTraining(); }, [schoolLink, teacherValue]);
    useEffect(() => { if (!schoolLink || !teacherValue) return; videoApi({ action: 'get' }, contextHeaders).then(r => setVideo({ id: r.videoId || '', watched: !r.videoId || !!r.watched, replay: false, percent: r.percent || 0, completedAt: r.completedAt || null, position: r.position || 0, furthest: r.furthest || 0 })).catch(() => {}); }, [schoolLink, teacherValue]);
    async function signOut() { clearTeacherSession(); setMode(''); setResumeToken(''); setReceipt(null); setPinPanel(false); const url = new URL(location.href); url.searchParams.delete('teacher'); url.searchParams.delete('resume'); historyReplace(url); try { await refresh(); } catch (e) { setError(e.message); } }
    function historyReplace(url) { window.history.replaceState(null, '', url.href); }
    function go(next) { const url = new URL(location.href); url.searchParams.delete('resume'); historyReplace(url); if (next !== 'evidence') setResumeToken(''); setMode(next); setError(''); requestAnimationFrame(() => top.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })); }
    function openLesson(token, period = null) { setEvPeriod(Number.isInteger(period) ? period : null); setResumeToken(token); setMode('evidence'); setReceipt(null); requestAnimationFrame(() => (schoolLink ? top.current : document.getElementById('lesson-evidence'))?.scrollIntoView({ behavior: 'smooth', block: 'start' })); }
    // The teacher marks one piece of feedback as read; the reviewer sees "Teacher noted" with the date.
    async function noteFeedback(f) {
        const r = await request({ action: 'noteFeedback', recordId: f.recordId, key: f.key });
        setSummary(s => s && ({ ...s, feedback: s.feedback.map(x => x.recordId === f.recordId && x.key === f.key ? { ...x, notedAt: r.notedAt || new Date().toISOString() } : x) }));
    }
    function readPlan(token, period = 0, match = null) { setReadTarget({ token, period, match }); setMode('read'); setReceipt(null); requestAnimationFrame(() => top.current?.scrollIntoView({ block: 'start' })); }

    // Saves one day's lesson plan through the preparation workflow (prepare, then commit).
    async function saveOne(sub) {
        // The plan is saved as text in the lesson record; no PDF is made (owner decision, 25 November 2026).
        // Reports read the plan from the lesson record (see lib/school-success/lesson-plan-items.js).
        const submission = submissionSchema.parse({ id: sub.id, school: selectedSchool, teacher: teacherValue, date: sub.date, periods: sub.periods.map(p => ({ id: p.id, grade: p.grade, section: p.section, subject: p.subject, topic: p.topic, reflection: p.reflection, materials: p.materials })), files: [] });
        const prepared = await request({ action: 'prepare', mode: 'preparation', submission });
        if (prepared.saved) return prepared;
        return request({ action: 'commit', token: prepared.token, submission });
    }
    // Library lessons (owner decisions, 2–3 December 2026): "Add to plan" and "Plan the rest of a group" save through
    // saveOne like any other plan. Only a signed-in teacher gets this; the latest functions are read through a ref.
    const planFns = useRef({}); planFns.current = { saveOne, dayApi, loadSummary };
    const planApi = useMemo(() => schoolLink && selectedSchool && teacherValue ? { save: sub => planFns.current.saveOne(sub), lessons: summary?.lessons || [], readDays: (from, to) => planFns.current.dayApi({ action: 'read', from, to }), refresh: () => planFns.current.loadSummary() } : null, [schoolLink, selectedSchool, teacherValue, summary?.lessons]);
    async function submit(e) { e.preventDefault(); if (busy) return; setError(''); setReceipt(null);
        const subs = planSubmissions({ ...plan, school: selectedSchool, teacher: teacherValue });
        let saved = { ...(plan.saved || {}) };
        try {
            for (const [i, sub] of subs.entries()) {
                if (saved[sub.id]) continue;
                setBusy(subs.length > 1 ? t('Saving ' + (i + 1) + ' of ' + subs.length, (i + 1) + ' / ' + subs.length + ' सहेजा जा रहा है') : t('Saving your lesson plan', 'आपकी पाठ योजना सहेजी जा रही है'));
                const result = await saveOne(sub);
                const returnUrl = new URL(location.href);
                returnUrl.searchParams.set('resume', result.resumeToken); returnUrl.searchParams.set('teacher', teacherValue); returnUrl.searchParams.set('view', 'teacher');
                saved = { ...saved, [sub.id]: { submissionId: result.submissionId || sub.id, alreadySaved: !!result.alreadySaved, url: returnUrl.href, date: sub.date, periods: sub.periods.map(p => ({ grade: p.grade, section: p.section, subject: p.subject, topic: p.topic })) } };
                // Remember progress so a retry after a failure continues with the next day instead of repeating.
                setPlan(p => ({ ...p, saved }));
            }
            const items = subs.map(s => saved[s.id]);
            setReceipt({ type: plan.type, items });
            const links = [...items.map(r => ({ submissionId: r.submissionId, url: r.url, school: selectedSchool, teacher: teacherValue, date: r.date })), ...savedLinks.filter(l => !items.some(r => r.submissionId === l.submissionId))].slice(0, 30);
            setSavedLinks(links);
            try { localStorage.setItem('school-success:teacher-lesson-links-v1', JSON.stringify(links)); } catch { }
            const keep = plan.type === 'weekly' ? { shared: { ...plan.shared, submissionId: crypto.randomUUID() } } : {};
            setPlan({ ...emptyPlan(plan.type), ...keep });
            setMode('');
            requestAnimationFrame(() => top.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
            void loadSummary();
            if (admin) void refresh().catch(() => setError('Your submission is saved. Refresh the workspace to update the report.'));
        } catch (e) {
            const count = Object.keys(saved).length - Object.keys(plan.saved || {}).length;
            setError((e instanceof Error ? e.message : 'Could not save.') + ' ' + (count > 0 ? t(count + ' of ' + subs.length + ' were saved. Submit again to save the rest.', subs.length + ' में से ' + count + ' सहेजे गए। बाकी सहेजने के लिए फिर जमा करें।') : t('Your plan is still here. Submit again to retry.', 'आपकी योजना यहीं है। फिर से जमा करें।')));
        } finally { setBusy(''); }
    }
    const option = v => language === 'hi' ? (hindiOptions[v] || v.replace('Grade ', 'कक्षा ')) : v;

    if(!language)return <section className="lp-language"><span className="lp-language-icon"><Languages size={28}/></span><h2>Choose your language</h2><p>अपनी भाषा चुनें</p><div className="lp-language-options"><button type="button" onClick={()=>chooseLanguage('en')}><span>Aa</span><b>English</b></button><button type="button" onClick={()=>chooseLanguage('hi')}><span>अ</span><b>हिन्दी</b></button></div></section>;
    if(schoolLink && !data.actor.name)return <div className="teacher-workspace tp" lang={language}><div className="tp-top"><div><span className="eyebrow">{t('SCHOOL SUCCESS','स्कूल सक्सेस')}</span><h2>{t('Teacher sign-in','शिक्षक साइन इन')}</h2></div><label className="tp-language"><Languages size={16}/><select aria-label={t('Language','भाषा')} value={language} onChange={e=>chooseLanguage(e.target.value)}><option value="en">English</option><option value="hi">हिन्दी</option></select></label></div><TeacherLogin language={language} school={data.actor.school} teachers={roster.map(r => r.name)} onSignedIn={async () => { const url = new URL(location.href); url.searchParams.delete('teacher'); historyReplace(url); await refresh(); }}/></div>;
    const identity = admin ? <div className="lp-shared"><label className="field"><span>{t('School','विद्यालय')}</span><select value={selectedSchool} onChange={e => { setSchool(e.target.value); setTeacher(''); }}><option value="">{t('Select school','विद्यालय चुनें')}</option>{schools.map(s => <option key={s}>{s}</option>)}</select></label><label className="field"><span>{t('Teacher','शिक्षक')}</span>{teachers.length ? <select value={teacherValue} onChange={e => setTeacher(e.target.value)}><option value="">{t('Select teacher','शिक्षक चुनें')}</option>{teachers.map(n => <option key={n}>{n}</option>)}</select> : <input value={teacher} onChange={e => setTeacher(e.target.value)}/>}</label></div>
        : null;
    const who = JSON.stringify([data.actor.email || data.actor.role, selectedSchool, teacherValue]);
    const receiptCard = receipt ? <section className="ts-card tp-receipt" role="status"><div className="ts-card-head"><div><h3><CheckCircle size={20}/> {receipt.type === 'weekly' ? t('Weekly plan saved','साप्ताहिक योजना सहेजी गई') : t('Lesson plan saved','पाठ योजना सहेजी गई')}</h3><p>{t('After teaching, your lessons appear under “Recent lessons”.','पढ़ाने के बाद आपके पाठ “हाल के पाठ” में दिखेंगे।')}</p></div></div>
      <ul className="tp-receipt-list">{receipt.items.map(r => <li key={r.submissionId}><span><b>{dayLabel(r.date, language)}</b>{r.periods.map((p, i) => <small key={i}>{[option(p.grade) + (p.section && p.section !== 'Not Applicable' ? ' ' + p.section : ''), option(p.subject), p.topic].filter(Boolean).join(' · ')}</small>)}</span><a className="text-button" href={r.url}>{t('Return link','वापसी लिंक')}</a></li>)}</ul>
      <p className="hint">{t('Receipt','रसीद')}: <code>{receipt.items.map(r => r.submissionId.slice(0, 8)).join(', ')}</code></p></section> : null;
    if (schoolLink) {
        const initials = String(teacherValue || '').split(' ').filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();
        const label = p => [[option(p.grade), p.section && p.section !== 'Not Applicable' ? p.section : ''].filter(Boolean).join(' '), option(p.subject)].filter(Boolean).join(' · ');
        const next = todaysLessons(summary).find(l => l.resumeToken !== resumeToken && !l.evidence);
        const tab = next => { setSheet(false); if (next === 'read') return; go(next); };
        const soon = soonFor(calendar?.published?.items, myGrades, summary?.today || day());
        const soonLine = soon.length > 0 && <button type="button" className="ta-soon" onClick={() => go('calendar')}><CalendarDays size={16}/><span><b>{soon[0].from <= (summary?.today || day()) ? t('Today','आज') : soon[0].from === new Date(Date.parse((summary?.today || day()) + 'T00:00:00Z') + 86400000).toISOString().slice(0, 10) ? t('Tomorrow','कल') : dayLabel(soon[0].from, language).split(',')[0]}</b>: {soon[0].name}{soon.length > 1 ? ' ' + t('and ' + (soon.length - 1) + ' more', 'और ' + (soon.length - 1)) : ''}</span>{t('School calendar','विद्यालय कैलेंडर')}</button>;
        if (video.id && (!video.watched || video.replay)) return <div className="teacher-workspace tp ta-app" lang={language} ref={top}>
         <div className="ta-top"><div className="ta-brand"><i>S</i>School Success</div></div>
         <OnboardingVideo key={video.id + (video.replay ? ':r' : '')} videoId={video.id} language={language} headers={contextHeaders} firstTime={!video.watched} resume={{ position: video.position, furthest: video.furthest, completed: video.watched, percent: video.percent }} watermark={teacherValue + ' · ' + selectedSchool} onDone={() => { setVideo(v => ({ ...v, watched: true, replay: false })); videoApi({ action: 'get' }, contextHeaders).then(r => setVideo(v => ({ ...v, percent: r.percent || 0, completedAt: r.completedAt || null, position: r.position || 0, furthest: r.furthest || 0, watched: !r.videoId || !!r.watched }))).catch(() => {}); }}/>
        </div>;
        const trainingItems = [video.id && { kind: 'walkthrough', title: t('Portal walkthrough', 'पोर्टल परिचय'), sub: t('How to use School Success', 'School Success कैसे इस्तेमाल करें'), watched: video.watched, percent: video.percent, completedAt: video.completedAt }, training.videoId && { kind: 'lessonPlan', title: t('Lesson plan training', 'पाठ योजना प्रशिक्षण'), sub: t('How to write a good lesson plan', 'अच्छी पाठ योजना कैसे लिखें'), watched: training.watched, percent: training.percent, completedAt: training.completedAt }].filter(Boolean);
        if (training.open && training.videoId) return <div className="teacher-workspace tp ta-app" lang={language} ref={top}>
         <div className="ta-top"><div className="ta-brand"><i>S</i>School Success</div></div>
         <OnboardingVideo key={'lp:' + training.videoId} kind="lessonPlan" videoId={training.videoId} language={language} headers={contextHeaders} firstTime={false} resume={{ position: training.position, furthest: training.furthest, completed: training.watched, percent: training.percent }} watermark={teacherValue + ' · ' + selectedSchool} onDone={() => { setTraining(x => ({ ...x, open: false })); void loadTraining(); }}/>
        </div>;
        return <div className="teacher-workspace tp ta-app" lang={language} ref={top}>
         <div className="ta-top"><div className="ta-brand"><i>S</i>School Success</div>{trainingItems.length > 0 && <TrainingButton count={trainingItems.filter(v => !v.watched).length} language={language} onOpen={() => setTrainingSheet(true)}/>}<button type="button" className="ta-avatar" aria-label={t('Your profile','आपकी प्रोफ़ाइल')} onClick={() => setSheet(true)}>{initials}</button></div>
         {pinPanel && <ChangePin language={language} teacher={teacherValue} onCancel={() => setPinPanel(false)} onDone={() => { setPinPanel(false); setPinNotice(t('Your new PIN is saved. Other phones were signed out.','आपका नया PIN सहेजा गया। दूसरे फ़ोन से साइन आउट हो गया।')); }}/>}
         {pinNotice && <div className="alert success" role="status">{pinNotice}</div>}
         {!data.uploadsEnabled && <div className="alert" role="status">{t('Lesson plans and written reflections are active. Photo and video uploads are waiting for the school’s media storage.','पाठ योजना और लिखित चिंतन चालू हैं। फोटो और वीडियो अपलोड मीडिया भंडारण जुड़ने के बाद चालू होंगे।')}</div>}
         {mode === '' && <TeacherHome summary={summary} language={language} teacher={teacherValue} school={selectedSchool} newFeedback={newFeedbackCount(summary, who) + visitNew} onRead={readPlan} onEvidence={openLesson} onPlan={() => go('preparation')} dayApi={selectedSchool && teacherValue ? dayApi : undefined} loading={summaryLoading} error={summaryError} onRetry={loadSummary} notice={<>{receiptCard}{soonLine}<GrowthButton campaigns={growth?.campaigns} language={language} onOpen={() => go('growth')}/></>}/>}
         {mode === 'read' && readTarget && <PlanReader key={readTarget.token + ':' + readTarget.period} marks={(summary?.feedback || []).flatMap(f => f.highlights || [])} token={readTarget.token} periodIndex={readTarget.period} match={readTarget.match} request={request} language={language} today={summary?.today || day()} onBack={() => go('')} onEvidence={openLesson} planApi={schoolLink ? planChangeApi : null} onChanged={() => void loadSummary()}/>}
         {mode === 'evidence' && <div id="lesson-evidence"><LessonEvidence language={language} key={selectedSchool + '|' + teacherValue + '|' + resumeToken} token={resumeToken} headers={contextHeaders} uploadsEnabled={data.uploadsEnabled} school={selectedSchool} teacher={teacherValue} compactSearch lessonChoices={summary?.lessons} onPickLesson={token => openLesson(token)} initialPeriod={evPeriod} onReadPlan={readPlan} onHome={() => go('')} nextLesson={next && { badge: dayLabel(next.plannedOn, language).split(',')[0], title: label(next.periods[0] || {}) + (next.periods.length > 1 ? ' +' + (next.periods.length - 1) : ''), subtitle: (next.periods[0]?.topic || '') + ' · ' + t('Read plan','योजना पढ़ें'), onOpen: () => readPlan(next.resumeToken, 0, next.periods[0]) }} onSaved={async () => { void loadSummary(); }}/></div>}
         {mode === 'growth' && growth && <TeacherGrowth home={growth} api={growthApi} language={language} onBack={() => go('')} reload={loadGrowth}/>}
         {mode === 'calendar' && <SchoolCalendar load={calendarApi} grades={myGrades} school={selectedSchool} language={language} today={summary?.today || day()} onBack={() => go('')}/>}
         {mode === 'parents' && parentsOpen && <TeacherParents key={selectedSchool + '|' + teacherValue} api={parentsApi} language={language} onBack={() => go('')}/>}
         {mode === 'library' && libraryOpen && <LibraryReader key={selectedSchool + '|' + teacherValue} onEvidence={() => go('evidence')} planApi={planApi}/>}
         {mode === 'feedback' && <div className="ta-feedback">{schoolLink && teacherValue && <VisitFeedback language={language} contextHeaders={contextHeaders} onCount={setVisitNew}/>}<FeedbackCard summary={summary} language={language} who={who} onOpen={token => readPlan(token, 0)} onNote={noteFeedback} filters/></div>}
         {mode === 'preparation' && <LessonPlanForm key={draftKey} language={language} plan={plan} setPlan={setPlan} identity={identity} submit={submit} busy={busy} error={error} canSave={!!selectedSchool && !!teacherValue} draftStatus={draftStatus} today={day()} savedLessons={summary?.lessons || []} onReadSaved={schoolLink ? readPlan : null} dayApi={selectedSchool && teacherValue ? dayApi : undefined} plannerItems={calendar?.published?.items} plannerGrades={myGrades}/>}
         {mode !== 'preparation' && error && <div className="alert error" role="alert">{error}</div>}
         <TabBar mode={mode} onGo={tab} badge={mode === 'feedback' ? 0 : newFeedbackCount(summary, who) + visitNew} language={language} disabled={!!busy} library={libraryOpen} parents={parentsOpen}/>
         {trainingSheet && <TrainingSheet items={trainingItems} language={language} onClose={() => setTrainingSheet(false)} onPlay={kind => { setTrainingSheet(false); if (kind === 'walkthrough') setVideo(v => ({ ...v, replay: true })); else setTraining(x => ({ ...x, open: true })); }}/>}
         <ProfileSheet open={sheet} onClose={() => setSheet(false)} name={teacherValue} school={selectedSchool} language={language} onLanguage={chooseLanguage} onChangePin={() => { setSheet(false); setPinNotice(''); setPinPanel(true); requestAnimationFrame(() => top.current?.scrollIntoView({ block: 'start' })); }} onLogout={() => { setSheet(false); void signOut(); }} onVideo={video.id ? () => { setSheet(false); setVideo(v => ({ ...v, replay: true })); } : undefined}/>
        </div>;
    }
    return <div className="teacher-workspace tp" lang={language} ref={top}>
     <div className="tp-top">
      <div><span className="eyebrow">{t('REFLECT • SHARE • GROW','सोचें • साझा करें • आगे बढ़ें')}</span><h2>{teacherValue ? t('Welcome, ','नमस्ते, ') + teacherValue : t('Teacher workspace','शिक्षक कार्यक्षेत्र')}</h2><p>{selectedSchool}</p></div>
      <div className="tp-tools"><label className="tp-language"><Languages size={16}/><select aria-label={t('Language','भाषा')} value={language} disabled={!!busy} onChange={e=>chooseLanguage(e.target.value)}><option value="en">English</option><option value="hi">हिन्दी</option></select></label>
       {schoolLink && <><button type="button" className="tp-chip" disabled={!!busy} onClick={() => { setPinPanel(v => !v); setPinNotice(''); }}><KeyRound size={15}/>{t('Change PIN','PIN बदलें')}</button><button type="button" className="tp-chip" disabled={!!busy} onClick={() => void signOut()}><LogOut size={15}/>{t('Log out','लॉग आउट')}</button></>}</div>
     </div>
     {schoolLink && pinPanel && <ChangePin language={language} teacher={teacherValue} onCancel={() => setPinPanel(false)} onDone={() => { setPinPanel(false); setPinNotice(t('Your new PIN is saved. Other phones were signed out.','आपका नया PIN सहेजा गया। दूसरे फ़ोन से साइन आउट हो गया।')); }}/>}
     {pinNotice && <div className="alert success" role="status">{pinNotice}</div>}
     {admin && <SchoolSharingLinks schools={[...new Set(roster.map(r => r.school))].filter(Boolean).sort()}/>}
     {admin && <TeacherPinAdmin schools={[...new Set(roster.map(r => r.school))].filter(Boolean).sort()}/>}
     {!data.uploadsEnabled && <div className="alert" role="status">Lesson details and written reflections are active. Photo, video and voice uploads are awaiting the administrator’s media-storage connection.</div>}
     {teacherValue && mode !== 'preparation' && <SummaryStrip summary={summary} language={language}/>}
     {receiptCard}
     {mode && <button type="button" className="text-button tp-back" onClick={() => go('')}><ArrowLeft size={15}/>{t('Back to home','मुख्य पृष्ठ पर लौटें')}</button>}
     <div className={'teacher-actions tp-actions' + (mode ? ' compact' : '')} role="group" aria-label={t('What would you like to do?','आप क्या करना चाहेंगे?')}>
      <button className={'teacher-action' + (mode === 'preparation' ? ' selected' : '')} aria-pressed={mode === 'preparation'} type="button" disabled={!!busy} onClick={() => go('preparation')}><span className="tp-action-icon"><ClipboardList size={24}/></span><b>{t('Submit lesson plan','पाठ योजना जमा करें')}</b><span>{t('Plan the next day, or one subject for the week.','अगले दिन की, या एक विषय की साप्ताहिक योजना बनाएँ।')}</span></button>
      <button className={'teacher-action' + (mode === 'evidence' ? ' selected' : '')} aria-pressed={mode === 'evidence'} type="button" disabled={!!busy} onClick={() => go('evidence')}><span className="tp-action-icon c2"><Camera size={24}/></span><b>{t('Add evidence','प्रमाण जोड़ें')}</b><span>{t('After teaching, add photos, written work and your reflection.','कक्षा के बाद फोटो, लिखित कार्य और चिंतन जोड़ें।')}</span></button>
     </div>
     {mode === '' && teacherValue && <div className="tp-home-grid">
      <RecentLessons summary={summary} language={language} onOpen={openLesson} limit={3} onShowAll={() => go('evidence')} loading={summaryLoading} error={summaryError} onRetry={loadSummary}/>
      <FeedbackCard summary={summary} language={language} who={who} onOpen={openLesson}/>
     </div>}
     {mode === '' && !teacherValue && admin && <section className="ts-card"><div className="ts-empty"><BookOpenCheck size={28}/><p>{t('Choose a teacher to see their lessons.','पाठ देखने के लिए शिक्षक चुनें।')}</p></div>{identity}</section>}
     {mode === 'evidence' && <>
      {admin && <section className="ts-card">{identity}</section>}
      {!resumeToken && <RecentLessons summary={summary} language={language} onOpen={openLesson} loading={summaryLoading} error={summaryError} onRetry={loadSummary}/>}
      <div id="lesson-evidence"><LessonEvidence language={language} key={selectedSchool + '|' + teacherValue + '|' + resumeToken} token={resumeToken} headers={contextHeaders} uploadsEnabled={data.uploadsEnabled} school={selectedSchool} teacher={teacherValue} compactSearch lessonChoices={summary?.lessons} onPickLesson={openLesson} onSaved={async () => { void loadSummary(); if (admin) await refresh(); }}/></div>
      {savedLinks.some(l => l.school === selectedSchool && l.teacher === teacherValue) && <section className="ts-card"><details><summary>{t('Saved lessons on this device','इस उपकरण पर सहेजे गए पाठ')}</summary>{savedLinks.filter(l => l.school === selectedSchool && l.teacher === teacherValue).map(l => <p key={l.submissionId}><a href={l.url}>{dayLabel(l.date, language) || l.date} · {l.teacher}</a></p>)}</details></section>}
     </>}
     {mode === 'preparation' && <LessonPlanForm key={draftKey} language={language} plan={plan} setPlan={setPlan} identity={identity} submit={submit} busy={busy} error={error} canSave={!!selectedSchool && !!teacherValue} draftStatus={draftStatus} today={day()} savedLessons={summary?.lessons || []} onReadSaved={schoolLink ? readPlan : null} dayApi={selectedSchool && teacherValue ? dayApi : undefined} plannerItems={calendar?.published?.items} plannerGrades={myGrades}/>}
     {mode !== 'preparation' && error && <div className="alert error" role="alert">{error}</div>}
    </div>;
}
