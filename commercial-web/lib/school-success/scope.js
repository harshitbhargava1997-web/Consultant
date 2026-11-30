// The Consultant filter (Super Admin, 30 November 2026): every page except My day gets the portal data narrowed to
// the chosen consultant's schools (or the unassigned schools), in this one place. schools: Set of school names, or
// null for no narrowing.
export function scopeData(data,schools){
 if(!data||!schools)return data;
 const keep=r=>schools.has(r.school||r.name),dir=data.directory;
 return {...data,
  entries:(data.entries||[]).filter(keep),
  archivedEntries:data.archivedEntries&&data.archivedEntries.filter(keep),
  members:(data.members||[]).filter(r=>schools.has(r.school)),
  roster:(data.roster||[]).filter(r=>schools.has(r.school)),
  archivedRoster:data.archivedRoster&&data.archivedRoster.filter(r=>schools.has(r.school)),
  directory:dir&&{...dir,schools:dir.schools.filter(s=>schools.has(s)),teachers:dir.teachers.filter(r=>schools.has(r.school)),members:dir.members.filter(r=>schools.has(r.school)),archives:dir.archives.filter(r=>schools.has(r.school))}
 };
}
