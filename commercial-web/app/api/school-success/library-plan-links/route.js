import {withRequest,actor,failure,checkOrigin,assertSchool,database} from '@/lib/school-success/server';
import {service} from '@/lib/school-success/database';
import {configStore} from '@/lib/school-success/teacher-pin';
import {PILOT_KEY,readPilot,pilotOpen} from '@/lib/school-success/library-pilot';
import {INDEX_KEY,versionKey,readIndex,bookGroups} from '@/lib/school-success/library';
import {ALL_LESSONS,CHAPTER_LESSON,LINK_KIND,linkId,dayPlan,lessonTitle,teachSteps,MAX_DAYS,groupCheckPlan,planEdited,parseLink,unitOf} from '@/lib/school-success/library-lessons';
import {submissionPlans,appendLibraryLink,libraryLinkRows} from '@/lib/school-success/live';
export const runtime='nodejs';
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// Library-plan links (owner decisions, 2–3 December 2026; docs/school-success-library-v2.md §4). A plan made with
// "Add to plan" or "Plan whole group" is saved as an ordinary lesson plan by the existing save path; afterwards the
// teacher's app records which Library lesson it came from, as one append-only success_entries row per submission.
// "Edited" is worked out here, by comparing the saved plan's six fields with the lesson, never taken from the browser.
//   GET                         → {links}  a teacher's own links; School Success staff: ?school=… (&teacher=…)
//   POST {book, version, lesson:'read'|'write'|'group-check' (or the earlier 'learn'|'find'), letter | group,
//         submissionId, day, days, steps} → {link}
// A lesson spread over several days is one link per day: day d of n (1–3) and the step indices taught that day. The
// expected plan for that day is rebuilt here from the book, so "edited" is still decided by the server.
// No children's details are stored; the audit row records the action and the link id only.
async function teacher(a,store){
 if(a.role!=='school-teacher'||!a.name||!a.school)throw Error('403:Choose your name and enter your PIN first.');
 if(!pilotOpen(readPilot((await store.get(PILOT_KEY))?.value),a.school,a.name))throw Error('403:The Library pilot is not open for you');
 return {school:a.school,name:a.name};
}
export async function GET(req){return withRequest(req,async()=>{try{
 const a=await actor(req),q=Object.fromEntries(new URL(req.url).searchParams);
 let school,name;
 if(a.role==='school-teacher')({school,name}=await teacher(a,configStore(service())));
 else{
  if(a.role!=='admin'||a.leader)throw Error('403:School Success staff access required');
  school=typeof q.school==='string'?q.school:'';if(!school)throw Error('Choose a school.');assertSchool(a,school);name=typeof q.teacher==='string'?q.teacher:'';
 }
 // Staff without ?teacher get the whole school's links (Teacher 360° and School 360° lesson records), each with its
 // teacher, so a tag is only shown on that teacher's own lesson. Book titles come from the Library index.
 const titles=new Map(readIndex((await configStore(service()).get(INDEX_KEY))?.value).books.map(b=>[b.id,b.title]));
 const links=(await libraryLinkRows(school)).filter(r=>r.school===school).map(parseLink).filter(k=>k&&(!name||k.teacher===name))
  .map(k=>({...k,bookTitle:titles.get(k.book)||''})).map(a.role==='school-teacher'?({teacher:_t,...k})=>k:k=>k);
 return Response.json({links},{headers});
}catch(e){return failure(e);}});}
export async function POST(req){return withRequest(req,async()=>{try{
 checkOrigin(req);
 const a=await actor(req),store=configStore(service()),{school,name}=await teacher(a,store);
 let body;try{body=await req.json();}catch{throw Error('Invalid request');}
 const submissionId=String(body?.submissionId||'');if(!uuid.test(submissionId))throw Error('This plan could not be found');
 const index=readIndex((await store.get(INDEX_KEY))?.value),meta=index.books.find(b=>b.id===body.book&&b.current>0);
 if(!meta||(meta.kind!=='reading'&&meta.kind!=='chapter'))throw Error('This book is not published');
 const version=Number(body.version);
 if(!Number.isInteger(version)||!meta.versions.some(v=>v.n===version))throw Error('This version of the book is not published');
 const book=(await store.get(versionKey(meta.id,version)))?.value;if(!book)throw Error('503:This book could not be loaded. Try again.');
 let plan,title,letter='',group=0,day=1,days=1,steps=[];
 // A Chapter book's items have only the Chapter lesson; a Reading Book's letters never have it.
 if(ALL_LESSONS.includes(body.lesson)&&(body.lesson===CHAPTER_LESSON)!==(book.kind==='chapter'))throw Error('Choose a lesson');
 if(ALL_LESSONS.includes(body.lesson)){
  const l=book.letters.find(x=>x.lo===String(body.letter||'').toLowerCase());if(!l)throw Error(book.kind==='chapter'?'This lesson is not in the book':'This letter is not in the book');
  const page=bookGroups(book).flatMap(g=>g.letters).find(x=>x.lo===l.lo);
  days=body.days===undefined?1:Number(body.days);day=body.day===undefined?1:Number(body.day);
  if(!Number.isInteger(days)||days<1||days>MAX_DAYS)throw Error('Choose 1 to '+MAX_DAYS+' days');
  if(days>1){
   const all=teachSteps(book,page,body.lesson);
   steps=Array.isArray(body.steps)?[...new Set(body.steps.map(Number))].sort((a,b)=>a-b):[];
   if(!Number.isInteger(day)||day<1||day>days||!steps.length||steps.some(i=>!Number.isInteger(i)||i<0||i>=all.length))throw Error('Choose the steps for this day');
   if(day<days&&steps.some(i=>all[i].check)||day===days&&all.some((s,i)=>s.check&&!steps.includes(i)))throw Error('The check is on the last day');
  }else if(days!==1||day!==1)throw Error('Choose the days for this lesson');
  plan=dayPlan(book,page,body.lesson,{day,days,stepIdx:steps});title=lessonTitle(page,body.lesson,day,days);letter=l.lo;
 }else if(body.lesson==='group-check'){
  const g=bookGroups(book).find(x=>x.n===Number(body.group));if(!g)throw Error('This part of the book is not in the book');
  plan=groupCheckPlan(g,book);title=`${unitOf(book).unit} ${g.n} check`;group=g.n;
 }else throw Error('Choose a lesson');
 const rows=await submissionPlans({school,teacher:name,submissionId});
 if(!rows.length)throw Error('409:Save the plan first, then try again.');
 const edited=rows.some(r=>planEdited(r.lesson_reflection,plan)),now=new Date().toISOString(),id=linkId(submissionId);
 const payload={teacher:name.slice(0,160),book:meta.id,version,letter,group,lesson:body.lesson,...(days>1?{day,days,steps}:{}),title,edited,...(book.kind==='chapter'?{unit:unitOf(book).unit}:{})};
 const result=await appendLibraryLink({id,school,kind:LINK_KIND,owner:a.email,payload:JSON.stringify(payload),updated:now});
 if(!result.alreadySaved)await database().prepare('INSERT INTO portal_audit(id,actor,action,record,created) VALUES(?,?,?,?,?)').bind(crypto.randomUUID(),a.email,'library-plan-linked',id,now).run();
 const {teacher:_t,...link}=payload;
 return Response.json({link:{submissionId,...link},alreadySaved:result.alreadySaved},{headers});
}catch(e){return failure(e);}});}
