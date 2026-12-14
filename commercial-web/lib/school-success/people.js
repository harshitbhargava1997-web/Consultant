// People (owner decisions, 14 December 2026; step 6a of the leader-app design): school leaders (principal,
// coordinator, school management) and Super Admin add, edit and archive the school's students and their parents'
// names and mobiles, one at a time or from an Excel register. Pure functions: requests and the rows shown on screen.
// Storage: students.js (success_config, one record per school) and parent-connect-store.js (parent_contacts).
//
// Rules:
//  * Children who leave are archived, never deleted. A parent's changed details archive the old entry.
//  * Parents' numbers are kept only when Parent connect is on for the school (the switch records the consent).
//  * "Last changed" shows a name and role on screen; the audit log holds only the action and the settings key.
import {z} from 'zod';
import {parseClass,classLabel,IMPORT_LIMIT} from './students.js';
import {RELATIONS,parentName,normaliseMobile} from './parent-connect.js';
import {leaderActions} from './leaders.js';

const id=z.string().uuid();
const studentId=z.string().trim().min(1).max(64);
const short=z.string().max(80);
const row=z.object({line:z.number().int().min(1).max(100000),roll:short,name:short,cls:short,
 parentName:short.optional(),mobile:z.string().max(30).optional(),relation:z.string().max(30).optional()}).strict();
const relation=z.enum(RELATIONS.map(r=>r[0]));
export const peopleRequest=z.discriminatedUnion('action',[
 z.object({action:z.literal('list')}).strict(),
 z.object({action:z.literal('student-add'),roll:short,name:short,cls:short}).strict(),
 z.object({action:z.literal('student-edit'),id:studentId,roll:short,name:short,cls:short}).strict(),
 z.object({action:z.literal('student-archive'),ids:z.array(studentId).min(1).max(IMPORT_LIMIT)}).strict(),
 z.object({action:z.literal('student-restore'),ids:z.array(studentId).min(1).max(IMPORT_LIMIT)}).strict(),
 z.object({action:z.literal('import'),rows:z.array(row).min(1).max(IMPORT_LIMIT)}).strict(),
 z.object({action:z.literal('parent-save'),id:id.optional(),studentId,parentName,relation,mobile:z.string().max(20),primary:z.boolean().default(false)}).strict(),
 z.object({action:z.literal('parent-archive'),id}).strict(),
 // Teachers (step 6b): list, add, mobile, archive and restore, PIN reset. Renaming stays with the School Success team.
 z.object({action:z.literal('teachers')}).strict(),
 z.object({action:z.literal('teacher-add'),name:z.string().max(120),email:z.string().trim().max(200).optional(),mobile:z.string().max(20).optional()}).strict(),
 z.object({action:z.literal('teacher-mobile'),teacher:z.string().trim().min(1).max(120),mobile:z.string().max(20)}).strict(),
 z.object({action:z.literal('teacher-archive'),teachers:z.array(z.string().trim().min(1).max(120)).min(1).max(200)}).strict(),
 z.object({action:z.literal('teacher-restore'),teachers:z.array(z.string().trim().min(1).max(120)).min(1).max(200)}).strict(),
 z.object({action:z.literal('teacher-pin-reset'),teacher:z.string().trim().min(1).max(120)}).strict(),
 // Principals and coordinators (step 6c): leaders.js.
 ...leaderActions
]);
export const STUDENT_ACTIONS={'student-add':'add','student-edit':'edit','student-archive':'archive','student-restore':'restore',import:'import'};

// 9876543210 → 98••••••10 (the table); the full number shows only in the edit sheet.
export const maskMobile=m=>/^[0-9]{10}$/.test(String(m||''))?String(m).slice(0,2)+'••••••'+String(m).slice(-2):'';

// "Mother", "mom", "Father", "papa", "Guardian" … → a relation key; anything else → other.
export function readRelation(value){
 const v=String(value||'').trim().toLowerCase();
 if(!v)return 'other';
 if(/^(mother|mom|mummy|mum|maa?|mata)$/.test(v)||v==='माँ')return 'mother';
 if(/^(father|dad|papa|pita)$/.test(v)||v==='पिता')return 'father';
 if(/^(guardian)$/.test(v)||v==='अभिभावक')return 'guardian';
 return 'other';
}

// Who made a change, for "Last changed": "Asha Verma · Principal", or "School Success team" for Super Admin.
export function changedByLabel(a){
 if(a?.role==='school-teacher')return String(a.name||'Teacher').slice(0,80)+' · Teacher';
 if(a?.leader)return String(a.name||'School leader').slice(0,80)+' · '+(a.title||'School leader');
 if(a?.isSuperAdmin)return 'School Success team';
 return String(a?.name||'Consultant').slice(0,80)+' · Consultant';
}

