// Teachers editing, cancelling and adding notes to a saved plan (owner decision, 4 December 2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import {planPermissions,applyPlanChange,applyToRecord,editableSections,rebuildPlanText,overlayRow,periodPlanView,readPlanChange} from '../lib/school-success/plan-changes.js';

const TEXT='Period number\n2\n\nWhy — learning objective\nRead A words\n\nTeacher activity — how\nShow the fruit chart\n\nReview / next step\nExit ticket';
const ctx=(o={})=>({at:'2026-12-04T05:00:00.000Z',plannedOn:'2026-12-05',today:'2026-12-04',reviewed:false,hasEvidence:false,topic:'Letter A',reflection:TEXT,...o});

test('edit until the lesson day; blocked after it, after review or after evidence; cancel until review or evidence; notes always',()=>{
 const p=o=>planPermissions({plannedOn:'2026-12-05',today:'2026-12-05',reviewed:false,hasEvidence:false,...o});
 assert.deepEqual([p().canEdit,p().canCancel,p().canNote],[true,true,true]);
 assert.deepEqual([p({today:'2026-12-06'}).canEdit,p({today:'2026-12-06'}).canCancel,p({today:'2026-12-06'}).reason],[false,true,'day-passed']);
 assert.deepEqual([p({reviewed:true}).canEdit,p({reviewed:true}).canCancel,p({reviewed:true}).canNote,p({reviewed:true}).reason],[false,false,true,'reviewed']);
 assert.deepEqual([p({hasEvidence:true}).canEdit,p({hasEvidence:true}).canCancel,p({hasEvidence:true}).reason],[false,false,'evidence']);
 const gone=p({change:readPlanChange({cancelled:{at:'x',reason:'twice'}})});
 assert.deepEqual([gone.canEdit,gone.canCancel,gone.canNote,gone.cancelled],[false,false,false,true]);
});

test('an edit replaces only section text, keeps every heading and the period number, and keeps the first version',()=>{
 const s=editableSections(TEXT);
 assert.deepEqual(s.map(x=>x.key),['objective','teacher','review']);
 assert.ok(!s.some(x=>x.key==='periodNumber'),'the period number is not editable');
 const {record,audit}=applyPlanChange(null,{action:'edit',topic:'Letter A words',sections:{teacher:'Use flash cards',periodNumber:'9',bogus:'x'}},ctx());
 assert.equal(audit,'plan-edited');
 const last=record.edits.at(-1);
 assert.equal(last.topic,'Letter A words');
 assert.match(last.reflection,/Period number\n2/);assert.match(last.reflection,/Teacher activity — how\nUse flash cards/);assert.match(last.reflection,/Exit ticket/);
 assert.deepEqual(record.original,{topic:'Letter A',reflection:TEXT});
 // A second edit keeps the first original.
 const again=applyPlanChange(record,{action:'edit',topic:'Letter A again',sections:{}},ctx({topic:last.topic,reflection:last.reflection})).record;
 assert.equal(again.edits.length,2);assert.deepEqual(again.original,{topic:'Letter A',reflection:TEXT});
 // Saving with nothing changed stores nothing.
 assert.equal(applyPlanChange(record,{action:'edit',topic:last.topic,sections:{}},ctx({topic:last.topic,reflection:last.reflection})).audit,null);
 assert.equal(rebuildPlanText(TEXT,{}),TEXT);
});

test('edits after the lesson day, review or evidence are refused with a clear message',()=>{
 assert.throws(()=>applyPlanChange(null,{action:'edit',topic:'X',sections:{}},ctx({today:'2026-12-06'})),/lesson day has passed/);
 assert.throws(()=>applyPlanChange(null,{action:'edit',topic:'X',sections:{}},ctx({reviewed:true})),/reviewed/);
 assert.throws(()=>applyPlanChange(null,{action:'edit',topic:'X',sections:{}},ctx({hasEvidence:true})),/used for evidence/);
 assert.throws(()=>applyPlanChange(null,{action:'edit',topic:'  ',sections:{}},ctx()),/topic/);
 assert.throws(()=>applyPlanChange(null,{action:'edit',topic:'X',sections:{teacher:'a'.repeat(1201)}},ctx()),/too long/);
});

