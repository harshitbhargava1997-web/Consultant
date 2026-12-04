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

export const BLOCK_KINDS={text:'Text',lines:'Lines (sentences or a story)',words:'Word list (for example sight words)',picture:'Picture',video:'Video link',note:'Teacher note',script:'Teacher script (T:, C:, P: lines)'};
export const BUILTIN={letter:['learn','Big letter and sound'],action:['learn','Action (with its picture)'],words:['learn','Picture words (with pictures)'],findit:['find','Find-it grid'],blends:['find','Blends to read']};
export const LAYOUT_LIMITS={pages:12,blocks:12,items:20,script:80,scriptLine:400};
const builtinPage=(id,title)=>({id,title,blocks:Object.entries(BUILTIN).filter(([,v])=>v[0]===id).map(([b])=>({id:b,kind:'builtin'}))});
// admin (phoneme master, 4 December 2026): a Super Admin only block. It is saved with the book but never sent to
// teachers or consultants (stripAdmin, used by the Library route), so storyboards, picture briefs and review notes can
// live in the same record. The key is only present when true, so older layouts read exactly as before.
const block=(id,kind,label,o={})=>{const {admin,...rest}=o;return {id,kind,label,help:'',required:false,teacher:false,...rest,...(admin===true?{admin:true}:{})};};
// Teacher notes, teacher scripts and Super Admin only blocks are never shown on the projector.
const teacherOnly=b=>b.kind==='note'||b.kind==='script'||b.admin===true||b.teacher===true;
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
   blocks.push(block(b.id,b.kind,text(b.label).slice(0,60)||BLOCK_KINDS[b.kind],{help:text(b.help).slice(0,200),required:b.required===true&&b.admin!==true,teacher:teacherOnly(b),admin:b.admin===true}));blockIds.add(b.id);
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
 if(b.kind==='script'){const v=String(cell||'').split(/\s*(?:\n|\/\/)\s*/).map(text).filter(Boolean);// | may appear inside a script line
  return v.length>LAYOUT_LIMITS.script?{error:b.label+': at most '+LAYOUT_LIMITS.script+' lines'}:v.some(x=>x.length>LAYOUT_LIMITS.scriptLine)?{error:b.label+': a line is too long ('+LAYOUT_LIMITS.scriptLine+' characters at most)'}:{value:v};}
 if(b.kind==='lines'){const v=lines(cell);return v.length>LAYOUT_LIMITS.items?{error:b.label+': at most '+LAYOUT_LIMITS.items+' lines'}:{value:v};}
 if(b.kind==='words'){const v=list(cell);return v.length>LAYOUT_LIMITS.items?{error:b.label+': at most '+LAYOUT_LIMITS.items+' words'}:v.some(w=>w.length>40)?{error:b.label+': a word is too long'}:{value:v};}
 const s=text(cell);
 if(b.kind==='picture')return !s||isPictureKey(s)?{value:s}:{error:b.label+' is not a Library picture. Add pictures in the editor.'};
 if(b.kind==='video'){if(!s)return {value:''};try{const u=new URL(s);if(u.protocol==='https:')return {value:u.href};}catch{}return {error:b.label+' must start with https://'};}
 return s.length>2000?{error:b.label+' is too long (2,000 characters at most)'}:{value:s};
}
export const blockCell=(b,v)=>Array.isArray(v)?v.join(b.kind==='lines'||b.kind==='script'?'\n':'|'):String(v??'');
export const filled=v=>Array.isArray(v)?v.length>0:Boolean(v);
// The pages one letter or lesson shows: a Reading Book's own pages always; added pages only when they hold something.
export const pagesFor=(layout,l)=>(layout?.pages||[]).filter(p=>p.id==='learn'||p.id==='find'||p.blocks.some(b=>b.kind!=='builtin'&&filled(l?.extra?.[b.id])));

// A book for someone who is not Super Admin: Super Admin only blocks leave the layout, and their values leave every
// letter or lesson. Used by the Library route for teachers and consultants (4 December 2026).
export function stripAdmin(book){
 const lay=book?.layout?readLayout(book.layout,book.kind):null;if(!lay)return book;
 const hidden=new Set(customBlocks(lay).filter(b=>b.admin).map(b=>b.id));if(!hidden.size)return book;
 const layout={...lay,pages:lay.pages.map(p=>({...p,blocks:p.blocks.filter(b=>!hidden.has(b.id))}))};
 const letters=(book.letters||[]).map(l=>{if(!l.extra)return l;const extra=Object.fromEntries(Object.entries(l.extra).filter(([k])=>!hidden.has(k)));const {extra:_,...rest}=l;return Object.keys(extra).length?{...rest,extra}:rest;});
 return {...book,layout,letters};
}
// The ready-made "Experiential phonics" layout (phoneme master, 4 December 2026): an Experience page before Learn
// (ELPS: the experience comes before the letter), the story as a teacher script, rhyme movements on Learn, and a
// Super Admin only page for the parts teachers never see. Adding it only adds what the book does not have yet:
// nothing is removed, renamed or moved, and blocks the book already has (by id) are left as they are.
export const PHONICS_PAGES=[
 {id:'p_experience',title:'Experience',before:'learn',blocks:[
  block('experience','note','Experience',{teacher:true,help:'What children already know, that the story starts from'}),
  block('experience_picture','picture','Experience picture',{help:'The everyday experience the story starts from'}),
  block('say_it_right','note','Say it right',{teacher:true,help:'How to say the sound, and what to avoid'}),
  block('story_script','script','Story · teacher script',{teacher:true,help:'One line each: T: teacher, C: children, P: puppet, (action)'})]},
 {id:'p_words',title:'Try it and word page',before:'p_master',blocks:[
  block('try_it','words','Try it! words',{help:'From group 2: 1 to 3 CVC words using only letters taught so far, read together with pictures'}),
  block('word_page','words','Word page (last letter of a group)',{help:'5 or 6 CVC words for the whole group, printed after this letter'})]},
 {id:'learn',blocks:[block('rhyme_moves','note','Rhyme movements',{teacher:true,help:'What the teacher and children do on each line'})]},
 {id:'p_master',title:'Phoneme master',blocks:[
  block('picture_briefs','lines','Picture briefs',{admin:true,teacher:true,help:'One picture each: what it shows and why'}),
  block('storyboard','script','Animation storyboard',{admin:true,teacher:true,help:'One line per scene field'}),
  block('resource_specs','lines','Resource specifications',{admin:true,teacher:true,help:'Objective, materials, preparation, teacher, children, assessment'}),
  block('review_notes','note','Review notes',{admin:true,teacher:true,help:'Decisions and changes asked for'})]}];
export function addPhonicsLayout(value){
 const lay=readLayout(value,'reading'),taken=new Set(lay.pages.flatMap(p=>p.blocks.map(b=>b.id))),added=[];
 const pages=lay.pages.map(p=>({...p,blocks:[...p.blocks]}));
 for(const want of PHONICS_PAGES){
  let p=pages.find(x=>x.id===want.id);
  if(!p){if(pages.length>=LAYOUT_LIMITS.pages)continue;p={id:want.id,title:want.title,blocks:[]};const j=want.before?pages.findIndex(x=>x.id===want.before):-1;if(j<0)pages.push(p);else pages.splice(j,0,p);}
  for(const b of want.blocks){if(taken.has(b.id)||p.blocks.length>=LAYOUT_LIMITS.blocks)continue;p.blocks.push({...b});taken.add(b.id);added.push(b.label);}
 }
 return {layout:readLayout({...lay,pages},'reading'),added};
}
