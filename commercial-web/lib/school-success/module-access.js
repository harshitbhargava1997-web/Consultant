import {z} from 'zod';

export const moduleGrantSchema=z.object({
 userId:z.string().uuid(),
 enabled:z.boolean(),
 schools:z.array(z.string().trim().min(1).max(1000)).max(500),
 // consultant: full staff access to the assigned schools (unchanged behaviour for existing grants).
 // leader: school principal, coordinator or school management; their own school's reports, lesson reviews, visits and teacher PINs only.
 // counsellor: admissions counsellor or front office (owner decision, 8 December 2026); School Growth 360° of their
 // school only. Every other School Success route refuses them (server.js actor()).
 role:z.enum(['consultant','leader','counsellor']).default('consultant'),
 // For school leaders and counsellors: shown to Super Admin in School Success → Schools & teachers.
 title:z.enum(['Principal','Coordinator','School management','Admissions counsellor']).optional(),
 // Consultant user management (owner decision, 30 November 2026): consultants may add new schools and import usage
 // data for schools not yet in the directory; those schools join their own list ("added"), next to the schools
 // Super Admin allocated ("schools"). On by default; Super Admin can switch it off per consultant.
 canAddSchools:z.boolean().default(true),
 added:z.array(z.object({school:z.string().trim().min(1).max(1000),via:z.enum(['added','import']),at:z.string().max(40).default('')})).max(500).default([])
}).transform(value=>{
 const schools=[...new Set(value.schools)],seen=new Set(schools);
 const added=value.role==='consultant'?value.added.filter(a=>{if(seen.has(a.school))return false;seen.add(a.school);return true;}):[];
 return {...value,schools,added,canAddSchools:value.role==='consultant'&&value.canAddSchools};
}).refine(value=>!value.enabled||value.schools.length>0||value.added.length>0||value.canAddSchools,'Choose at least one School Success school')
 .refine(value=>(value.role==='counsellor')===(value.title==='Admissions counsellor'),'An admissions counsellor has the counsellor role, and only they do');
// Every school a grant opens: allocated by Super Admin, then added or imported by the consultant.
export const grantSchools=grant=>[...new Set([...(grant?.schools||[]),...(grant?.added||[]).map(a=>a.school)])];

export function readModuleGrant(value,userId){
 try{
  const grant=moduleGrantSchema.parse(typeof value==='string'?JSON.parse(value):value);
  return grant.userId===userId&&grant.enabled?grant:null;
 }catch{return null;}
}

export function activeTeacherNames(roster,members,school,archives=[]){
 const archived=(teacher='')=>archives.some(r=>r.archived&&r.school===school&&(r.kind==='school'||r.kind==='teacher'&&r.teacher===teacher));
 if(archived())return [];
 return [...new Set([...roster,...members.filter(r=>r.role==='teacher')].filter(r=>r.school===school&&typeof r.name==='string'&&r.name.trim()&&!archived(r.name)).map(r=>r.name))].sort();
}
// Manually added teachers are stored by email (owner report, 4 December 2026): adding a second teacher with an email
// that already belongs to another teacher used to replace that teacher silently, so they vanished from the school link.
// Allowed: a new email; the same teacher saved again; or Super Admin editing this teacher (originalEmail = email).
export function assertMemberEmailFree(existing,{name,school,originalEmail},a){
 if(!existing)return;
 const same=String(existing.name||'').trim()===String(name||'').trim()&&String(existing.school||'').trim()===String(school||'').trim();
 if(same)return;
 const editing=Boolean(a?.isSuperAdmin)&&String(originalEmail||'').toLowerCase().trim()===String(existing.email||'').toLowerCase().trim();
 if(editing)return;
 throw Error('409:This email already belongs to '+String(existing.name||'another teacher').trim()+(existing.school?' ('+String(existing.school).trim()+')':'')+'. Use a different email for this teacher, so both stay on the school link.');
}
