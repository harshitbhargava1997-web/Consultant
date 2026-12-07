// Storage for the academic planner (academic-planner.js). Server only. store: configStore(service()) from
// teacher-pin.js (compare-and-set on success_config); db: database() for the audit log. One record per school and
// session, plus a list of the school's sessions. No database change.
import {plannerKey,plannerIndexKey,plannerSummaryKey,SUMMARY_PREFIX,newPlanner,saveDraft,publish,summaryAfterPublish} from './academic-planner.js';

const audit=(db,a,action,key,at)=>db.prepare('INSERT INTO portal_audit(id,actor,action,record,created) VALUES(?,?,?,?,?)').bind(crypto.randomUUID(),a.email||a.name||'teacher',action,key,at).run();
export async function plannerSessions(store,school){const saved=await store.get(plannerIndexKey(school));return Array.isArray(saved?.value?.sessions)?saved.value.sessions:[];}
export async function readPlanner(store,school,start){const saved=await store.get(plannerKey(school,start));return saved?{record:saved.value,revision:saved.revision}:null;}
async function addSession(store,school,s){
 for(let i=0;i<3;i++){
  const saved=await store.get(plannerIndexKey(school)),list=Array.isArray(saved?.value?.sessions)?saved.value.sessions:[];
  const next=[...list.filter(x=>x.start!==s.start),s].sort((a,b)=>b.start.localeCompare(a.start)).slice(0,20);
  if(await store.put(plannerIndexKey(school),{sessions:next},saved?saved.revision:null))return;
 }
}
export async function createPlanner(store,db,a,{school,session,by,suggest}){
 const key=plannerKey(school,session.start),at=new Date().toISOString();
 if(await store.get(key))throw Error('409:A planner for a session starting on this date already exists. Open it from the session list.');
 const record=newPlanner({school,session,by,at,suggest});
 if(!await store.put(key,record,null))throw Error('409:Someone else started this session just now. Open it from the session list.');
 await addSession(store,school,session);
 await audit(db,a,'Academic planner started',key,at);
 return readPlanner(store,school,session.start);
}
const stale='409:Someone else changed this planner just now. It has been loaded again: check it and make your change again.';
export async function savePlanner(store,db,a,{school,start,revision,session,items,by}){
 const key=plannerKey(school,start),saved=await store.get(key);
 if(!saved)throw Error('404:This planner was not found.');
 if(saved.revision!==revision)throw Error(stale);
 const record=saveDraft(saved.value,{session,items,by,at:new Date().toISOString()});
 if(!await store.put(key,record,revision))throw Error(stale);
 if(session.end!==saved.value.session.end)await addSession(store,school,session);
 return readPlanner(store,school,start);
}
export async function publishPlanner(store,db,a,{school,start,revision,by}){
 const key=plannerKey(school,start),saved=await store.get(key);
 if(!saved)throw Error('404:This planner was not found.');
 if(saved.revision!==revision)throw Error(stale);
 const at=new Date().toISOString(),record=publish(saved.value,{by,at});
 if(!await store.put(key,record,revision))throw Error(stale);
 await writeSummary(store,school,record);
 await audit(db,a,record.published.version>1?'Academic planner republished':'Academic planner published',key,at);
 return readPlanner(store,school,start);
}
// The school's summary (holidays for reports, status for the team's overview). Compare-and-set, three tries.
async function writeSummary(store,school,record){
 for(let i=0;i<3;i++){const saved=await store.get(plannerSummaryKey(school));
  if(await store.put(plannerSummaryKey(school),summaryAfterPublish(saved?.value,record),saved?saved.revision:null))return;}
}
// Every school's summary in one read (store.list), for reports and the overview.
export async function plannerSummaries(store){return store.list?await store.list(SUMMARY_PREFIX):[];}
