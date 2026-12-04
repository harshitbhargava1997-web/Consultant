// Teachers editing, cancelling and adding notes to a saved lesson plan (owner decision, 4 December 2026).
// The saved lesson record is never changed: each change is kept in its own School Success setting
// (planChange:<record id>) and applied when plans are read. Rules:
//  - Edit: up to and including the planned day, while the plan has no review and no evidence. The first
//    submission time is kept, so "ahead / on time / late" stays true. Reviewers see "Edited".
//  - Cancel (never delete): with a one-tap reason, while the plan has no review and no evidence. The plan leaves the
//    teacher's Home and every count; reviewers still see it was cancelled, with the reason.
//  - Note: always, for example after review ("Used the fruit chart instead").
import {reflectionPrompts} from './teacher-flow.js';
import {PERIOD_TYPE_HEADING,periodTypeHeadings} from './period-types.js';
import {PERIOD_NUMBER_HEADING} from './period-number.js';

export const planChangeKey=recordId=>'planChange:'+String(recordId);
export const CANCEL_REASONS=[['wrong-day','Wrong day or period','गलत दिन या कालांश'],['wrong-class','Wrong class or subject','गलत कक्षा या विषय'],['twice','Made twice by mistake','गलती से दो बार बना'],['not-held','Class not held (holiday, event)','कक्षा नहीं हुई (छुट्टी, कार्यक्रम)'],['other','Other','अन्य']];
const REASONS=new Set(CANCEL_REASONS.map(r=>r[0]));
export const LIMITS={topic:200,section:1200,note:500,edits:30,notes:20};

export function readPlanChange(value){
 const v=value&&typeof value==='object'?value:{};
 const edits=Array.isArray(v.edits)?v.edits.filter(e=>e&&typeof e.at==='string'&&typeof e.reflection==='string'):[];
 const notes=Array.isArray(v.notes)?v.notes.filter(n=>n&&typeof n.text==='string'&&typeof n.at==='string'):[];
 const cancelled=v.cancelled&&typeof v.cancelled.at==='string'&&REASONS.has(v.cancelled.reason)?{at:v.cancelled.at,reason:v.cancelled.reason,other:String(v.cancelled.other||'')}:null;
 const original=v.original&&typeof v.original.reflection==='string'?{topic:String(v.original.topic||''),reflection:v.original.reflection}:null;
 return {edits,notes,cancelled,original};
}

// What the teacher may do now. plannedOn and today are YYYY-MM-DD (India time).
export function planPermissions({plannedOn,today,reviewed,hasEvidence,change}){
 const c=change||readPlanChange(null),locked=Boolean(reviewed||hasEvidence);
 if(c.cancelled)return {canEdit:false,canCancel:false,canNote:false,locked,cancelled:true,reason:'cancelled'};
 const dayPassed=Boolean(plannedOn&&today&&today>plannedOn);
 return {canEdit:!locked&&!dayPassed,canCancel:!locked,canNote:true,locked,cancelled:false,
  reason:locked?(reviewed?'reviewed':'evidence'):dayPassed?'day-passed':''};
}

// The plan text is a list of sections under fixed heading lines. Editing replaces the text under a heading and keeps
// every heading (period number, period type, the six plan headings) and every other section exactly as saved.
const HEADINGS=new Map([...reflectionPrompts.map(([key,label])=>[label,key]),[PERIOD_TYPE_HEADING,'periodType'],[PERIOD_NUMBER_HEADING,'periodNumber'],...Object.entries(periodTypeHeadings).map(([key,label])=>[label,key])]);
const LOCKED=new Set(['periodType','periodNumber']);
const EDITABLE=new Set([...HEADINGS.values(),'notes'].filter(k=>!LOCKED.has(k)));
function blocks(text){
 const out=[{key:'notes',heading:null,lines:[]}];
 for(const line of String(text||'').replace(/\r\n?/g,'\n').split('\n')){
  const key=HEADINGS.get(line.trim());
  if(key)out.push({key,heading:line.trim(),lines:[]});else out[out.length-1].lines.push(line);
 }
 return out;
}
// The sections a teacher may edit, in plan order: [{key, text}] (period number and period type are not editable).
export function editableSections(text){
 return blocks(text).filter(b=>!LOCKED.has(b.key)&&(b.heading||b.lines.join('\n').trim())).map(b=>({key:b.key,text:b.lines.join('\n').trim()}));
}
// The plan text with the given sections replaced ({key: new text}); unknown keys are ignored.
export function rebuildPlanText(text,edits){
 return blocks(text).map(b=>{
  const body=Object.prototype.hasOwnProperty.call(edits,b.key)&&!LOCKED.has(b.key)?String(edits[b.key]).trim():b.lines.join('\n').trim();
  return b.heading?b.heading+'\n'+body:body;
 }).filter((s,i)=>i>0||s).join('\n\n').trim();
}

