import {withRequest,actor,failure,assertConsultant} from '@/lib/school-success/server';
import {service,checked} from '@/lib/school-success/database';
import {PILOT_KEY,readPilot} from '@/lib/school-success/library-pilot';
import {INDEX_KEY,versionKey,readIndex,bookGroups} from '@/lib/school-success/library';
import {readStudents,classLabel} from '@/lib/school-success/students';
import {readChecks} from '@/lib/school-success/library-checks';
export const runtime='nodejs';
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
// Student 360° (owner decision, 30 November 2026): the Library checks of every pilot class the caller may see.
// Super Admin: every school; consultants: their schools. Read only. (Principals and coordinators use the Leader app;
// a Student 360° view there is a later step.)
//   GET → {classes:[{school, cls, book:{id,title,grade,groups:[{n,letters}]}, students:[{id,roll,name}], checks}]}
const parse=v=>{try{return JSON.parse(v);}catch{return null;}};
export async function GET(req){return withRequest(req,async()=>{try{
 const a=await actor(req);
 if(a.role!=='admin')throw Error('403:School Success staff access required');
 assertConsultant(a);
 const allowed=a.allowedSchools?new Set(a.allowedSchools):null,may=s=>!allowed||allowed.has(s);
 const db=service(),q=()=>db.from('success_config').select('key,value');
 const rows=(await Promise.all([checked(q().in('key',[INDEX_KEY,PILOT_KEY])),checked(q().like('key','students:%')),checked(q().like('key','libraryChecks:%'))])).flat();
 const byKey=new Map(rows.map(r=>[r.key,parse(r.value)]));
 const index=readIndex(byKey.get(INDEX_KEY)),pilot=readPilot(byKey.get(PILOT_KEY));
 const books=index.books.filter(b=>b.kind==='reading'&&b.current>0);
 const content=books.length?await checked(db.from('success_config').select('key,value').in('key',books.map(b=>versionKey(b.id,b.current)))):[];
 const shapes=new Map(books.map(b=>{const v=parse(content.find(r=>r.key===versionKey(b.id,b.current))?.value);return [b.id,v?{id:b.id,title:b.title,grade:b.grade,groups:bookGroups(v).map(g=>({n:g.n,letters:g.letters.map(l=>l.lo)}))}:null];}).filter(([,v])=>v));
 const checks=new Map();
 for(const [k,v] of byKey)if(k.startsWith('libraryChecks:')){const id=parse(k.slice(14));if(Array.isArray(id)&&id.length===3&&may(id[0]))checks.set(JSON.stringify(id),readChecks(v));}
 const classes=[];
 for(const [k,v] of byKey){
  if(!k.startsWith('students:'))continue;
  const school=parse(k.slice(9))?.[0];if(typeof school!=='string'||!may(school))continue;
  const kids=readStudents(v).students.filter(s=>!s.archived);
  for(const book of shapes.values())for(const cls of [...new Set(kids.filter(s=>s.grade===book.grade).map(classLabel))].sort()){
   const key=JSON.stringify([school,cls,book.id]);
   if(!pilot.schools[school]?.on&&!checks.has(key))continue;
   classes.push({school,cls,book,pilot:Boolean(pilot.schools[school]?.on),students:kids.filter(s=>classLabel(s)===cls).sort((x,y)=>x.roll.localeCompare(y.roll,undefined,{numeric:true})).map(s=>({id:s.id,roll:s.roll,name:s.name})),checks:checks.get(key)||{letters:{},groups:{}}});
  }
 }
 return Response.json({classes},{headers});
}catch(e){return failure(e);}});}