// The parents an uploaded register adds. students: the saved list after the upload; contacts: the school's active
// parents. A row's parent is added when it has a valid mobile and that child does not already have that number.
// Returns {add:[{studentId,classLabel,studentLabel,parentName,relation,mobile,primary}], skipped:[{line,note}]}.
export function parentsFromRows(rows,students,contacts){
 const add=[],skipped=[],have=new Map();
 for(const c of contacts||[]){const k=c.student_id||'';if(!have.has(k))have.set(k,{numbers:new Set(),primary:false});const h=have.get(k);h.numbers.add(c.mobile);if(c.is_primary)h.primary=true;}
 for(const r of rows||[]){
  const raw=String(r.mobile||'').trim();
  if(!raw)continue;
  const mobile=normaliseMobile(raw);
  if(!mobile){skipped.push({line:r.line,note:'Mobile is not a 10-digit number'});continue;}
  const c=parseClass(r.cls),s=c&&students.find(x=>!x.archived&&x.grade===c.grade&&x.section===c.section&&x.roll.toLowerCase()===String(r.roll||'').trim().toLowerCase());
  if(!s){skipped.push({line:r.line,note:'Child not saved'});continue;}
  const name=parentName.safeParse(r.parentName||'');
  if(!name.success){skipped.push({line:r.line,note:'Write the parent’s name (letters only)'});continue;}
  if(!have.has(s.id))have.set(s.id,{numbers:new Set(),primary:false});
  const h=have.get(s.id);
  if(h.numbers.has(mobile))continue;
  h.numbers.add(mobile);
  add.push({studentId:s.id,classLabel:classLabel(s),studentLabel:s.name,parentName:name.data,relation:readRelation(r.relation),mobile,primary:!h.primary});
  h.primary=true;
 }
 return {add,skipped};
}

// The People table: one row per child of a class with their parents (masked numbers).
export function peopleRows(students,contacts,label){
 const by=new Map();
 for(const c of contacts||[]){if(!c.student_id)continue;if(!by.has(c.student_id))by.set(c.student_id,[]);by.get(c.student_id).push(c);}
 return students.filter(s=>classLabel(s)===label).sort((a,b)=>a.roll.localeCompare(b.roll,'en',{numeric:true})||a.name.localeCompare(b.name))
  .map(s=>({...s,parents:(by.get(s.id)||[]).sort((a,b)=>Number(b.is_primary)-Number(a.is_primary)).map(c=>({id:c.id,name:c.parent_name,relation:c.relation,mobile:c.mobile,masked:maskMobile(c.mobile),primary:c.is_primary}))}));
}

// ---- Teachers (step 6b, owner decisions 14 December 2026) ----
// Leaders add teachers, archive the ones who leave (restore if they come back) and reset PINs. A teacher's optional
// 10-digit mobile is seen by leaders and the School Success team only, masked in lists. Fixing a name's spelling
// stays with the team, because lesson plans, evidence and reviews are filed under the teacher's name.
export const teacherContactsKey=school=>'teacherContacts:'+JSON.stringify([school]);
// Teachers added without an email get an internal address that can never receive mail (.invalid is reserved).
export const NO_EMAIL_DOMAIN='@school-portal.invalid';
export const isNoEmail=email=>String(email||'').toLowerCase().endsWith(NO_EMAIL_DOMAIN);
export const noEmailAddress=id=>'teacher-'+String(id).toLowerCase().replace(/[^a-z0-9-]/g,'').slice(0,40)+NO_EMAIL_DOMAIN;

// A teacher's full name as it will show everywhere: letters (any script), spaces, dots, apostrophes and hyphens.
export function checkTeacherName(value){
 const v=String(value||'').replace(/\s+/g,' ').trim();
 if(v.length<2)return {error:'Write the teacher’s full name'};
 if(v.length>80)return {error:'The name is too long'};
 if(/[0-9@+]/.test(v))return {error:'Names cannot contain numbers, phone numbers or email addresses'};
 if(!/^[\p{L}\p{M}][\p{L}\p{M} .'-]*$/u.test(v))return {error:'Use letters only for the name'};
 return {name:v};
}
// The new teacher's name must not match one already in the school (active or archived), ignoring case and spaces:
// two teachers with one name would share a PIN and a history.
export function assertNewTeacher(name,existing){
 const k=n=>String(n||'').replace(/\s+/g,' ').trim().toLowerCase(),hit=existing.find(t=>k(t.name)===k(name));
 if(hit)throw Error('409:'+hit.name+(hit.archived?' is already in this school (archived). Restore them instead of adding again.':' is already a teacher in this school.'));
}
// One saved record per school: {teachers:{[name]:{mobile,changedAt,changedBy}}}. mobile '' removes it.
export function applyTeacherMobile(prev,{teacher,mobile,by,now}){
 const teachers={...(prev?.teachers&&typeof prev.teachers==='object'?prev.teachers:{})};
 if(mobile)teachers[teacher]={mobile,changedAt:now,changedBy:by};else delete teachers[teacher];
 return {teachers};
}
// The Teachers tab rows: every teacher of the school (usage reports and added ones), archived ones marked.
export function teacherRows({names,members,archives,school,contacts,pins}){
 const added=new Map((members||[]).filter(m=>m.school===school&&m.role==='teacher').map(m=>[m.name,m]));
 const archived=new Set((archives||[]).filter(a=>a.kind==='teacher'&&a.school===school&&a.archived).map(a=>a.teacher));
 const all=[...new Set([...(names||[]),...added.keys(),...archived])].filter(Boolean).sort((a,b)=>a.localeCompare(b));
 return all.map(name=>{const c=contacts?.teachers?.[name],m=added.get(name);
  return {name,archived:archived.has(name),added:Boolean(m),email:m&&!isNoEmail(m.email)?m.email:'',mobile:c?.mobile||'',masked:maskMobile(c?.mobile),changedAt:c?.changedAt||'',changedBy:c?.changedBy||'',pin:pins?.[name]||'default'};});
}
