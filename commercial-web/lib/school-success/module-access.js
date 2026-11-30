import {z} from 'zod';

export const moduleGrantSchema=z.object({
 userId:z.string().uuid(),
 enabled:z.boolean(),
 schools:z.array(z.string().trim().min(1).max(1000)).max(500),
 // consultant: full staff access to the assigned schools (unchanged behaviour for existing grants).
 // leader: school principal, coordinator or school management; their own school's reports, lesson reviews, visits and teacher PINs only.
 role:z.enum(['consultant','leader']).default('consultant'),
 // For school leaders: shown to Super Admin in School Success → Schools & teachers.
 title:z.enum(['Principal','Coordinator','School management']).optional(),
 // Consultant user management (owner decision, 30 November 2026): consultants may add new schools and import usage
 // data for schools not yet in the directory; those schools join their own list ("added"), next to the schools
 // Super Admin allocated ("schools"). On by default; Super Admin can switch it off per consultant.
 canAddSchools:z.boolean().default(true),
 added:z.array(z.object({school:z.string().trim().min(1).max(1000),via:z.enum(['added','import']),at:z.string().max(40).default('')})).max(500).default([])
}).transform(value=>{
 const schools=[...new Set(value.schools)],seen=new Set(schools);
 const added=value.role==='consultant'?value.added.filter(a=>{if(seen.has(a.school))return false;seen.add(a.school);return true;}):[];
 return {...value,schools,added,canAddSchools:value.role==='consultant'&&value.canAddSchools};
}).refine(value=>!value.enabled||value.schools.length>0||value.added.length>0||value.canAddSchools,'Choose at least one School Success school');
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
