// Book layouts (owner decision, 3 December 2026; design "Customise pages · whole book"). A book's pages are data: each
// page is a list of blocks. A Reading Book keeps its built-in blocks (big letter, action, picture words, find-it grid,
// blends) on the Learn and Find and Read pages, so plans and checks keep working, and Super Admin can add pages and
// blocks around them. A Chapter book has only its own pages and names its parts (Chapter / Unit / Theme, Lesson /
// Topic). The layout is saved with the draft and every published version, so a version never changes.
// Each block Super Admin adds is one spreadsheet column, x_<block id>. Pure functions: no database access here.
const text=v=>typeof v==='string'?v.replace(/\s+/g,' ').trim():'';
const list=v=>text(v).split(/\s*[|;]\s*/).map(text).filter(Boolean);
const lines=v=>String(v||'').split(/\s*(?:\n|\/\/|\|)\s*/).map(text).filter(Boolean);
const PIC_RE=/^library\/[a-z0-9-]{1,60}\/[0-9a-f]{64}\.(webp|jpg|png)$/;
export const isPictureKey=k=>typeof k==='string'&&PIC_RE.test(k);

export const BLOCK_KINDS={text:'Text',lines:'Lines (sentences or a story)',words:'Word list (for example sight words)',picture:'Picture',video:'Video link',note:'Teacher note'};
export const BUILTIN={letter:['learn','Big letter and sound'],action:['learn','Action (with its picture)'],words:['learn','Picture words (with pictures)'],findit:['find','Find-it grid'],blends:['find','Blends to read']};
export const LAYOUT_LIMITS={pages:12,blocks:12,items:20};
const builtinPage=(id,title)=>({id,title,blocks:Object.entries(BUILTIN).filter(([,v])=>v[0]===id).map(([b])=>({id:b,kind:'builtin'}))});
const block=(id,kind,label,o={})=>({id,kind,label,help:'',required:false,teacher:false,...o});
export const DEFAULT_LAYOUTS={
 reading:{unit:'Group',item:'Letter',pages:[builtinPage('learn','Learn'),builtinPage('find','Find and Read')]},
 chapter:{unit:'Chapter',item:'Lesson',pages:[{id:'p_page_1',title:'Page 1',blocks:[block('heading','text','Heading',{required:true}),block('picture','picture','Picture'),block('sentences','lines','Sentences',{help:'One sentence on each line'})]}]}
};
export const hasLayout=kind=>Boolean(DEFAULT_LAYOUTS[kind]);
const copy=v=>JSON.parse(JSON.stringify(v));
const slugId=(s,max)=>text(s).toLowerCase().replace(/[^a-z0-9]+/g,'_').replace(/^_+|_+$/g,'').slice(0,max);
// A new block or page id from its label, unique in the book; ids never change once made, so columns stay stable.
export function newBlockId(label,taken){const b=(slugId(label,30)||'block').replace(/^(\d)/,'b_$1');let id=b,n=2;while(taken.has(id)||BUILTIN[id])id=b+'_'+n++;return id;}
export function newPageId(title,taken){const b='p_'+(slugId(title,30)||'page');let id=b,n=2;while(taken.has(id))id=b+'_'+n++;return id;}
export const pluralName=n=>/s$/i.test(n)?n:/[^aeiou]y$/i.test(n)?n.slice(0,-1)+'ies':n+'s';

