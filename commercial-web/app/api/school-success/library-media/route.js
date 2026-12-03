import {withRequest,actor,failure,checkOrigin,database} from '@/lib/school-success/server';
import {service} from '@/lib/school-success/database';
import {configStore} from '@/lib/school-success/teacher-pin';
import {env} from '@/lib/school-success/environment';
import {loadR2Config} from '@/lib/school-success/r2-evidence';
import {presignUpload} from '@/lib/school-success/r2-upload';
import {INDEX_KEY,readIndex,pictureKey,PICTURE_MAX} from '@/lib/school-success/library';
export const runtime='nodejs';
// Library pictures (owner decision, 3 December 2026). Super Admin only: POST {book, type, size, sha} → a 15-minute
// signed upload link for library/<book>/<sha>.<ext> in the existing media storage. The browser shrinks the picture
// first and names it by its SHA-256, so the same picture is stored once. Nothing is logged about the file or link.
export async function POST(req){return withRequest(req,async()=>{try{
 checkOrigin(req);
 const a=await actor(req);if(a.role!=='admin'||a.leader||!a.isSuperAdmin)throw Error('403:Only Super Admin adds Library pictures');
 const body=await req.json().catch(()=>({}));
 if(!Number.isSafeInteger(body?.size)||body.size<=0||body.size>PICTURE_MAX)throw Error('Choose a picture under 2 MB');
 const index=readIndex((await configStore(service()).get(INDEX_KEY))?.value);
 if(!index.books.some(b=>b.id===body.book))throw Error('This book is no longer in the Library');
 const key=pictureKey(body.book,body.sha,body.type),config=await loadR2Config(env,database());
 return Response.json({url:await presignUpload(config,key,body.type),key},{headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
}catch(e){return failure(e);}});}
