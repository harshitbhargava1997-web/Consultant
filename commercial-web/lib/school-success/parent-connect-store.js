// Storage for parent connect (parent-connect.js). Server only: db is service() (the service role), used by the API
// route after the actor, the school and the Parent connect switch are checked. Tables: parent_contacts,
// parent_connect_logs (migrations/proposed/school-parent-connect.sql, applied 13 December 2026).
// Nothing is deleted: wrong entries are archived. Never logs names, numbers or notes.
const NOT_SET_UP='503:Parent connect storage is not set up yet. Ask School Success.';
function fail(error){
 if(error?.code==='PGRST205'||error?.code==='42P01')throw Error(NOT_SET_UP);
 if(error?.code==='23505')throw Error('409:This parent’s number is already saved for this child (or another parent is already the main contact).');
 if(error?.code==='23514')throw Error('Please check the details and try again.');
 throw Error('503:Parent connect could not be saved just now. Try again.');
}
async function run(query){const {data,error}=await query;if(error)fail(error);return data;}
const LOG_COLUMNS='id,school,class_label,author,kind,outcome,topic,student_id,student_label,note,private,contact_id,dialled_in_portal,follow_up_on,follow_up_done_at,happened_on,created_at,archived_at';
const CONTACT_COLUMNS='id,class_label,student_id,student_label,parent_name,relation,mobile,is_primary,created_at';

export const contacts=(db,school,classLabel)=>run(db.from('parent_contacts').select(CONTACT_COLUMNS).eq('school',school).eq('class_label',classLabel).is('archived_at',null).order('created_at'));
export async function addContact(db,{school,input,mobile,by}){
 if(input.primary)await run(db.from('parent_contacts').update({is_primary:false,updated_at:new Date().toISOString()}).eq('school',school).eq('class_label',input.classLabel).eq('student_label',input.studentLabel).eq('is_primary',true).is('archived_at',null));
 const [row]=await run(db.from('parent_contacts').insert({school,class_label:input.classLabel,student_id:input.studentId||null,student_label:input.studentLabel,
  parent_name:input.parentName,relation:input.relation,mobile,is_primary:input.primary,added_by:by}).select(CONTACT_COLUMNS));
 return row;
}
export async function contact(db,school,id){const r=await run(db.from('parent_contacts').select('id,class_label,student_id,student_label,is_primary,archived_at').eq('school',school).eq('id',id).maybeSingle());if(!r||r.archived_at)throw Error('404:This parent was not found. It may have been removed.');return r;}
export const archiveContact=(db,{school,id,by,now})=>run(db.from('parent_contacts').update({archived_at:now,archived_by:by,updated_at:now}).eq('school',school).eq('id',id).is('archived_at',null));
// People (14 December 2026). Every active parent of a school, for the leaders' People screen.
export const schoolContacts=(db,school)=>run(db.from('parent_contacts').select(CONTACT_COLUMNS+',added_by').eq('school',school).is('archived_at',null).order('created_at'));
// A parent's details changed: the old entry is archived and a new one added, so nothing is overwritten.
export async function replaceContact(db,{school,old,input,mobile,by,now}){
 await archiveContact(db,{school,id:old.id,by,now});
 try{return await addContact(db,{school,input:{classLabel:old.class_label,studentId:old.student_id||null,studentLabel:old.student_label,parentName:input.parentName,relation:input.relation,primary:input.primary},mobile,by});}
 catch(e){await run(db.from('parent_contacts').update({archived_at:null,archived_by:null,updated_at:now}).eq('school',school).eq('id',old.id));throw e;}
}
// A listed child renamed or moved class: their active parents follow (past call logs keep the name they had then).
export const followStudent=(db,{school,studentId,classLabel,studentLabel,now})=>run(db.from('parent_contacts').update({class_label:classLabel,student_label:studentLabel,updated_at:now}).eq('school',school).eq('student_id',studentId).is('archived_at',null));

// Logs of one class (any teacher) since a date; logs by one author; every log of a school in dates.
export const classLogs=(db,school,classLabel,since)=>run(db.from('parent_connect_logs').select(LOG_COLUMNS).eq('school',school).eq('class_label',classLabel).gte('happened_on',since).is('archived_at',null).order('happened_on',{ascending:false}).limit(2000));
// One author's logs since a date, plus their older follow-ups still open.
export async function authorLogs(db,school,author,since){
 const [recent,open]=await Promise.all([
  run(db.from('parent_connect_logs').select(LOG_COLUMNS).eq('school',school).eq('author',author).gte('happened_on',since).is('archived_at',null).order('happened_on',{ascending:false}).order('created_at',{ascending:false}).limit(500)),
  run(db.from('parent_connect_logs').select(LOG_COLUMNS).eq('school',school).eq('author',author).lt('happened_on',since).not('follow_up_on','is',null).is('follow_up_done_at',null).is('archived_at',null).order('follow_up_on').limit(200))]);
 return [...recent,...open];
}
export const schoolLogs=(db,school,from,to)=>run(db.from('parent_connect_logs').select(LOG_COLUMNS).eq('school',school).gte('happened_on',from).lte('happened_on',to).is('archived_at',null).order('happened_on',{ascending:false}).order('created_at',{ascending:false}).limit(5000));
export const openFollowUps=(db,school)=>run(db.from('parent_connect_logs').select(LOG_COLUMNS).eq('school',school).not('follow_up_on','is',null).is('follow_up_done_at',null).is('archived_at',null).order('follow_up_on').limit(1000));
export async function log(db,school,id){const r=await run(db.from('parent_connect_logs').select(LOG_COLUMNS).eq('school',school).eq('id',id).maybeSingle());if(!r||r.archived_at)throw Error('404:This entry was not found. It may have been removed.');return r;}

export async function addLog(db,{school,input,by}){
 const [row]=await run(db.from('parent_connect_logs').insert({school,class_label:input.classLabel,author:by,kind:input.kind,outcome:input.outcome,topic:input.topic||null,
  student_id:input.studentId||null,student_label:input.studentLabel,note:input.note||null,private:input.private,contact_id:input.contactId||null,
  dialled_in_portal:input.dialled,follow_up_on:input.followUpOn||null,happened_on:input.happenedOn}).select(LOG_COLUMNS));
 return row;
}
export const followUpDone=(db,{school,id,now})=>run(db.from('parent_connect_logs').update({follow_up_done_at:now,updated_at:now}).eq('school',school).eq('id',id).is('follow_up_done_at',null));
export const archiveLog=(db,{school,id,by,now})=>run(db.from('parent_connect_logs').update({archived_at:now,archived_by:by,updated_at:now}).eq('school',school).eq('id',id).is('archived_at',null));
