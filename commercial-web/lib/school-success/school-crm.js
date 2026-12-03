// One page per school in the School CRM (owner decision, 30 November 2026). Besides the calls, tickets, contacts and
// visits already stored, each school keeps:
//   whatsapp → the school's WhatsApp group: a name and its invite link (https://chat.whatsapp.com/…)
//   notes    → short notes about the school ("Owner prefers WhatsApp after 4 pm"), optionally pinned to the top.
//              Notes are never deleted: archiving hides one and keeps it.
// Stored as the School Success setting crmSchool:<school>, changed only through applyChange below.
import {z} from 'zod';
import {connectDone,weeklyConnects} from './crm.js';
import {actionItems,weeklyReach} from './my-day.js';

export const MAX_NOTES=300;
export const schoolKey=school=>'crmSchool:'+school;
export const emptyRecord=()=>({whatsapp:null,notes:[]});
const INVITE=/^https:\/\/chat\.whatsapp\.com\/(?:invite\/)?([A-Za-z0-9]{10,40})\/?$/;
// The invite link without tracking parameters; null when it is not a WhatsApp group invite link.
export function cleanInvite(url){
 const raw=String(url||'').trim().replace(/^http:\/\//i,'https://').replace(/[?#].*$/,'');
 const m=INVITE.exec(raw);return m?'https://chat.whatsapp.com/'+m[1]:null;
}
const text=z.string().trim();
export const changeSchema=z.discriminatedUnion('action',[
 z.object({action:z.literal('setGroup'),name:text.max(120).default(''),url:z.string().max(300)}).strict(),
 z.object({action:z.literal('removeGroup')}).strict(),
 z.object({action:z.literal('addNote'),id:z.string().uuid(),text:text.min(1,'Write the note first').max(1000),pinned:z.boolean().default(false)}).strict(),
 z.object({action:z.literal('pinNote'),id:z.string().uuid(),pinned:z.boolean()}).strict(),
 z.object({action:z.literal('archiveNote'),id:z.string().uuid()}).strict()
]);
export function readRecord(value){
 const v=value&&typeof value==='object'?value:{};
 return {whatsapp:v.whatsapp&&cleanInvite(v.whatsapp.url)?{name:String(v.whatsapp.name||''),url:cleanInvite(v.whatsapp.url),at:String(v.whatsapp.at||''),by:String(v.whatsapp.by||'')}:null,
  notes:Array.isArray(v.notes)?v.notes.filter(n=>n&&typeof n.id==='string'&&typeof n.text==='string'):[]};
}
// Returns {record, audit} for a change made by `by` (a display name) at `at`. Adding a note again with the same id
// (a retried save) changes nothing.
export function applyChange(record,input,{by,at}){
 const change=changeSchema.parse(input),r=readRecord(record);
 if(change.action==='setGroup'){
  const url=cleanInvite(change.url);
  if(!url)throw Error('Paste the group invite link from WhatsApp (it starts with https://chat.whatsapp.com/)');
  return {record:{...r,whatsapp:{name:change.name,url,at,by}},audit:'crm-whatsapp-group-saved'};
 }
 if(change.action==='removeGroup')return {record:{...r,whatsapp:null},audit:'crm-whatsapp-group-removed'};
 if(change.action==='addNote'){
  if(r.notes.some(n=>n.id===change.id))return {record:r,audit:null};
  if(r.notes.length>=MAX_NOTES)throw Error('This school has '+MAX_NOTES+' notes. Archive some before adding more.');
  return {record:{...r,notes:[...r.notes,{id:change.id,text:change.text,pinned:change.pinned,at,by,archived:false}]},audit:'crm-note-added'};
 }
 const note=r.notes.find(n=>n.id===change.id);
 if(!note)throw Error('This note is no longer here. Refresh the page.');
 if(change.action==='pinNote')return {record:{...r,notes:r.notes.map(n=>n.id===change.id?{...n,pinned:change.pinned}:n)},audit:change.pinned?'crm-note-pinned':'crm-note-unpinned'};
 return {record:{...r,notes:r.notes.map(n=>n.id===change.id?{...n,archived:true,archivedAt:at,archivedBy:by}:n)},audit:'crm-note-archived'};
}

// The page's timeline: calls (with their agreed follow-up), tickets, notes and classroom visits, newest first, with
// pinned notes on top. kinds: 'all' | 'call' | 'ticket' | 'note' | 'visit' | 'archived'.
// 'archived' (1 December 2026, from the former "All records & archive" screen): calls and tickets in the CRM archive
// and archived notes, read only; they never show under 'all'.
export function schoolTimeline({entries,notes=[],school,filter='all'}){
 if(filter==='archived'){
  const old=entries.filter(r=>r.school===school&&r.archived&&(r.kind==='call'||r.kind==='ticket'));
  return [...old.map(r=>({type:'archived',date:r.date||'',row:r})),...notes.filter(n=>n.archived).map(n=>({type:'archived',date:String(n.at||'').slice(0,10),row:{...n,kind:'note'}}))]
   .sort((a,b)=>b.date.localeCompare(a.date)||String(b.row.id||'').localeCompare(String(a.row.id||'')));
 }
 const mine=entries.filter(r=>r.school===school&&!r.archived);
 const items=[
  ...mine.filter(r=>r.kind==='call'&&r.recordType!=='Ticket').map(r=>({type:'call',date:r.date||'',row:r})),
  ...mine.filter(r=>r.kind==='ticket').map(r=>({type:'ticket',date:r.date||'',row:r})),
  ...notes.filter(n=>!n.archived).map(n=>({type:'note',date:String(n.at||'').slice(0,10),row:n,pinned:Boolean(n.pinned)})),
  ...mine.filter(r=>r.kind==='observation').map(r=>({type:'visit',date:r.date||'',row:r}))
 ].filter(i=>filter==='all'||i.type===filter);
 return items.sort((a,b)=>(b.pinned?1:0)-(a.pinned?1:0)||b.date.localeCompare(a.date)||String(b.row.at||b.row.id).localeCompare(String(a.row.at||a.row.id)));
}

// The ready message for the school's WhatsApp group (the consultant can edit it before copying).
export function groupMessage({school,active,teachers,consultant}){
 const line=Number.isInteger(active)&&teachers>0?' This week at '+school+', '+active+' of '+teachers+' teachers have planned their lessons.':'';
 return 'Namaste everyone!'+line+' Teachers who have not planned yet, please plan this week\'s lessons by Friday. Thank you!'+(consultant?' — '+consultant:'');
}

// The school page header (1 December 2026): this week's connected calls against the target, open tickets, and
// follow-ups due today or overdue.
export function schoolCounts({entries,school,today,targetOf}){
 const w=weeklyReach(entries,[school],today,targetOf)[0]||{completed:0,target:0,remaining:0,tried:0,attempts:0,notReached:false,escalate:false,tries:3};
 const tickets=entries.filter(r=>r.kind==='ticket'&&!r.archived&&r.school===school&&r.status!=='Resolved');
 const {overdue,today:dueToday}=actionItems(entries,[school],today);
 const next=[...overdue,...dueToday].sort((a,b)=>a.due.localeCompare(b.due))[0]||null;
 return {connected:w.completed,target:w.target,remaining:w.remaining,tried:w.tried,attempts:w.attempts,notReached:w.notReached,escalate:w.escalate,tries:w.tries,openTickets:tickets.length,ticketsDue:tickets.filter(r=>r.followup&&r.followup<=today).length,
  due:overdue.length+dueToday.length,overdue:overdue.length,next};
}
// One row per call or ticket for the school's CSV export (the same columns as the former records export).
export function crmExportRows(entries,school){
 return entries.filter(r=>r.school===school&&(r.kind==='call'||r.kind==='ticket')).sort((a,b)=>String(b.date).localeCompare(String(a.date))).map(r=>({School:r.school,Type:r.kind==='ticket'?'Ticket':r.recordType||'Connect call',Stakeholder:r.entity||'',Name:r.name||'',Date:r.date,
  Status:r.kind==='ticket'?r.status:connectDone(r)?'Completed':r.closed?'Closed':'Pending',Priority:r.priority||'',Title:r.title||'',Notes:r.description||r.notes||'',Resolution:r.resolution||'',CallOutcome:r.outcome||'Not recorded',
  NextAction:r.nextAction||'',ResponsiblePerson:r.actionOwner||'',ActionComplete:r.actionDone?'Yes':'No',FollowupDate:r.followup||'',Archived:r.archived?'Yes':'No'}));
}
