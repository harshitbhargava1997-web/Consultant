// Lesson plans are counted from the lesson records, not from files (owner decision, 25 November 2026).
// Lesson plans saved in the School Success portal are stored as text in the lesson record; from this date no PDF
// is made for them. Every report that counts or lists lesson plans uses evidenceFiles(row): a saved lesson-plan
// record with no plan file gets one "lesson plan" item. Records that already have a plan file (the PDF older
// plans were saved with, or an uploaded plan photo or document) are left exactly as they were, so older plans
// count exactly as before and each plan counts once.

// The PDF the portal used to generate for each class period: its file ID equals the period ID, so its storage
// key ends in implementation_<P>/lesson_plan/<P>.pdf. Uploaded plan files always have their own random IDs.
export function isGeneratedPreparationPdf(url){
 try{const m=/\/implementation_([0-9a-f-]{36})\/lesson_plan\/([0-9a-f-]{36})\.pdf$/i.exec(decodeURIComponent(new URL(url).pathname));return Boolean(m)&&m[1].toLowerCase()===m[2].toLowerCase();}catch{return false;}
}
// A saved lesson plan: the preparation entry of a School Success lesson record.
import {periodTypeOf} from './period-types.js';
export const isLessonPlanRecord=row=>row?.kind==='submission'&&(row.stage==='preparation_saved'||row.feedStage==='Lesson preparation');
export const LESSON_PLAN_COLUMN='Lesson_Plan_Picture';
export function lessonPlanItem(row){
 const record=String(row.recordId||String(row.id||'').split(':')[0]);
 return {key:'lesson-plan:'+record,column:LESSON_PLAN_COLUMN,category:'Lesson plan',name:'Lesson plan',lessonPlan:true,recordId:record,url:''};
}
// The evidence of one report row, with a saved lesson plan that has no plan file as one item.
const planColumn=f=>(f.column||String(f.key||'').split(':')[0])===LESSON_PLAN_COLUMN||f.category==='lesson_plan';
// Period types (owner decision, 28 November 2026): a remedial class's plan counts under Remedial support, not as a
// lesson plan; a substitute class is not a plan and is not counted.
export function remedialPlanItem(row){
 const record=String(row.recordId||String(row.id||'').split(':')[0]);
 return {key:'remedial-plan:'+record,column:'Remedial',category:'remedial',name:'Remedial plan',remedialPlan:true,recordId:record,url:''};
}
export function evidenceFiles(row){
 const files=row?.files||[];
 if(!isLessonPlanRecord(row)||files.some(planColumn))return files;
 const type=periodTypeOf(row.reflection);
 return type==='substitute'?files:type==='remedial'?[remedialPlanItem(row),...files]:[lessonPlanItem(row),...files];
}
// The key that identifies one evidence item when counting unique items.
export const evidenceKey=f=>f.lessonPlan?f.key:f.url;

// Reporting period of a report row (owner decision, 1 December 2026). A saved lesson plan belongs to the day it is
// planned for, as in Lesson reviews (Day-wise, Weekly, Week overview) and the lesson PDF, not to the day it was
// saved: a plan saved on Saturday for Monday counts in Monday's week. Every other row (classroom evidence, uploads,
// reflections, usage) stays on its own date.
export const planDay=row=>row?.plannedDate||row?.date||'';
export const reportDay=row=>isLessonPlanRecord(row)?planDay(row):row?.date||'';
export const inReportPeriod=(row,from,to)=>{const d=reportDay(row);return Boolean(d)&&d>=from&&d<=to;};
// When a plan was saved, compared with its planned day: 'ahead', 'same' or 'late'; '' when unknown.
export function planTiming(savedOn,plannedOn){if(!savedOn||!plannedOn)return '';return savedOn<plannedOn?'ahead':savedOn===plannedOn?'same':'late';}
