// Parent connect (owner decisions, 13 December 2026; docs/school-success-parent-connect.md). Pure functions: requests,
// checks and the lists shown on screen. No database access here (parent-connect-store.js), no logging of names or numbers.
//
// Rules:
//  * A teacher works with the classes on their own lesson plans (last 120 days). A class with no section on a plan
//    (for example "Nursery") covers every section of that grade.
//  * Children come from the school's student list (id, roll number, first name, class). When a class has no list yet
//    the teacher types the child's first name.
//  * Parents' names and 10-digit mobile numbers are optional. They are shown to the class's teachers and to school
//    leaders only. A wrong or old number is archived, never deleted.
//  * Call and WhatsApp open the teacher's own phone. The portal then asks how it went; the log is the record.
//  * Notes are at most 300 characters and may not contain a phone number (the database refuses them too).
import {z} from 'zod';
import {parseClass,classLabel} from './students.js';

export const RELATIONS=[['mother','Mother','माँ'],['father','Father','पिता'],['guardian','Guardian','अभिभावक'],['other','Other','अन्य']];
export const KINDS=[['call','Call','कॉल'],['whatsapp','WhatsApp','व्हाट्सऐप'],['meeting','Meeting','मुलाक़ात']];
export const OUTCOMES={call:[['spoke','Spoke','बात हुई'],['no_answer','No answer','जवाब नहीं']],whatsapp:[['message_sent','Message sent','संदेश भेजा']],meeting:[['met','Met','मिले']],ptm:[['attended','Came to PTM','PTM में आए']]};
export const TOPICS=[['praise','Praise','प्रशंसा'],['progress','Progress','प्रगति'],['homework','Homework','गृहकार्य'],['attendance','Attendance','उपस्थिति'],['behaviour','Behaviour','व्यवहार'],['wellbeing','Wellbeing','स्वास्थ्य/भलाई'],['fees','Fees','फ़ीस'],['concern','Concern','चिंता'],['other','Other','अन्य']];
export const NOTE_MAX=300,CLASS_DAYS=120,LOG_DAYS=100;
const PHONE_IN_TEXT=/[0-9][0-9 -]{8,}[0-9]/;

// "+91 98765-43210", "098765 43210", "9876543210" → "9876543210"; anything else → null.
export function normaliseMobile(value){
 let v=String(value??'').replace(/[\s\-().]/g,'');
 if(v.startsWith('+91'))v=v.slice(3);else if(v.length===12&&v.startsWith('91'))v=v.slice(2);else if(v.length===11&&v.startsWith('0'))v=v.slice(1);
 return /^[6-9][0-9]{9}$/.test(v)?v:null;
}
export const telLink=mobile=>'tel:+91'+mobile;
export const whatsappLink=mobile=>'https://wa.me/91'+mobile;
export const childKey=c=>c.studentId?'id:'+c.studentId:'name:'+String(c.studentLabel||'').trim().toLowerCase();

const day=z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(s=>Number.isFinite(Date.parse(s+'T00:00:00Z'))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s,'Choose a valid date');
const id=z.string().uuid();
const classField=z.string().trim().min(1).max(40);
const first=z.string().trim().min(1,'Write the child’s first name').max(40).refine(v=>!/[0-9@+]/.test(v),'Use letters only for the child’s name');
const child={classLabel:classField,studentId:z.string().trim().min(1).max(64).optional(),studentLabel:first};
const note=z.string().trim().max(NOTE_MAX,'Keep the note to '+NOTE_MAX+' characters').refine(v=>!PHONE_IN_TEXT.test(v),'Phone numbers cannot go in the note. Save them as a parent instead.').optional();

