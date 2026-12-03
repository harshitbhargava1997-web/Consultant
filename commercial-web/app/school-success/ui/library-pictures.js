'use client';
import {successFetch} from '@/lib/school-success/client';
export {nameTarget,wordPics,wordPicsText} from '@/lib/school-success/library';
// Library pictures (owner decision, 3 December 2026). The browser shrinks a picture to at most 1000 px on its long
// side on a white background (WebP, or JPEG where the browser cannot make WebP), names it by its SHA-256 and uploads
// it straight to media storage with a short-lived link from /api/school-success/library-media (Super Admin only).
const MAX=1000;
const blobOf=(c,type,q)=>new Promise(r=>c.toBlob(r,type,q));
export async function shrink(file){
 if(!file||!/^image\//.test(file.type))throw Error('Choose a picture (JPG, PNG or WebP)');
 if(file.size>25*1024*1024)throw Error('Choose a picture under 25 MB');
 let bmp;try{bmp=await createImageBitmap(file);}catch{throw Error(file.name+' could not be opened. Save it as JPG or PNG and try again.');}
 const k=Math.min(1,MAX/Math.max(bmp.width,bmp.height)),c=document.createElement('canvas');
 c.width=Math.max(1,Math.round(bmp.width*k));c.height=Math.max(1,Math.round(bmp.height*k));
 const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(bmp,0,0,c.width,c.height);bmp.close?.();
 let b=await blobOf(c,'image/webp',.85);if(!b||b.type!=='image/webp')b=await blobOf(c,'image/jpeg',.88);
 if(!b)throw Error(file.name+' could not be prepared. Try another picture.');
 return b;
}
export async function uploadPicture(book,file){
 const blob=await shrink(file),sha=[...new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer()))].map(x=>x.toString(16).padStart(2,'0')).join('');
 const r=await successFetch('/api/school-success/library-media',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({book,type:blob.type,size:blob.size,sha})}),v=await r.json().catch(()=>({}));
 if(!r.ok)throw Error(v.error||'The picture could not be added. Try again.');
 let put;try{put=await fetch(v.url,{method:'PUT',headers:{'Content-Type':blob.type},body:blob});}catch{put=null;}
 if(!put?.ok)throw Error('The picture could not be uploaded. Check the internet connection and try again.');
 return {key:v.key,url:URL.createObjectURL(blob)};
}
