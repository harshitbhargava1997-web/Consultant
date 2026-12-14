'use client';
import {successFetch} from '@/lib/school-success/client';
import { isNoEmail } from '@/lib/school-success/people';
import { useState } from 'react';
import { isArchived } from '@/lib/school-success/directory';
export default function SchoolDirectory({ data, school, query, onChanged, onCRM, onEdit }) {
    const [view, setView] = useState('Active'), [busy, setBusy] = useState(''), [error, setError] = useState(''), [notice, setNotice] = useState(''), [links, setLinks] = useState({});
    // Archived: tick several schools or teachers to restore; Super Admin can remove archived schools (30 November 2026).
    const [picked, setPicked] = useState(() => new Set()), [confirm, setConfirm] = useState(null);
    const directory = data.directory || { schools: [], teachers: [], members: [], archives: [] }, archives = directory.archives;
    const matches = (value) => value.toLowerCase().includes(query.toLowerCase());
    async function post(body) { const r = await successFetch('/api/school-success/portal', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); const d = await r.json(); if (!r.ok)
        throw Error(d.error || 'Could not update directory'); return d; }
    async function change(target, s, teacher, archived) { setBusy(JSON.stringify([target, s, teacher])); setError(''); setNotice(''); try {
        await post({ action: 'directoryArchive', target, school: s, teacher, archived });
        await onChanged(target, s);
        setLinks({});
        setNotice((teacher || s) + (archived ? ' archived. Historical usage and evidence remain saved.' : ' restored to the active directory.'));
    }
    catch (e) {
        setError(e.message);
    }
    finally {
        setBusy('');
    } }
    async function bulk(op, target, items, done) { setBusy('bulk'); setError(''); setNotice(''); try {
        const r = await post({ action: 'directoryBulk', op, target, items });
        await onChanged(target, items.some(i => i.school === school) ? school : '');
        setPicked(new Set()); setLinks({});
        setNotice((items.length === 1 ? (items[0].teacher || items[0].school) : items.length + ' ' + (target === 'school' ? 'schools' : 'teachers')) + ' ' + done + '.' + (r.changed < items.length ? ' ' + (items.length - r.changed) + ' had already changed.' : ''));
        return true;
    }
    catch (e) {
        setError(e.message); return false;
    }
    finally {
        setBusy('');
    } }
    async function share(s) { setBusy(s); setError(''); try {
        const result = await post({ action: 'schoolLink', school: s });
        setLinks(prev => ({ ...prev, [s]: result.shortUrl || result.url }));
        setNotice('School link ready. Select and copy it below.');
    }
    catch (e) {
        setError(e.message);
    }
    finally {
        setBusy('');
    } }
    // A consultant's own schools are tagged (owner decision, 30 November 2026): added by them or from their import.
    const own = new Map((data.actor?.addedSchools || []).map(a => [a.school, a.via]));
    const ownTag = s => own.has(s) ? <span className={'ca-chip ' + (own.get(s) === 'import' ? 'im' : 'ad')}>{own.get(s) === 'import' ? 'From your import' : 'Added by you'}</span> : (data.actor && !data.actor.isSuperAdmin && !data.actor.leader ? <span className="ca-chip al">Allocated</span> : null);
    const isSuper = Boolean(data.actor?.isSuperAdmin), removedList = directory.removed || [];
    const schools = view === 'Removed' ? [] : directory.schools.filter((s) => (!school || s === school) && matches(s) && isArchived(archives, s) === (view === 'Archived'));
    const teachers = view === 'Removed' ? [] : directory.teachers.filter((t) => (!school || t.school === school) && matches(t.name + ' ' + t.school) && isArchived(archives, t.school, t.name) === (view === 'Archived'));
    const archivedOn = s => { const r = archives.find(a => a.kind === 'school' && a.school === s && a.archived); return r?.updatedAt ? new Date(r.updatedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : ''; };
    const tKey = t => JSON.stringify([t.school, t.name]);
    const pickable = teachers.filter(t => view === 'Archived' && !isArchived(archives, t.school));
    const chosenSchools = schools.filter(s => picked.has('s:' + s)), chosenTeachers = pickable.filter(t => picked.has('t:' + tKey(t)));
    const toggle = k => setPicked(p => { const n = new Set(p); n.has(k) ? n.delete(k) : n.add(k); return n; });
    function switchView(v) { setView(v); setPicked(new Set()); setConfirm(null); setError(''); setNotice(''); }
    return <><section className="card"><div className="tabs">{['Active', 'Archived', ...(isSuper ? ['Removed'] : [])].map(v => <button key={v} type="button" className={view === v ? 'selected' : ''} onClick={() => switchView(v)}>{v}{v === 'Removed' && removedList.length ? ' (' + removedList.length + ')' : ''}</button>)}</div>
 {view === 'Removed' ? <p>Removed schools are left out of every list, report, My day and the CRM. Their teacher links and PINs stay closed. All their records stay stored. Bring a school back to Archived if it was removed by mistake.</p> : <><p>Archive schools or teachers who are no longer active. Their records stay saved and are excluded from default usage and Teacher 360° reports.</p><p className="hint">{view === 'Archived' ? 'Tick schools or teachers to restore several at once.' + (isSuper ? ' Super Admin can also remove archived schools from School Success (their records stay stored).' : '') : 'Use Archived to restore them, or Include archived schools and teachers in reports to retrieve their history.'} Archiving also disables their teacher-form access.</p></>}
 {error && <p className="alert error" role="alert">{error}</p>}{notice && <p className="alert success" role="status">{notice}</p>}</section>
 {view === 'Archived' && schools.length > 0 && <div className="dir-bar" role="region" aria-label="Selected archived schools"><label className="dir-check"><input type="checkbox" aria-label="Select all archived schools" checked={chosenSchools.length === schools.length} ref={el => { if (el) el.indeterminate = chosenSchools.length > 0 && chosenSchools.length < schools.length; }} onChange={e => setPicked(p => { const n = new Set([...p].filter(k => !k.startsWith('s:'))); if (e.target.checked) schools.forEach(s => n.add('s:' + s)); return n; })}/></label><b>{chosenSchools.length ? chosenSchools.length + ' of ' + schools.length + ' archived schools selected' : schools.length + ' archived ' + (schools.length === 1 ? 'school' : 'schools')}</b>
  <button type="button" className="button" onClick={() => setPicked(p => { const n = new Set(p); schools.forEach(s => n.add('s:' + s)); return n; })}>Select all {schools.length}</button>
  {chosenSchools.length > 0 && <><button type="button" className="button" onClick={() => setPicked(p => new Set([...p].filter(k => !k.startsWith('s:'))))}>Clear</button><button type="button" className="button primary" disabled={!!busy} onClick={() => void bulk('restore', 'school', chosenSchools.map(s => ({ school: s })), 'restored to the active directory')}>Restore {chosenSchools.length} {chosenSchools.length === 1 ? 'school' : 'schools'}</button>{isSuper && <button type="button" className="button danger" disabled={!!busy} onClick={() => { setConfirm({ schools: chosenSchools, typed: '' }); }}>Remove {chosenSchools.length} {chosenSchools.length === 1 ? 'school' : 'schools'}…</button>}</>}
 </div>}
 {view !== 'Removed' && <div className="school-grid">{schools.map((s) => { const on = picked.has('s:' + s); return <section className={'card' + (view === 'Archived' ? ' dir-pick' + (on ? ' on' : '') : '')} key={s}>{view === 'Archived' && <label className="dir-check corner"><input type="checkbox" aria-label={'Select ' + s} checked={on} onChange={() => toggle('s:' + s)}/></label>}<h2>{s}</h2>{ownTag(s)}<p>{view === 'Archived' && archivedOn(s) ? 'Archived ' + archivedOn(s) + ' · ' : ''}{directory.teachers.filter((t) => t.school === s && (view === 'Archived' || !isArchived(archives, s, t.name))).length} {view === 'Archived' ? 'teachers' : 'active teachers'}</p><div className="actions">{view === 'Active' && <><button type="button" className="text-button" onClick={() => onCRM(s)}>Open CRM</button><button type="button" className="text-button" disabled={!!busy} onClick={() => void share(s)}>Get teacher link</button></>}<button type="button" className="button" disabled={!!busy} onClick={() => void change('school', s, '', view === 'Active')}>{view === 'Active' ? 'Archive school' : 'Restore school'}</button></div>{links[s] && <label className="field"><span>Shareable school link</span><input readOnly value={links[s]} onFocus={e => e.target.select()}/><a href={links[s]} target="_blank" rel="noopener noreferrer">Open teacher portal</a></label>}</section>; })}</div>}
 {view === 'Removed' && <section className="card"><div className="table-scroll"><table><thead><tr><th>School</th><th>Removed</th><th>Actions</th></tr></thead><tbody>{removedList.filter(r => matches(r.school)).map(r => <tr key={r.school}><td><b>{r.school}</b></td><td>{r.removedAt ? new Date(r.removedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : ''}{r.removedBy ? ' · ' + r.removedBy : ''}</td><td><button type="button" className="button" disabled={!!busy} onClick={() => void bulk('bringBack', 'school', [{ school: r.school }], 'brought back to Archived')}>Bring back to Archived</button></td></tr>)}</tbody></table></div>{!removedList.length && <p>No removed schools.</p>}</section>}
 {view !== 'Removed' && <section className="card"><div className="card-head"><h2>{view === 'Active' ? 'Teachers' : 'Archived teachers'}</h2><span className="pill blue">{teachers.length}</span></div><p className="hint">Teachers from your usage database and the School Success directory are listed together.</p>
 {view === 'Archived' && pickable.length > 0 && <div className="dir-bar"><label className="dir-check"><input type="checkbox" aria-label="Select all archived teachers" checked={chosenTeachers.length === pickable.length} ref={el => { if (el) el.indeterminate = chosenTeachers.length > 0 && chosenTeachers.length < pickable.length; }} onChange={e => setPicked(p => { const n = new Set([...p].filter(k => !k.startsWith('t:'))); if (e.target.checked) pickable.forEach(t => n.add('t:' + tKey(t))); return n; })}/></label><b>{chosenTeachers.length ? chosenTeachers.length + ' of ' + pickable.length + ' teachers selected' : 'Select teachers to restore'}</b>{chosenTeachers.length > 0 && <button type="button" className="button primary" disabled={!!busy} onClick={() => void bulk('restore', 'teacher', chosenTeachers.map(t => ({ school: t.school, teacher: t.name })), 'restored to the active directory')}>Restore {chosenTeachers.length} {chosenTeachers.length === 1 ? 'teacher' : 'teachers'}</button>}</div>}
 <div className="table-scroll"><table><thead><tr>{view === 'Archived' && <th aria-label="Select"/>}<th>Teacher</th><th>School</th><th>Teacher email</th><th>Actions</th></tr></thead><tbody>{teachers.map((t) => { const members = directory.members.filter((m) => m.school === t.school && m.name === t.name), schoolArchived = isArchived(archives, t.school); return <tr key={tKey(t)}>{view === 'Archived' && <td>{!schoolArchived && <input type="checkbox" className="dir-box" aria-label={'Select ' + t.name} checked={picked.has('t:' + tKey(t))} onChange={() => toggle('t:' + tKey(t))}/>}</td>}<td>{t.name}</td><td>{t.school}</td><td>{members.length ? members.map((m) => <div key={m.email}>{isNoEmail(m.email) ? 'No email' : m.email}{view === 'Active' && onEdit && <button type="button" className="text-button" onClick={() => onEdit(m)}>Edit teacher</button>}</div>) : 'School link'}</td><td>{schoolArchived ? <span className="hint">Restore the school first</span> : <button type="button" className="button" disabled={!!busy} onClick={() => void change('teacher', t.school, t.name, view === 'Active')}>{view === 'Active' ? 'Archive teacher' : 'Restore teacher'}</button>}</td></tr>; })}</tbody></table></div>{!teachers.length && <p>No {view.toLowerCase()} teachers match this view.</p>}</section>}
 {confirm && <div className="modal-backdrop" onClick={e => { if (e.target === e.currentTarget && !busy) setConfirm(null); }}><section role="dialog" aria-modal="true" aria-labelledby="remove-title" className="modal dir-confirm">
  <div className="card-head"><h2 id="remove-title">Remove {confirm.schools.length} {confirm.schools.length === 1 ? 'school' : 'schools'} from School Success?</h2></div>
  <ul>{confirm.schools.map(s => <li key={s}>{s}</li>)}</ul>
  <div className="dir-stop"><b>What stops</b><br/>They disappear from every list, report, My day and the CRM. Their teacher links and PINs stay closed, and they are no longer offered when allocating schools to consultants.</div>
  <div className="dir-keep"><b>What is kept</b><br/>All lesson plans, evidence, usage, calls and tickets stay safely stored. Super Admin can bring a school back from "Removed".</div>
  <label className="field"><span>Type {confirm.schools.length} to confirm</span><input inputMode="numeric" value={confirm.typed} onChange={e => setConfirm(c => ({ ...c, typed: e.target.value }))}/></label>
  <div className="modal-actions"><button type="button" className="button" disabled={!!busy} onClick={() => setConfirm(null)}>Cancel</button><button type="button" className="button danger" disabled={!!busy || confirm.typed.trim() !== String(confirm.schools.length)} onClick={async () => { if (await bulk('remove', 'school', confirm.schools.map(s => ({ school: s })), 'removed from School Success. Their records stay stored')) setConfirm(null); }}>{busy ? 'Removing…' : 'Remove ' + confirm.schools.length + ' ' + (confirm.schools.length === 1 ? 'school' : 'schools')}</button></div>
 </section></div>}</>;
}
