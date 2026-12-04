import {withRequest,actor,failure,checkOrigin,database} from '@/lib/school-success/server';
import {service} from '@/lib/school-success/database';
import {configStore} from '@/lib/school-success/teacher-pin';
import {PILOT_KEY,readPilot,pilotOpen} from '@/lib/school-success/library-pilot';
import {INDEX_KEY,draftKey,versionKey,readIndex,applyLibraryChange,publishedBooks,bookPictures} from '@/lib/school-success/library';
import {stripAdmin} from '@/lib/school-success/library-layout';
import {env} from '@/lib/school-success/environment';
import {loadR2Config} from '@/lib/school-success/r2-evidence';
import {presignDownload} from '@/lib/school-success/r2-upload';
export const runtime='nodejs';
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
// Library (owner decision, 30 November 2026; docs/school-success-library-pilot.md).
//   GET               → {open, books}   teachers: only when the Library pilot is on for them; consultants and
//                                       Super Admin: always (read only for consultants); Super Admin also gets {index}
//   GET ?book=id      → {book}          the current published version (Super Admin: &draft=1 for the draft, &v=n for
//                                       an older version to restore into the editor)
//   POST {action:'create'|'draft'|'publish', …} → Super Admin only (the editor sends draft with base and layout: see library.js)
// School leaders do not use the Library. Super Admin only blocks (phoneme master, 4 December 2026) are taken out of
// the published book for everyone else, before pictures are signed, so their text and pictures never leave the server.
// The book's pictures as short-lived signed links (12 hours), only for a reader who was allowed the book. Without media
// storage the book still opens, without pictures.
async function withPictures(book){
 const keys=bookPictures(book);if(!keys.length)return book;
 try{const config=await loadR2Config(env,database()),pics={};for(const k of keys)pics[k]=await presignDownload(config,k,43200);return {...book,pics};}
 catch{return book;}
}
async function reader(req){
 const a=await actor(req),store=configStore(service());
 if(a.role==='school-teacher'){
  if(!a.name||!a.school)throw Error('403:Choose your name and enter your PIN first.');
  const pilot=readPilot((await store.get(PILOT_KEY))?.value);
  return {a,store,open:pilotOpen(pilot,a.school,a.name)};
 }
 if(a.role!=='admin'||a.leader)throw Error('403:The Library is for teachers in the pilot and School Success staff');
 return {a,store,open:true};
}
export async function GET(req){return withRequest(req,async()=>{try{
 const {a,store,open}=await reader(req),q=new URL(req.url).searchParams,id=q.get('book');
 if(!open)return Response.json({open:false,books:[]},{headers});
 const index=readIndex((await store.get(INDEX_KEY))?.value);
 if(id===null)return Response.json({open:true,books:publishedBooks(index),...(a.isSuperAdmin?{index}:{})},{headers});
 const book=index.books.find(b=>b.id===id);if(!book)throw Error('This book is not in the Library');
 if(q.get('draft')==='1'){
  if(!a.isSuperAdmin)throw Error('403:Only Super Admin previews drafts');
  const draft=(await store.get(draftKey(id)))?.value;if(!draft)throw Error('This book has no draft');
  return Response.json({book:await withPictures({...draft,version:0,draft:true})},{headers});
 }
 if(q.get('v')!==null){
  // An older published version, for Super Admin to restore into the editor (3 December 2026).
  if(!a.isSuperAdmin)throw Error('403:Only Super Admin opens older versions');
  const n=Number(q.get('v'));if(!book.versions.some(v=>v.n===n))throw Error('This version is not in the Library');
  const old=(await store.get(versionKey(id,n)))?.value;if(!old)throw Error('503:This version could not be loaded. Try again.');
  return Response.json({book:await withPictures(old)},{headers});
 }
 if(!book.current)throw Error('This book is not published yet');
 const saved=(await store.get(versionKey(id,book.current)))?.value;if(!saved)throw Error('503:This book could not be loaded. Try again.');
 return Response.json({book:await withPictures(a.isSuperAdmin?saved:stripAdmin(saved))},{headers});
}catch(e){return failure(e);}});}
export async function POST(req){return withRequest(req,async()=>{try{
 checkOrigin(req);
 const {a,store}=await reader(req),body=await req.json();
 if(!a.isSuperAdmin)throw Error('403:Only Super Admin publishes Library books');
 for(let i=0;i<3;i++){
  const saved=await store.get(INDEX_KEY),now=new Date().toISOString();
  const draft=body?.action==='publish'&&typeof body.id==='string'?(await store.get(draftKey(body.id)))?.value:null;
  // Pictures are kept when a spreadsheet without picture columns is uploaded: the draft step needs the letters before.
  // The same for the layout when the upload sends none.
  let before=null;
  if(body?.action==='draft'&&typeof body.id==='string'){const b=readIndex(saved?.value).books.find(x=>x.id===body.id);
   before=b?.draft?(await store.get(draftKey(b.id)))?.value:b?.current?(await store.get(versionKey(b.id,b.current)))?.value:null;}
  const {index,write,audit,book}=applyLibraryChange(saved?.value,body,{actor:a,now,draft,previous:before?.letters||null,previousLayout:before?.layout});
  // The book's content is written first; the index only points at it once it exists.
  if(write&&!await store.put(write.key,write.value,write.key===draftKey(book.id)?((await store.get(write.key))?.revision??null):null))throw Error('409:This version already exists. Refresh and try again.');
  if(!await store.put(INDEX_KEY,index,saved?saved.revision:null))continue;
  await database().prepare('INSERT INTO portal_audit(id,actor,action,record,created) VALUES(?,?,?,?,?)').bind(crypto.randomUUID(),a.email,audit,'library:'+book.id,now).run();
  return Response.json({index,book},{headers});
 }
 throw Error('409:Someone else changed the Library just now. Try again.');
}catch(e){return failure(e);}});}