// Any stored or posted layout → a safe layout for the kind (null for kinds without layouts). Unknown parts are
// dropped; a Reading Book always keeps its Learn and Find and Read pages and their built-in blocks.
export function readLayout(value,kind){
 const base=DEFAULT_LAYOUTS[kind];if(!base)return null;
 if(!value||typeof value!=='object'||!Array.isArray(value.pages))return copy(base);
 const R=kind==='reading',pages=[],pageIds=new Set(),blockIds=new Set();
 for(const p of value.pages.slice(0,LAYOUT_LIMITS.pages)){
  if(!p||typeof p.id!=='string'||pageIds.has(p.id))continue;
  const builtin=R&&(p.id==='learn'||p.id==='find');if(!builtin&&!/^p_[a-z0-9_]{1,40}$/.test(p.id))continue;
  const blocks=[];
  for(const b of Array.isArray(p.blocks)?p.blocks.slice(0,LAYOUT_LIMITS.blocks):[]){
   if(!b||typeof b.id!=='string'||blockIds.has(b.id))continue;
   if(b.kind==='builtin'){if(builtin&&BUILTIN[b.id]?.[0]===p.id){blocks.push({id:b.id,kind:'builtin'});blockIds.add(b.id);}continue;}
   if(!BLOCK_KINDS[b.kind]||BUILTIN[b.id]||!/^[a-z][a-z0-9_]{0,39}$/.test(b.id))continue;
   blocks.push(block(b.id,b.kind,text(b.label).slice(0,60)||BLOCK_KINDS[b.kind],{help:text(b.help).slice(0,200),required:b.required===true,teacher:b.kind==='note'||b.teacher===true}));blockIds.add(b.id);
  }
  pages.push({id:p.id,title:text(p.title).slice(0,40)||(builtin?base.pages.find(x=>x.id===p.id).title:'Page'),blocks});pageIds.add(p.id);
 }
 if(R)for(const bp of [...base.pages].reverse()){
  let p=pages.find(x=>x.id===bp.id);if(!p){p={...copy(bp),blocks:[]};pages.unshift(p);}
  for(const b of bp.blocks)if(!p.blocks.some(x=>x.id===b.id))p.blocks.push({...b});
 }
 if(!pages.length)return copy(base);
 const name=(v,d)=>R?d:(text(v).slice(0,24)||d);
 return {unit:name(value.unit,base.unit),item:name(value.item,base.item),pages};
}
// The blocks Super Admin added, in page order, with the page they are on.
export const customBlocks=layout=>(layout?.pages||[]).flatMap(p=>p.blocks.filter(b=>b.kind!=='builtin').map(b=>({...b,page:p.id,pageTitle:p.title})));
export const blockCol=b=>'x_'+b.id;
export const layoutColumns=layout=>customBlocks(layout).map(blockCol);
// One block's spreadsheet cell → {value} or {error}. Lists use |; lines use new lines or //.
export function readBlockValue(b,cell){
 if(b.kind==='lines'){const v=lines(cell);return v.length>LAYOUT_LIMITS.items?{error:b.label+': at most '+LAYOUT_LIMITS.items+' lines'}:{value:v};}
 if(b.kind==='words'){const v=list(cell);return v.length>LAYOUT_LIMITS.items?{error:b.label+': at most '+LAYOUT_LIMITS.items+' words'}:v.some(w=>w.length>40)?{error:b.label+': a word is too long'}:{value:v};}
 const s=text(cell);
 if(b.kind==='picture')return !s||isPictureKey(s)?{value:s}:{error:b.label+' is not a Library picture. Add pictures in the editor.'};
 if(b.kind==='video'){if(!s)return {value:''};try{const u=new URL(s);if(u.protocol==='https:')return {value:u.href};}catch{}return {error:b.label+' must start with https://'};}
 return s.length>2000?{error:b.label+' is too long (2,000 characters at most)'}:{value:s};
}
export const blockCell=(b,v)=>Array.isArray(v)?v.join(b.kind==='lines'?'\n':'|'):String(v??'');
export const filled=v=>Array.isArray(v)?v.length>0:Boolean(v);
// The pages one letter or lesson shows: a Reading Book's own pages always; added pages only when they hold something.
export const pagesFor=(layout,l)=>(layout?.pages||[]).filter(p=>p.id==='learn'||p.id==='find'||p.blocks.some(b=>b.kind!=='builtin'&&filled(l?.extra?.[b.id])));
