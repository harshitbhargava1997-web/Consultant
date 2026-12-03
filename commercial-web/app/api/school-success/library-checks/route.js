import {withRequest,actor,failure,checkOrigin,assertSchool,database} from '@/lib/school-success/server';
import {service} from '@/lib/school-success/database';
import {configStore} from '@/lib/school-success/teacher-pin';
import {PILOT_KEY,readPilot,pilotOpen} from '@/lib/school-success/library-pilot';
import {INDEX_KEY,versionKey,readIndex,bookGroups} from '@/lib/school-success/library';
import {studentsKey,readStudents,classLabel} from '@/lib/school-success/students';
import {checksKey,readChecks,applyCheck} from '@/lib/school-success/library-checks';
export const runtime='nodejs';
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
// Library letter checks, group checks and re-checks (owner decision, 30 November 2026). One record per school,
// class and book. Teachers in the Library pilot check their school's children; consultants and Super Admin can read
// and check their schools. School leaders do not use this yet. Children's names never go into the audit log.
//   GET  ?book=…&classes=1          → {classes}            classes of the book's grade that have children
//   GET  ?book=…&cls=LKG A[&school] → {students, checks}
//   POST {book, cls, kind:'letter'|'group'|'recheck', …[, school]}
async function context(req,q){
 const a=await actor(req),store=configStore(service());
 let school,by;
 if(a.role==='school-teacher'){
  if(!a.name||!a.school)throw Error('403:Choose your name and enter your PIN first.');
  if(!pilotOpen(readPilot((await store.get(PILOT_KEY))?.value),a.school,a.name))throw Error('403:The Library pilot is not open for you');
  school=a.school;by={name:a.name.slice(0,160),role:'Teacher'};
 }else{
  if(a.role!=='admin'||a.leader)throw Error('403:Library checks are for teachers in the pilot and School Success staff');
  school=typeof q.school==='string'?q.school:'';assertSchool(a,school);by={name:String(a.name||'School Success').slice(0,160),role:a.isSuperAdmin?'Super Admin':'Consultant'};
 }
 const id=typeof q.book==='string'?q.book:'',index=readIndex((await store.get(INDEX_KEY))?.value),meta=index.books.find(b=>b.id===id&&b.current>0);
 if(!meta)throw Error('This book is not published');
 // Checks belong to a Reading Book (letters) or a Chapter book (lessons and unit checks; 3 December 2026).
 if(meta.kind!=='reading'&&meta.kind!=='chapter')throw Error('Checks belong to the Reading Book or a Chapter book');
 const book=(await store.get(versionKey(id,meta.current)))?.value;if(!book)throw Error('503:This book could not be loaded. Try again.');
 const students=readStudents((await store.get(studentsKey(school)))?.value).students.filter(s=>!s.archived&&s.grade===meta.grade);
 return {a,store,school,by,book,meta,students};
}
const inClass=(students,cls)=>students.filter(s=>classLabel(s)===cls).sort((x,y)=>x.roll.localeCompare(y.roll,undefined,{numeric:true}));
export async function GET(req){return withRequest(req,async()=>{try{
 const q=Object.fromEntries(new URL(req.url).searchParams),{store,school,students}=await context(req,q);
 if(q.classes)return Response.json({classes:[...new Set(students.map(classLabel))].sort()},{headers});
 const cls=typeof q.cls==='string'?q.cls:'',kids=inClass(students,cls);
 if(!kids.length)return Response.json({students:[],checks:readChecks(null)},{headers});
 return Response.json({students:kids.map(s=>({id:s.id,roll:s.roll,name:s.name})),checks:readChecks((await store.get(checksKey(school,cls,q.book)))?.value)},{headers});
}catch(e){return failure(e);}});}
export async function POST(req){return withRequest(req,async()=>{try{
 checkOrigin(req);
 const body=await req.json(),{a,store,school,by,book,students}=await context(req,body||{});
 const cls=typeof body.cls==='string'?body.cls:'',kids=inClass(students,cls);
 const group=bookGroups(book).find(g=>g.n===Number(body.group)),key=checksKey(school,cls,body.book);
 for(let i=0;i<3;i++){
  const saved=await store.get(key),now=new Date().toISOString();
  const chapter=book.kind==='chapter';
  const {record,audit}=applyCheck(saved?.value,body,{studentIds:kids.map(s=>s.id),groupLetters:group?group.letters.map(l=>l.lo):[],by,now,chapter});
  if(body.kind==='letter'&&!book.letters.some(l=>l.lo===String(body.letter).toLowerCase()))throw Error(chapter?'This lesson is not in the book':'This letter is not in the book');
  if(body.kind!=='letter'&&!group)throw Error(chapter?'This part of the book is not in the book':'This group is not in the book');
  if(!await store.put(key,record,saved?saved.revision:null))continue;
  await database().prepare('INSERT INTO portal_audit(id,actor,action,record,created) VALUES(?,?,?,?,?)').bind(crypto.randomUUID(),a.email,audit,key,now).run();
  return Response.json({checks:readChecks(record)},{headers});
 }
 throw Error('409:Someone else saved checks for this class just now. Try again.');
}catch(e){return failure(e);}});}
