// Students in User Management (owner decision, 30 November 2026), for the Library pilot's letter and group checks.
// Only a roll number, a first name and the class are kept: no surnames, phone numbers, addresses, dates of birth or
// photos. A child who leaves is archived, never deleted. One record per school in School Success settings.
// Pure functions: no database access here.
export const STUDENT_LIMIT=2000,IMPORT_LIMIT=500;
export const GRADES=['Nursery','LKG','UKG','Grade 1','Grade 2','Grade 3','Grade 4','Grade 5','Grade 6','Grade 7','Grade 8'];
export const SECTIONS=['A','B','C','D','E','F','G','H'];
export const studentsKey=school=>'students:'+JSON.stringify([school]);
const text=v=>typeof v==='string'?v.replace(/\s+/g,' ').trim():typeof v==='number'?String(v):'';

// "LKG A", "lkg-b", "Grade 1 C", "LKG" → {grade, section} or null.
export function parseClass(value){
 const v=text(value).replace(/[-_/]/g,' ').replace(/\s+/g,' ');
 const m=v.match(/^(nursery|lkg|ukg|(?:grade|class)\s*[1-8])(?:\s*([a-h]))?$/i);
 if(!m)return null;
 const g=m[1].toLowerCase().replace(/\s+/g,'');
 const grade=g==='nursery'?'Nursery':g==='lkg'?'LKG':g==='ukg'?'UKG':'Grade '+g.slice(-1);
 return {grade,section:m[2]?m[2].toUpperCase():''};
}
export const classLabel=c=>[c.grade,c.section].filter(Boolean).join(' ');
// A first name only: letters (any script), spaces, dots, apostrophes and hyphens; the first word is kept.
// Returns {name, trimmed} or {error}.
export function checkName(value){
 const v=text(value);
 if(!v)return {error:'First name is missing'};
 if(/[0-9@+]/.test(v))return {error:'Names cannot contain numbers, phone numbers or email addresses'};
 if(!/^[\p{L}\p{M}][\p{L}\p{M} .'-]*$/u.test(v))return {error:'Use letters only for the first name'};
 const first=v.split(' ')[0].replace(/[.'-]+$/,'');
 if(first.length>40)return {error:'First name is too long'};
 return {name:first,trimmed:first!==v};
}
export function checkRoll(value){
 const v=text(value);
 if(!/^[A-Za-z0-9-]{1,10}$/.test(v))return {error:'Roll number: up to 10 letters or digits'};
 return {roll:v};
}
export function readStudents(value){
 const list=Array.isArray(value?.students)?value.students:[];
 return {students:list.filter(s=>s&&typeof s.id==='string'&&typeof s.name==='string').map(s=>({id:s.id,roll:text(s.roll),name:text(s.name),grade:text(s.grade),section:text(s.section),archived:s.archived===true,addedAt:text(s.addedAt),...(s.archivedAt?{archivedAt:text(s.archivedAt)}:{}),...(s.changedAt?{changedAt:text(s.changedAt),changedBy:text(s.changedBy)}:{})}))};
}
const sameClass=(a,b)=>a.grade===b.grade&&a.section===b.section;

// Spreadsheet text (CSV or tab separated, first row the headings) → rows. Headings: roll_no / roll, first_name / name, class.
export function parseRosterText(raw){
 const lines=String(raw||'').replace(/^﻿/,'').split(/\r?\n/).filter(l=>l.trim());
 if(!lines.length)return {rows:[],error:'The file is empty'};
 const sep=lines[0].includes('\t')?'\t':',';
 const split=l=>{const out=[];let cur='',q=false;for(const ch of l){if(ch==='"')q=!q;else if(ch===sep&&!q){out.push(cur);cur='';}else cur+=ch;}out.push(cur);return out.map(c=>c.trim());};
 const head=split(lines[0]).map(h=>h.toLowerCase().replace(/[^a-z]/g,''));
 const col=names=>head.findIndex(h=>names.includes(h));
 const ri=col(['rollno','roll','rollnumber']),ni=col(['firstname','name','studentname','childname']),ci=col(['class','classsection','grade']);
 if(ri<0||ni<0||ci<0)return {rows:[],error:'Use the headings roll_no, first_name and class'};
 // Optional parent columns (People, 14 December 2026): parent_name, relation, mobile. Used only where Parent connect is on.
 const pi=col(['parentname','parent','fathername','mothername','guardianname']),mi=col(['mobile','parentmobile','mobileno','mobilenumber','parentphone']),li=col(['relation','relationship']);
 const known=new Set([ri,ni,ci,pi,mi,li].filter(i=>i>=0)),extra=head.some((h,i)=>!known.has(i)&&h);
 const parents=pi>=0||mi>=0;
 return {rows:lines.slice(1).map((l,i)=>{const c=split(l);return {line:i+2,roll:c[ri]||'',name:c[ni]||'',cls:c[ci]||'',...(parents?{parentName:pi>=0?c[pi]||'':'',mobile:mi>=0?c[mi]||'':'',relation:li>=0?c[li]||'':''}:{})};}),extraColumns:extra,parentColumns:parents};
}
// What an upload would do, row by row: new, update (same class and roll, new name), same, or an error. Nothing is saved.
export function previewImport(record,rows){
 const {students}=readStudents(record),seen=new Set();
 if(rows.length>IMPORT_LIMIT)return {rows:[],error:'Upload at most '+IMPORT_LIMIT+' children at a time'};
 return {rows:rows.map(r=>{
  const roll=checkRoll(r.roll),name=checkName(r.name),c=parseClass(r.cls);
  const base={line:r.line,roll:text(r.roll),name:name.name||text(r.name),cls:c?classLabel(c):text(r.cls)};
  if(roll.error)return {...base,status:'error',note:roll.error};
  if(name.error)return {...base,status:'error',note:name.error};
  if(!c)return {...base,status:'error',note:'Class must look like "LKG A", "UKG" or "Grade 1 B"'};
  const id=c.grade+'|'+c.section+'|'+roll.roll.toLowerCase();
  if(seen.has(id))return {...base,status:'error',note:'This roll number appears twice in the file'};seen.add(id);
  const old=students.find(s=>!s.archived&&sameClass(s,c)&&s.roll.toLowerCase()===roll.roll.toLowerCase());
  const note=name.trimmed?'First name only: the rest was left out':'';
  if(!old)return {...base,status:'new',note};
  if(old.name===name.name)return {...base,status:'same',note:'Already on the list'};
  return {...base,status:'update',note:'Name changes from '+old.name+(note?'. '+note:'')};
 })};
}
// Applies one change to a school's students. actor: {email}. Returns {record, audit, summary} or throws a message.
export function applyStudentChange(prev,input,{now,newId,by=''}){
 // by: who made the change, shown as "Last changed" on People (a name and role, never written to the audit log).
 const stamp=s=>{if(by){s.changedAt=now;s.changedBy=by;}};
 const {students}=readStudents(prev),list=students.map(s=>({...s}));
 const action=input?.action;
 if(action==='import'||action==='add'){
  const rows=action==='add'?[{line:1,roll:input.roll,name:input.name,cls:input.cls}]:Array.isArray(input.rows)?input.rows.slice(0,IMPORT_LIMIT+1):[];
  const {rows:checked,error}=previewImport({students:list},rows);
  if(error)throw Error(error);
  const bad=checked.find(r=>r.status==='error');
  if(bad)throw Error((action==='add'?'':'Row '+bad.line+': ')+bad.note);
  let added=0,updated=0;
  for(const r of checked){const c=parseClass(r.cls);
   if(r.status==='new'){if(list.length>=STUDENT_LIMIT)throw Error('A school can have at most '+STUDENT_LIMIT+' children');const s={id:newId(),roll:r.roll,name:r.name,grade:c.grade,section:c.section,archived:false,addedAt:now};stamp(s);list.push(s);added++;}
   if(r.status==='update'){const s=list.find(x=>!x.archived&&sameClass(x,c)&&x.roll.toLowerCase()===r.roll.toLowerCase());s.name=r.name;stamp(s);updated++;}}
  if(action==='add'&&!added)throw Error(checked[0].status==='same'?'This child is already on the list':'A child with this roll number is already in the class');
  return {record:{students:list},audit:added||updated?'students-'+action:'',summary:{added,updated}};
 }
 if(action==='archive'||action==='restore'){
  const ids=Array.isArray(input.ids)?input.ids.filter(i=>typeof i==='string'):[];
  if(!ids.length)throw Error('Select at least one child');
  if(ids.length>IMPORT_LIMIT)throw Error('Select at most '+IMPORT_LIMIT+' children at a time');
  let n=0;
  for(const s of list)if(ids.includes(s.id)){
   if(action==='archive'&&!s.archived){s.archived=true;s.archivedAt=now;stamp(s);n++;}
   if(action==='restore'&&s.archived){
    if(list.some(x=>x!==s&&!x.archived&&sameClass(x,s)&&x.roll.toLowerCase()===s.roll.toLowerCase()))throw Error('Roll '+s.roll+' in '+classLabel(s)+' is now used by another child. Change one roll number first.');
    s.archived=false;delete s.archivedAt;stamp(s);n++;}
  }
  return {record:{students:list},audit:n?'students-'+action:'',summary:{changed:n}};
 }
 if(action==='edit'){
  const s=list.find(x=>x.id===input.id);if(!s)throw Error('This child is no longer on the list');
  const roll=checkRoll(input.roll),name=checkName(input.name),c=parseClass(input.cls);
  if(roll.error)throw Error(roll.error);if(name.error)throw Error(name.error);if(!c)throw Error('Class must look like "LKG A", "UKG" or "Grade 1 B"');
  if(!s.archived&&list.some(x=>x!==s&&!x.archived&&sameClass(x,c)&&x.roll.toLowerCase()===roll.roll.toLowerCase()))throw Error('Roll '+roll.roll+' is already used in '+classLabel(c));
  const changed=s.roll!==roll.roll||s.name!==name.name||!sameClass(s,c);
  Object.assign(s,{roll:roll.roll,name:name.name,grade:c.grade,section:c.section});if(changed)stamp(s);
  return {record:{students:list},audit:changed?'students-edit':'',summary:{changed:changed?1:0},student:{...s}};
 }
 throw Error('Choose import, add, edit, archive or restore');
}
// Classes with their active and archived counts, in grade order.
export function classSummary(record){
 const {students}=readStudents(record),map=new Map();
 for(const s of students){const k=classLabel(s),v=map.get(k)||{cls:k,grade:s.grade,section:s.section,active:0,archived:0};s.archived?v.archived++:v.active++;map.set(k,v);}
 return [...map.values()].sort((a,b)=>GRADES.indexOf(a.grade)-GRADES.indexOf(b.grade)||a.section.localeCompare(b.section));
}
export const ROSTER_TEMPLATE='roll_no,first_name,class\n1,Aarav,LKG A\n2,Diya,LKG A\n';