export const parentName=z.string().trim().min(1,'Write the parent’s name').max(80).refine(v=>!/[0-9@]/.test(v),'Use letters only for the parent’s name');
export const parentRequest=z.discriminatedUnion('action',[
 z.object({action:z.literal('status')}).strict(),
 z.object({action:z.literal('home'),classLabel:classField.optional()}).strict(),
 z.object({action:z.literal('add-contact'),...child,parentName,
  relation:z.enum(RELATIONS.map(r=>r[0])),mobile:z.string().max(20),primary:z.boolean().default(false)}).strict(),
 z.object({action:z.literal('archive-contact'),id}).strict(),
 // People (14 December 2026): fix a parent's details (the old entry is archived, never overwritten) and a listed child's
 // first name, for the teacher's own classes.
 z.object({action:z.literal('replace-contact'),id,parentName,relation:z.enum(RELATIONS.map(r=>r[0])),mobile:z.string().max(20),primary:z.boolean().default(false)}).strict(),
 z.object({action:z.literal('rename-student'),classLabel:classField,studentId:z.string().trim().min(1).max(64),name:first}).strict(),
 z.object({action:z.literal('log'),...child,kind:z.enum(KINDS.map(k=>k[0])),outcome:z.enum(['spoke','no_answer','message_sent','met']),
  topic:z.enum(TOPICS.map(t=>t[0])).optional(),note,private:z.boolean().default(false),contactId:id.optional(),dialled:z.boolean().default(false),
  followUpOn:day.optional(),happenedOn:day}).strict(),
 z.object({action:z.literal('follow-up-done'),id}).strict(),
 z.object({action:z.literal('archive-log'),id}).strict(),
 z.object({action:z.literal('school'),from:day,to:day,teacher:z.string().trim().min(1).max(120).optional()}).strict()
]).superRefine((r,ctx)=>{
 if(r.action==='log'&&!OUTCOMES[r.kind].some(o=>o[0]===r.outcome))ctx.addIssue({code:'custom',message:'Choose how it went'});
 if(r.action==='school'&&r.from>r.to)ctx.addIssue({code:'custom',message:'The start date must be before the end date.'});
 if(r.action==='school'&&(Date.parse(r.to)-Date.parse(r.from))/86400000>=LOG_DAYS)ctx.addIssue({code:'custom',message:'Choose at most '+LOG_DAYS+' days.'});
});
export const TEACHER_ACTIONS=['home','add-contact','archive-contact','replace-contact','rename-student','log','follow-up-done','archive-log'];
export const LEADER_ACTIONS=['school','archive-log'];