test('cancel needs a one-tap reason, is refused after review, and removes the plan from lists',()=>{
 assert.throws(()=>applyPlanChange(null,{action:'cancel'},ctx()),/Choose why/);
 assert.throws(()=>applyPlanChange(null,{action:'cancel',reason:'twice'},ctx({reviewed:true})),/can no longer be cancelled/);
 const {record,audit}=applyPlanChange(null,{action:'cancel',reason:'not-held'},ctx({today:'2026-12-07'}));
 assert.equal(audit,'plan-cancelled');assert.equal(record.cancelled.reason,'not-held');
 assert.throws(()=>applyPlanChange(record,{action:'cancel',reason:'twice'},ctx()),/already cancelled/);
 assert.throws(()=>applyPlanChange(record,{action:'note',text:'x'},ctx()),/cancelled/);
 const row={id:7,Book:'Letter A',lesson_reflection:TEXT,planned_lesson_on:'2026-12-05',lesson_stage:'preparation_saved',lesson_period_id:'p7'};
 assert.equal(applyToRecord(row,record),null,'cancelled plans leave every list and count');
 // The teacher's own view keeps the period (evidence checks the whole lesson) but marks it cancelled.
 const mine=overlayRow(row,record);assert.equal(mine.row.Book,'Letter A');assert.equal(mine.change.cancelled.reason,'not-held');
});

test('notes are allowed after review, are idempotent by id, and the saved record itself is never changed',()=>{
 const first=applyPlanChange(null,{action:'note',text:'Used the fruit chart instead',id:'n1'},ctx({reviewed:true}));
 assert.equal(first.audit,'plan-note-added');
 assert.equal(applyPlanChange(first.record,{action:'note',text:'Used the fruit chart instead',id:'n1'},ctx({reviewed:true})).audit,null);
 const row={id:7,Book:'Letter A',lesson_reflection:TEXT,planned_lesson_on:'2026-12-05',lesson_stage:'evidence_submitted',lesson_period_id:'p7'};
 const edited=applyPlanChange(first.record,{action:'edit',topic:'Letter A words',sections:{}},ctx()).record;
 const shown=applyToRecord(row,edited);
 assert.equal(shown.Book,'Letter A words');assert.equal(shown.plan_change.edits,1);assert.equal(shown.plan_change.notes.length,1);
 assert.equal(row.Book,'Letter A','the record object is not changed');
 const view=periodPlanView(row,edited,{today:'2026-12-04',reviewed:false});
 assert.equal(view.topic,'Letter A words');assert.equal(view.permissions.canEdit,false,'evidence locks editing');assert.equal(view.permissions.canNote,true);
});

test('reviewer lists: edits are applied and cancelled plans are moved to their own list',async()=>{
 const {withPlanChanges}=await import('../lib/school-success/plan-change-store.js');
 const r=(id,Book)=>({id,Book,lesson_reflection:TEXT,planned_lesson_on:'2026-12-05'});
 const out=withPlanChanges([r(1,'A'),r(2,'B'),r(3,'C')],{'2':{edits:[{at:'2026-12-04T05:00:00.000Z',topic:'B2',reflection:TEXT}],original:{topic:'B',reflection:TEXT}},'3':{cancelled:{at:'2026-12-04T05:00:00.000Z',reason:'twice'}}});
 assert.deepEqual(out.records.map(x=>x.Book),['A','B2']);
 assert.equal(out.records[1].plan_change.edits,1);assert.equal(out.records[1].plan_change.original.topic,'B');
 assert.deepEqual(out.cancelled.map(x=>[x.id,x.plan_change.cancelled.reason]),[[3,'twice']]);
});