const clean=(s,max,what)=>{const v=String(s??'').replace(/\r\n?/g,'\n').trim();if(v.length>max)throw Error(what+' is too long ('+max+' characters at most)');return v;};
// Applies one change. ctx: {at, plannedOn, today, reviewed, hasEvidence, topic, reflection} where topic and reflection
// are the plan as currently shown (after earlier edits). Returns {record, audit}.
export function applyPlanChange(value,input,ctx){
 const c=readPlanChange(value),p=planPermissions({...ctx,change:c}),action=input?.action;
 if(action==='edit'){
  if(!p.canEdit)throw Error(p.reason==='cancelled'?'This plan was cancelled.':p.reason==='day-passed'?'The lesson day has passed, so the plan can no longer be edited. Add a note instead.':'This plan has been '+(p.reason==='reviewed'?'reviewed':'used for evidence')+', so it can no longer be edited. Add a note instead.');
  if(!input.sections||typeof input.sections!=='object'||Array.isArray(input.sections))throw Error('Nothing to save');
  const sections={};for(const [k,v] of Object.entries(input.sections)){if(!EDITABLE.has(k))continue;sections[k]=clean(v,LIMITS.section,'A section');}
  const topic=clean(input.topic??ctx.topic,LIMITS.topic,'The topic');
  if(!topic)throw Error('Write the lesson topic');
  const reflection=rebuildPlanText(ctx.reflection,sections);
  if(topic===String(ctx.topic||'').trim()&&reflection===String(ctx.reflection||'').trim())return {record:c,audit:null};
  if(c.edits.length>=LIMITS.edits)throw Error('This plan has been edited many times. Add a note instead.');
  const original=c.original||{topic:String(ctx.topic||''),reflection:String(ctx.reflection||'')};
  return {record:{...c,original,edits:[...c.edits,{at:ctx.at,topic,reflection}]},audit:'plan-edited'};
 }
 if(action==='cancel'){
  if(!p.canCancel)throw Error(p.reason==='cancelled'?'This plan is already cancelled.':'This plan has been '+(p.reason==='reviewed'?'reviewed':'used for evidence')+', so it can no longer be cancelled.');
  if(!REASONS.has(input.reason))throw Error('Choose why you are cancelling this plan');
  const other=input.reason==='other'?clean(input.other,LIMITS.note,'The reason'):'';
  return {record:{...c,cancelled:{at:ctx.at,reason:input.reason,other}},audit:'plan-cancelled'};
 }
 if(action==='note'){
  if(!p.canNote)throw Error('This plan was cancelled.');
  const text=clean(input.text,LIMITS.note,'The note');
  if(!text)throw Error('Write the note first');
  if(c.notes.length>=LIMITS.notes)throw Error('This plan already has '+LIMITS.notes+' notes.');
  if(input.id&&c.notes.some(n=>n.id===input.id))return {record:c,audit:null};
  return {record:{...c,notes:[...c.notes,{id:String(input.id||ctx.at),at:ctx.at,text}]},audit:'plan-note-added'};
 }
 throw Error('Unknown change');
}

// A lesson record as currently shown: the latest edit's topic and text, plus what reviewers need to know.
// Returns null for a cancelled plan (it leaves every list and count); use cancelledPlan() to show it to reviewers.
const istDay=v=>v?new Date(v).toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'}):'';
export function changeSummary(c,plannedOn){
 const last=c.edits.at(-1);
 return {editedAt:last?last.at:'',edits:c.edits.length,editedOn:last?istDay(last.at):'',notes:c.notes.map(n=>({at:n.at,text:n.text})),
  original:c.original&&last?c.original:null,cancelled:c.cancelled?{...c.cancelled,on:istDay(c.cancelled.at)}:null,plannedOn:plannedOn||''};
}
export function applyToRecord(row,value){
 if(!value)return row;
 const c=readPlanChange(value);
 if(c.cancelled)return null;
 const last=c.edits.at(-1);
 return {...row,...(last?{Book:last.topic,lesson_reflection:last.reflection}:{}),plan_change:changeSummary(c,row.planned_lesson_on)};
}
export const cancelReasonLabel=(r,hi=false)=>{const x=CANCEL_REASONS.find(y=>y[0]===r);return x?x[hi?2:1]:'';};
// The teacher's own view of one saved record: edits applied, a cancelled record kept but marked, so the lesson's
// period list (which evidence updates are checked against) stays whole. Returns {row, change|null}.
export function overlayRow(row,value){
 if(!value)return {row,change:null};
 const c=readPlanChange(value),last=c.cancelled?null:c.edits.at(-1);
 return {row:{...row,...(last?{Book:last.topic,lesson_reflection:last.reflection}:{})},change:changeSummary(c,row.planned_lesson_on)};
}
// What the teacher's plan reader needs for one period: what changed and what she may do now.
export function periodPlanView(row,value,{today,reviewed}){
 const {row:shown,change}=overlayRow(row,value),c=readPlanChange(value);
 return {...(change||changeSummary(c,row.planned_lesson_on)),topic:shown.Book||'',reflection:shown.lesson_reflection||'',permissions:planPermissions({plannedOn:row.planned_lesson_on,today,reviewed:Boolean(reviewed),hasEvidence:row.lesson_stage==='evidence_submitted',change:c})};
}