// Lesson rows {Grade, Section} → {labels, grades}: classes with a section, and grades planned without one.
export function teacherClassSet(rows){
 const labels=new Set(),grades=new Set();
 for(const r of rows||[]){
  const c=parseClass([r.Grade,r.Section].filter(Boolean).join(' '));if(!c)continue;
  if(c.section)labels.add(classLabel(c));else grades.add(c.grade);
 }
 return {labels,grades};
}
export function inClassSet(label,set){
 const c=parseClass(label);if(!c)return false;
 return set.labels.has(classLabel(c))||set.grades.has(c.grade);
}
const GRADE_ORDER=['Nursery','LKG','UKG',...Array.from({length:8},(_,i)=>'Grade '+(i+1))];
const classOrder=(a,b)=>{const x=parseClass(a),y=parseClass(b);return (GRADE_ORDER.indexOf(x?.grade)-GRADE_ORDER.indexOf(y?.grade))||String(x?.section).localeCompare(String(y?.section));};
// The classes a teacher sees: their own plan classes, plus every listed section of a grade they planned without one.
export function teacherClasses(set,students){
 const out=new Set(set.labels);
 for(const s of students||[])if(!s.archived&&set.grades.has(s.grade))out.add(classLabel(s));
 for(const g of set.grades)if(![...out].some(l=>parseClass(l)?.grade===g))out.add(g);
 return [...out].sort(classOrder);
}
// Children on the list for one class, by roll number.
export function classChildren(students,label){
 const c=parseClass(label);if(!c)return [];
 return (students||[]).filter(s=>!s.archived&&s.grade===c.grade&&(s.section||'')===c.section)
  .map(s=>({studentId:s.id,studentLabel:s.name,roll:s.roll}))
  .sort((a,b)=>String(a.roll).localeCompare(String(b.roll),undefined,{numeric:true})||a.studentLabel.localeCompare(b.studentLabel));
}
// One row per child: listed children first by roll, then children only typed in logs or contacts. Each row carries its
// saved parents and the latest contact (date, kind, outcome; any teacher). Never-contacted children come first.
export function childRows({children,contacts,logs}){
 const rows=new Map();
 const add=c=>{const k=childKey(c);if(!rows.has(k))rows.set(k,{key:k,studentId:c.studentId||null,studentLabel:c.studentLabel,roll:c.roll||'',listed:Boolean(c.roll),parents:[],last:null,count:0});return rows.get(k);};
 for(const c of children||[])add(c);
 for(const p of contacts||[])add({studentId:p.student_id,studentLabel:p.student_label}).parents.push({id:p.id,name:p.parent_name,relation:p.relation,mobile:p.mobile,primary:p.is_primary});
 for(const l of logs||[]){
  const r=add({studentId:l.student_id,studentLabel:l.student_label});r.count++;
  if(!r.last||l.happened_on>r.last.on||l.happened_on===r.last.on&&l.created_at>r.last.at)r.last={on:l.happened_on,at:l.created_at,kind:l.kind,outcome:l.outcome};
 }
 for(const r of rows.values())r.parents.sort((a,b)=>Number(b.primary)-Number(a.primary)||a.name.localeCompare(b.name));
 return [...rows.values()].sort((a,b)=>Number(Boolean(a.last))-Number(Boolean(b.last))||(a.last&&b.last?a.last.on.localeCompare(b.last.on):0)||String(a.roll).localeCompare(String(b.roll),undefined,{numeric:true})||a.studentLabel.localeCompare(b.studentLabel));
}
// Open follow-ups, earliest first, marked due when the date has come.
export const followUps=(logs,today)=>(logs||[]).filter(l=>l.follow_up_on&&!l.follow_up_done_at&&!l.archived_at)
 .map(l=>({...l,due:l.follow_up_on<=today})).sort((a,b)=>a.follow_up_on.localeCompare(b.follow_up_on));

// What a log row looks like on screen. Teachers see their own logs; leaders see every log, private ones included.
export const logView=l=>({id:l.id,classLabel:l.class_label,studentId:l.student_id,studentLabel:l.student_label,author:l.author,kind:l.kind,outcome:l.outcome,
 topic:l.topic,note:l.note,private:l.private,dialled:l.dialled_in_portal,followUpOn:l.follow_up_on,followUpDone:Boolean(l.follow_up_done_at),happenedOn:l.happened_on,createdAt:l.created_at});
export const authorName=key=>String(key||'').startsWith('teacher:')?key.slice(8):'School leader';

// School summary for leaders: per teacher, contacts in the period by kind, families reached, open follow-ups.
export function schoolSummary(logs){
 const by=new Map();
 for(const l of logs||[]){
  const t=authorName(l.author),r=by.get(t)||{teacher:t,total:0,calls:0,spoke:0,whatsapp:0,meetings:0,families:new Set(),open:0};
  r.total++;if(l.kind==='call')r.calls++;if(l.outcome==='spoke')r.spoke++;if(l.kind==='whatsapp')r.whatsapp++;if(l.kind==='meeting')r.meetings++;
  if(l.outcome!=='no_answer')r.families.add(l.class_label+'|'+childKey({studentId:l.student_id,studentLabel:l.student_label}));
  if(l.follow_up_on&&!l.follow_up_done_at)r.open++;by.set(t,r);
 }
 return [...by.values()].map(r=>({...r,families:r.families.size})).sort((a,b)=>b.total-a.total||a.teacher.localeCompare(b.teacher));
}
