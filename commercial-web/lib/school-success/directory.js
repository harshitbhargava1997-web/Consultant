export const archiveKey = (kind, school, teacher = '') => 'directoryArchive:' + JSON.stringify([kind, school, kind === 'teacher' ? teacher : '']);
export function isArchived(archives, school, teacher = '') { return archives.some(a => a.archived && a.school === school && (a.kind === 'school' || a.kind === 'teacher' && a.teacher === teacher)); }
export async function loadArchives(db) { const result = await db.prepare("SELECT value FROM portal_config WHERE key LIKE 'directoryArchive:%'").all(); return result.results.map((r) => JSON.parse(r.value)); }
export function reportDirectorySource(data, archives, includeArchived = false) { const entries = [...data.entries || [], ...data.archivedEntries || []], roster = [...data.roster || [], ...data.archivedRoster || []]; return { entries: includeArchived ? entries : entries.filter(r => !isArchived(archives, r.school || r.name, r.teacher || '')), roster: includeArchived ? roster : roster.filter(r => !isArchived(archives, r.school, r.name)) }; }


// Removed schools (owner decision, 30 November 2026). Super Admin can remove an archived school: it stays archived
// (so its teacher links, PINs and default reports stay closed) and is also left out of every list, report (even with
// archived data included), My day and the CRM. Nothing is erased; Super Admin can bring it back to Archived.
export function isRemoved(archives, school) { return archives.some(a => a.kind === 'school' && a.school === school && a.archived && a.removed); }
export function removedSchools(archives) { return new Set(archives.filter(a => a.kind === 'school' && a.archived && a.removed).map(a => a.school)); }
export const BULK_LIMIT = 200;
const OPS = { archive: 'archive-directory', restore: 'restore-directory', remove: 'remove-directory-school', bringBack: 'bring-back-directory-school' };
// The archive records to write for one bulk action. items: [{school, teacher?}]. Unchanged items are skipped; anything
// not allowed throws a message for the user. actor: {email, name, isSuperAdmin}.
export function directoryChanges({ op, target, items, archives, actor, now }) {
    if (!OPS[op]) throw Error('Choose archive, restore, remove or bring back');
    if (!['school', 'teacher'].includes(target)) throw Error('Choose schools or teachers');
    if ((op === 'remove' || op === 'bringBack') && target !== 'school') throw Error('Only schools can be removed');
    if ((op === 'remove' || op === 'bringBack') && !actor.isSuperAdmin) throw Error('403:Only Super Admin can remove schools or bring them back');
    if (!Array.isArray(items) || !items.length) throw Error('Select at least one ' + target);
    if (items.length > BULK_LIMIT) throw Error('Select at most ' + BULK_LIMIT + ' at a time');
    const seen = new Set(), out = [];
    for (const item of items) {
        const school = typeof item?.school === 'string' ? item.school.trim() : '', teacher = target === 'teacher' && typeof item?.teacher === 'string' ? item.teacher.trim() : '';
        if (!school || school.length > 1000 || target === 'teacher' && (!teacher || teacher.length > 1000)) throw Error('Choose a school or teacher to ' + (op === 'bringBack' ? 'bring back' : op));
        const id = JSON.stringify([school, teacher]);
        if (seen.has(id)) continue; seen.add(id);
        const removed = isRemoved(archives, school), schoolArchived = isArchived(archives, school), archived = target === 'school' ? schoolArchived : isArchived(archives, school, teacher) && archives.some(a => a.kind === 'teacher' && a.school === school && a.teacher === teacher && a.archived);
        const base = { kind: target, school, teacher, updatedAt: now, updatedBy: actor.email };
        let value = null;
        if (op === 'archive') { if (removed) throw Error(school + ' has been removed. Bring it back first.'); if (!archived) value = { ...base, archived: true }; }
        if (op === 'restore') {
            if (removed) throw Error(school + ' has been removed. Super Admin can bring it back to Archived first.');
            if (target === 'teacher' && schoolArchived) throw Error('Restore ' + school + ' first, then its teachers');
            if (archived) value = { ...base, archived: false };
        }
        if (op === 'remove') { if (!schoolArchived) throw Error('Archive ' + school + ' before removing it'); if (!removed) value = { ...base, archived: true, removed: true, removedAt: now, removedBy: actor.email, removedByName: actor.name || '' }; }
        if (op === 'bringBack') { if (removed) value = { ...base, archived: true, removed: false }; }
        if (value) out.push({ key: archiveKey(target, school, teacher), value, audit: OPS[op] });
    }
    return out;
}
