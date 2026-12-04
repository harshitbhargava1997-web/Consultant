// Library books (owner decision, 30 November 2026; docs/school-success-library-pilot.md). Books are data: Super Admin
// uploads one spreadsheet per book (one row per letter), saves it as a draft, previews it and publishes it as a
// numbered version. A published version never changes; a fix is a new version. The reader draws every page from the
// book's section template, so a new book needs no new code. Pure functions: no database access here.
import {GRADES} from './students.js';
import {isPictureKey,hasLayout,readLayout,customBlocks,layoutColumns,blockCol,readBlockValue,blockCell} from './library-layout.js';
export {isPictureKey};
export const INDEX_KEY='libraryIndex';
export const draftKey=id=>'libraryBook:'+id+':draft';
export const versionKey=(id,n)=>'libraryBook:'+id+':v'+n;
export const KINDS={reading:'Reading Book',writing:'Writing Book',chapter:'Chapter book'};
// The sections of one letter, in page order. Page numbers: letter i (from 0) starts on page 2+2i.
export const SECTIONS={reading:[['learn','Learn'],['find','Find and Read']],writing:[['big','Big letter'],['small','Small letter']],chapter:[]};// a Chapter book's pages come from its layout (library-layout.js)
export const BOOK_LIMIT=40,LETTER_LIMIT=60;
const text=v=>typeof v==='string'?v.replace(/\s+/g,' ').trim():'';
const list=v=>text(v).split(/\s*[|;]\s*/).map(text).filter(Boolean);
const lines=v=>String(v||'').split(/\s*(?:\n|\/\/|\|)\s*/).map(text).filter(Boolean);
const url=v=>{const s=text(v);if(!s)return '';try{const u=new URL(s);return u.protocol==='https:'?u.href:null;}catch{return null;}};

export const COLUMNS={
 reading:['group','letter','action','words','blends','story','rhyme','activity','game','check_learn','check_find','puppet','action_video','summary_video','rhyme_video','action_picture','story_picture','word_pictures','ipa','status'],
 writing:['group','letter','activity','check','big_video','small_video'],
 chapter:['group','title','objective','check']
};
export const TEMPLATES={
 reading:'group,letter,action,words,blends,story,rhyme,activity,game,check_learn,check_find,puppet,action_video,summary_video,rhyme_video\n2,E,"Elbows in, elbows out",bed|hen|net|leg,eb|ed|de|bed,Look! A bed. // Look! A hen.,"Elbows in, elbows out // Say /e/ with me",Do the action and say /e/ round the class,Find-it race: tap every E and e,Each child does the action and says /e/,Each child reads "bed",hen,https://example.com/e-action,,\n',
 writing:'group,letter,activity,check,big_video,small_video\n2,E,Write big E in the air then on the lines,Each child writes big E and small e,,\n',
 chapter:'group,title,objective,check,x_heading,x_picture,x_sentences\n1,My family,,,My family,,"This is my mother. // This is my father."\n'
};
// Pictures (owner decision, 3 December 2026): uploaded in the editor to the existing media storage under library/
// (never the teacher-evidence folders), named by their content hash. Spreadsheet columns hold the storage names:
// action_picture, story_picture, and word_pictures as "apple=library/…|ant=library/…". Teachers see them through
// short-lived signed links added when a book is read (route.js), only with Library access.
export const PIC_COLS=['action_picture','story_picture','word_pictures'];
// Phoneme master (owner decision, 4 December 2026; docs/school-success-library-phonics.md): each letter of a Reading
// Book is its phoneme's master record. ipa: the sound between slashes (/æ/). status: draft, review or approved. An
// approved letter is locked: a draft save that changes it is refused until its status is set back (lockedChange).
// Like pictures, a sheet without these columns keeps what the book has.
export const MASTER_COLS=['ipa','status'];
export const STATUSES={draft:'Draft',review:'Ready for review',approved:'Approved · locked'};
const IPA_RE=/^\/[^\s\/]{1,8}\/$/;
export const PICTURE_TYPES={'image/webp':'webp','image/jpeg':'jpg','image/png':'png'},PICTURE_MAX=2*1024*1024;
export function pictureKey(book,sha,type){
 if(!/^[a-z0-9-]{1,60}$/.test(String(book||'')))throw Error('This book is no longer in the Library');
 if(!PICTURE_TYPES[type])throw Error('Choose a JPG, PNG or WebP picture');
 if(!/^[0-9a-f]{64}$/.test(String(sha||'')))throw Error('The picture could not be read. Choose it again.');
 return 'library/'+book+'/'+sha+'.'+PICTURE_TYPES[type];
}
export const slug=s=>text(s).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,60);

// Spreadsheet text → {rows, error}. Quoted cells may contain commas.
// layout: the book's layout (Reading and Chapter books), whose added blocks are extra x_ columns.
export function parseBookText(raw,kind,layout){
 if(!SECTIONS[kind])return {rows:[],error:'Choose Reading Book, Writing Book or Chapter book'};
 const t=String(raw||'').replace(/^﻿/,'').replace(/\r\n?/g,'\n');
 const records=[];let row=[],cell='',q=false;
 for(let i=0;i<t.length;i++){const c=t[i];
  if(q){if(c==='"'&&t[i+1]==='"'){cell+='"';i++;}else if(c==='"')q=false;else cell+=c;continue;}
  if(c==='"'&&!cell)q=true;else if(c===','||c==='\t'){row.push(cell);cell='';}else if(c==='\n'){row.push(cell);records.push(row);row=[];cell='';}else cell+=c;}
 if(cell||row.length){row.push(cell);records.push(row);}
 const rows=records.filter(r=>r.some(c=>c.trim()));
 if(!rows.length)return {rows:[],error:'The file is empty'};
 const C=kind==='chapter',head=rows[0].map(h=>h.trim().toLowerCase().replace(/[^a-z0-9_]/g,'')).map(h=>C&&['chapter','unit','theme'].includes(h)?'group':h);
 if(!head.includes('group')||!head.includes(C?'title':'letter'))return {rows:[],error:C?'Use the headings from the template (group or chapter, title, …)':'Use the headings from the template (group, letter, …)'};
 // A sheet without the picture columns or a block's column leaves those keys out, so saving it keeps what the book has.
 const cols=columnsFor(kind,layout),keep=new Set([...PIC_COLS,...MASTER_COLS,...layoutColumns(hasLayout(kind)?layout:null)]);
 return {rows:rows.slice(1).map((r,i)=>{const o={line:i+2};cols.forEach(k=>{const j=head.indexOf(k);if(j<0&&keep.has(k))return;o[k]=j<0?'':r[j]||'';});return o;})};
}
// Rows → {letters, problems:[{line, note}]}. Every row is checked; letters keep the file's order.
export const columnsFor=(kind,layout)=>[...COLUMNS[kind],...(hasLayout(kind)&&layout?layoutColumns(layout):[])];
export function checkBookRows(rows,kind,layout){
 const problems=[],letters=[],seen=new Set(),blocks=hasLayout(kind)?customBlocks(layout):[],unit=hasLayout(kind)&&layout?.unit||'Group';
 if(rows.length>LETTER_LIMIT)return {letters:[],problems:[{line:0,note:'At most '+LETTER_LIMIT+' letters in one book'}]};
 for(const r of rows){
  const bad=note=>problems.push({line:r.line,note});
  const group=Number(text(r.group)),letter=text(r.letter);
  if(!Number.isInteger(group)||group<1||group>20){bad(unit+' must be a number from 1 to 20');continue;}
  if(kind==='chapter'){
   const title=text(r.title).slice(0,80),id=slug(title);
   if(!id){bad('Give each '+(layout?.item||'lesson').toLowerCase()+' a title');continue;}
   if(seen.has(id)){bad(title+' appears twice');continue;}seen.add(id);
   const L={group,title,letter:title,lo:id,videos:{}},err=addBlocks(L,r,blocks,title);if(err){bad(err);continue;}
   // The lesson plan's objective and check (Plan, Teach and the lesson check use them; optional).
   const objective=text(r.objective),check=text(r.check);if(objective.length>600||check.length>600){bad('The objective and the check are 600 characters at most ('+title+')');continue;}
   if(objective)L.objective=objective;if(check)L.check=check;
   letters.push(L);continue;
  }
  if(!/^[A-Za-z]$|^[A-Za-z]{2}$/.test(letter)){bad('Letter must be one letter (or a two-letter sound like "ch")');continue;}
  const id=letter.toLowerCase();if(seen.has(id)){bad('Letter '+letter+' appears twice');continue;}seen.add(id);
  const L={group,letter:letter.length===1?letter.toUpperCase():letter[0].toUpperCase()+letter.slice(1).toLowerCase(),lo:id};
  if(kind==='reading'){
   L.action=text(r.action);L.words=list(r.words);L.blends=list(r.blends);
   if(!L.action){bad('Action is missing for '+letter);continue;}
   if(L.words.length<1||L.words.length>8){bad('Give 1 to 8 picture words for '+letter+', separated by |');continue;}
   if(L.blends.length<1||L.blends.length>8){bad('Give 1 to 8 blends for '+letter+', separated by |');continue;}
   L.story=lines(r.story);L.rhyme=lines(r.rhyme);L.activity=text(r.activity);L.game=text(r.game);L.checkLearn=text(r.check_learn);L.checkFind=text(r.check_find);L.puppet=text(r.puppet);
   L.videos={action:url(r.action_video),summary:url(r.summary_video),rhyme:url(r.rhyme_video)};
   const ap=text(r.action_picture),sp=text(r.story_picture),words={};let badPic=(ap&&!isPictureKey(ap))||(sp&&!isPictureKey(sp));
   for(const e of list(r.word_pictures)){const m=e.match(/^(.+?)\s*=\s*(\S+)$/),w=m&&L.words.find(x=>x.toLowerCase()===m[1].toLowerCase());
    if(!m||!isPictureKey(m[2])){badPic=true;break;}if(w)words[w]=m[2];}// a picture for a word no longer in the list is dropped
   if(badPic){bad('A picture for '+letter+' is not a Library picture. Add pictures in the editor.');continue;}
   const P={...(ap?{action:ap}:{}),...(sp?{story:sp}:{}),...(Object.keys(words).length?{words}:{})};if(Object.keys(P).length)L.pictures=P;
   const ipa=text(r.ipa),status=text(r.status).toLowerCase();
   if(ipa&&!IPA_RE.test(ipa)){bad('Write the sound for '+letter+' between slashes, for example /æ/');continue;}
   if(status&&!Object.hasOwn(STATUSES,status)){bad('Status for '+letter+' must be draft, review or approved');continue;}
   if(ipa)L.ipa=ipa;if(status)L.status=status;
   const err=addBlocks(L,r,blocks,letter);if(err){bad(err);continue;}
  }else{
   L.activity=text(r.activity);L.check=text(r.check);L.videos={big:url(r.big_video),small:url(r.small_video)};
  }
  const badUrl=Object.entries(L.videos).find(([,v])=>v===null);
  if(badUrl){bad('The '+badUrl[0]+' video link must start with https://');continue;}
  for(const k of Object.keys(L.videos))if(!L.videos[k])delete L.videos[k];
  if([...Object.values(L)].some(v=>typeof v==='string'&&v.length>2000)){bad('A cell is too long (2,000 characters at most)');continue;}
  letters.push(L);
 }
 const order=letters.map(l=>l.group);
 if(order.some((g,i)=>i&&g<order[i-1]))problems.push({line:0,note:unit==='Group'?'Keep the rows in group order (all of Group 1, then Group 2, …)':'Keep the rows in '+unit.toLowerCase()+' order (all of '+unit+' 1, then '+unit+' 2, …)'});
 return {letters,problems};
}
// The values of the blocks Super Admin added (L.extra, only filled ones). Returns a problem note or ''.
function addBlocks(L,r,blocks,name){
 const extra={};
 for(const b of blocks){const {value,error}=readBlockValue(b,r[blockCol(b)]);if(error)return error+' ('+name+')';
  if(Array.isArray(value)?value.length:value)extra[b.id]=value;else if(b.required)return b.label+' is missing for '+name;}
 if(Object.keys(extra).length)L.extra=extra;return '';
}
// The groups of a book, each with its letters and their first page number. name: "A a", or a Chapter book's title.
export function bookGroups(book){
 const C=book?.kind==='chapter',groups=[];(book?.letters||[]).forEach((l,i)=>{let g=groups.find(x=>x.n===l.group);if(!g){g={n:l.group,letters:[]};groups.push(g);}g.letters.push({...l,i,page:2+2*i,name:C?l.title:l.letter+' '+l.lo});});
 return groups;
}
export function readIndex(value){
 const books=Array.isArray(value?.books)?value.books.filter(b=>b&&typeof b.id==='string'&&SECTIONS[b.kind]):[];
 return {books:books.map(b=>({id:b.id,title:text(b.title),grade:text(b.grade),kind:b.kind,current:Number.isInteger(b.current)?b.current:0,versions:Array.isArray(b.versions)?b.versions:[],draft:b.draft||null}))};
}
// One Super Admin change to the index. Returns {index, write:{key,value}|null, audit, book}.
// create {title, grade, kind}; draft {id, rows} (checked; nothing saved when a row has a problem); publish {id, draft}.
// previous / previousLayout: the letters and layout of the draft (or else the published version) before this change.
// A draft without a layout (a spreadsheet upload) keeps the previous layout.
export function applyLibraryChange(prev,input,{actor,now,draft,previous,previousLayout}){
 if(!actor?.isSuperAdmin)throw Error('403:Only Super Admin publishes Library books');
 const index=readIndex(prev),books=index.books.map(b=>({...b}));
 if(input?.action==='create'){
  const title=text(input.title),grade=text(input.grade),kind=input.kind;
  if(!title||title.length>80)throw Error('Give the book a title (80 characters at most)');
  if(!GRADES.includes(grade))throw Error('Choose a class for the book');
  if(!SECTIONS[kind])throw Error('Choose Reading Book, Writing Book or Chapter book');
  const id=slug(grade+' '+title);if(!id)throw Error('Give the book a title');
  if(books.some(b=>b.id===id))throw Error('A book called '+title+' already exists for '+grade);
  if(books.length>=BOOK_LIMIT)throw Error('At most '+BOOK_LIMIT+' books');
  const book={id,title,grade,kind,current:0,versions:[],draft:null,createdAt:now};
  return {index:{books:[...books,book]},write:null,audit:'library-book-created',book};
 }
 const book=books.find(b=>b.id===input?.id);if(!book)throw Error('This book is no longer in the Library');
 if(input.action==='draft'){
  // base (the editor, 3 December 2026): the index's draft.at when the editor opened ('' when there was no draft). A draft saved since then (another tab, an upload) is never overwritten silently.
  if(typeof input.base==='string'&&input.base!==(book.draft?.at||''))throw Error('409:The draft was changed somewhere else (another tab or a spreadsheet upload) after you opened the editor. Download your work as a spreadsheet, then reopen the editor.');
  const layout=hasLayout(book.kind)?readLayout(input.layout!==undefined?input.layout:previousLayout,book.kind):null;
  const rows=carryPictures(Array.isArray(input.rows)?input.rows:[],lettersToRows(previous||[],book.kind,readLayout(previousLayout,book.kind)),book.kind,layout);
  const {letters,problems}=checkBookRows(rows,book.kind,layout);
  if(problems.length)throw Error((problems[0].line?'Row '+problems[0].line+': ':'')+problems[0].note);
  const locked=lockedChange(previous,letters);if(locked)throw Error(locked);
  if(!letters.length)throw Error(book.kind==='chapter'?'Add at least one '+layout.item.toLowerCase():'Add at least one letter');
  book.draft={at:now,by:actor.email||'',letters:letters.length,...(layout?{item:layout.item}:{})};
  return {index:{books},write:{key:draftKey(book.id),value:{id:book.id,title:book.title,grade:book.grade,kind:book.kind,letters,...(layout?{layout}:{}),savedAt:now}},audit:'library-draft-saved',book};
 }
 if(input.action==='publish'){
  if(!book.draft||!draft?.letters?.length)throw Error('Save a draft before publishing');
  const n=(book.versions.at(-1)?.n||0)+1;
  book.versions=[...book.versions,{n,at:now,by:actor.email||'',letters:draft.letters.length,...(draft.layout?.item?{item:draft.layout.item}:{})}];book.current=n;book.draft=null;
  return {index:{books},write:{key:versionKey(book.id,n),value:{...draft,version:n,publishedAt:now}},audit:'library-published',book};
 }
 throw Error('Choose create, draft or publish');
}
// The books a teacher sees: published ones, newest version, grade order.
export const publishedBooks=index=>readIndex(index).books.filter(b=>b.current>0).map(b=>({id:b.id,title:b.title,grade:b.grade,kind:b.kind,version:b.current,letters:b.versions.find(v=>v.n===b.current)?.letters||0,item:b.versions.find(v=>v.n===b.current)?.item||(b.kind==='chapter'?'Lesson':'Letter')})).sort((a,b)=>GRADES.indexOf(a.grade)-GRADES.indexOf(b.grade)||(a.kind===b.kind?0:a.kind==='reading'?-1:1)||a.title.localeCompare(b.title));

// Super Admin book editor (owner decision, 3 December 2026): the editor edits spreadsheet rows, so a book saved from
// the editor and one uploaded as a spreadsheet are checked by the same checkBookRows and saved by the same draft step.
const LIST_COLS=new Set(['words','blends']),LINE_COLS=new Set(['story','rhyme']);
const FROM={check_learn:'checkLearn',check_find:'checkFind'};
// One saved letter → one editable row (lists joined with |, story and rhyme lines with new lines).
export function letterToRow(L,kind,layout){
 const o={};for(const k of COLUMNS[kind]){
  if(k==='group')o[k]=String(L.group??'');else if(k==='letter')o[k]=L.letter||'';else if(k==='title')o[k]=L.title||'';
  else if(k.endsWith('_video'))o[k]=L.videos?.[k.slice(0,-6)]||'';
  else if(k==='action_picture'||k==='story_picture')o[k]=L.pictures?.[k.slice(0,-8)]||'';
  else if(k==='word_pictures')o[k]=Object.entries(L.pictures?.words||{}).map(([w,p])=>w+'='+p).join('|');
  else if(LIST_COLS.has(k))o[k]=(L[k]||[]).join('|');else if(LINE_COLS.has(k))o[k]=(L[k]||[]).join('\n');
  else o[k]=L[FROM[k]||k]??'';}
 if(hasLayout(kind))for(const b of customBlocks(layout))o[blockCol(b)]=blockCell(b,L.extra?.[b.id]);
 return o;
}
export const lettersToRows=(letters,kind,layout)=>(letters||[]).map((L,i)=>({...letterToRow(L,kind,layout),line:i+1}));
export const blankRow=(kind,group=1,layout)=>({...Object.fromEntries(columnsFor(kind,layout).map(k=>[k,''])),group:String(group)});
// Rows → spreadsheet text in the template's columns. Starts with a byte-order mark so Excel opens Hindi correctly.
export function rowsToCsv(rows,kind,layout){
 const added=customBlocks(hasLayout(kind)?layout:null),lineCols=new Set([...LINE_COLS,...added.filter(b=>b.kind==='lines').map(blockCol)]),scriptCols=new Set(added.filter(b=>b.kind==='script').map(blockCol)),cols=columnsFor(kind,layout);
 const cell=v=>{const s=String(v??'');return /[",\n\t]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;};
 const scriptLines=v=>String(v||'').split(/\s*(?:\n|\/\/)\s*/).map(text).filter(Boolean);
 const out=rows.map(r=>cols.map(k=>cell(lineCols.has(k)?lines(r[k]).join(' // '):scriptCols.has(k)?scriptLines(r[k]).join(' // '):r[k])).join(','));
 return '\ufeff'+[cols.join(','),...out].join('\n')+'\n';
}
export const FIELD_LABELS={ipa:'Sound (IPA)',status:'Review status',group:'Group',letter:'Letter',action:'Action',words:'Picture words',blends:'Blends',story:'Story',rhyme:'Rhyme',activity:'Activity',game:'Game',checkLearn:'Learn check',checkFind:'Find and Read check',puppet:'Puppet',check:'Check',objective:'Objective',videos:'Videos',pictures:'Pictures',title:'Title',extra:'Your own blocks'};
// What changed between two versions of a book's letters: [{letter, lo, kind:'added'|'removed'|'changed', fields}].
export function diffLetters(before,after){
 const prev=new Map((before||[]).map(l=>[l.lo,l])),next=new Set((after||[]).map(l=>l.lo)),out=[];
 for(const l of after||[]){const p=prev.get(l.lo);
  if(!p){out.push({letter:l.letter,lo:l.lo,kind:'added',fields:[]});continue;}// letter: a Chapter book's title
  const fields=Object.keys(FIELD_LABELS).filter(k=>JSON.stringify(p[k]??null)!==JSON.stringify(l[k]??null)).map(k=>FIELD_LABELS[k]);
  if(fields.length)out.push({letter:l.letter,lo:l.lo,kind:'changed',fields});}
 for(const p of before||[])if(!next.has(p.lo))out.push({letter:p.letter,lo:p.lo,kind:'removed',fields:[]});
 return out;
}
// Optional parts still empty, for the publish summary (publishing is allowed anyway).
export function missingParts(letters,kind){
 return (letters||[]).map(l=>({letter:l.letter,lo:l.lo,missing:kind==='chapter'?[]:kind==='reading'?[!l.story?.length&&'story',!l.rhyme?.length&&'rhyme',!l.videos?.action&&'action video',!Object.keys(l.pictures?.words||{}).length&&'word pictures'].filter(Boolean):[!l.check&&'check'].filter(Boolean)})).filter(x=>x.missing.length);
}
// Rows from a sheet without the picture columns or a block's column keep those cells from oldRows (matched by letter,
// or a Chapter book's title).
export function carryPictures(rows,oldRows,kind,layout){
 const cols=[...(kind==='reading'?[...PIC_COLS,...MASTER_COLS]:[]),...(hasLayout(kind)?layoutColumns(layout):[])];if(!cols.length)return rows;
 const id=r=>kind==='chapter'?slug(r.title):text(r.letter).toLowerCase(),old=new Map((oldRows||[]).map(r=>[id(r),r]));
 return rows.map(r=>cols.every(k=>k in r)?r:{...Object.fromEntries(cols.map(k=>[k,old.get(id(r))?.[k]||''])),...r});
}
// Every picture a book uses, once.
export const bookPictures=book=>{const pics=customBlocks(readLayout(book?.layout,book?.kind)).filter(b=>b.kind==='picture').map(b=>b.id);
 return [...new Set((book?.letters||[]).flatMap(l=>[l.pictures?.action,l.pictures?.story,...Object.values(l.pictures?.words||{}),...pics.map(id=>l.extra?.[id])]).filter(isPictureKey))];};
// Bulk picture upload: "apple.png" → {word:'apple'}; "a-action.jpg", "A_story.png", "action a.webp" → {letter:'a', slot:'action'|'story'}.
export function nameTarget(name){
 const base=String(name||'').replace(/\.[a-z0-9]{2,5}$/i,'').toLowerCase().replace(/[-_\s]+/g,' ').trim();
 let m=base.match(/^([a-z]{1,2}) (action|story)$/);if(m)return {letter:m[1],slot:m[2]};
 m=base.match(/^(action|story) ([a-z]{1,2})$/);if(m)return {letter:m[2],slot:m[1]};
 return base?{word:base}:null;
}
export const wordPics=r=>Object.fromEntries(String(r?.word_pictures||'').split(/\s*[|;]\s*/).map(e=>e.match(/^(.+?)\s*=\s*(\S+)$/)).filter(Boolean).map(m=>[m[1].toLowerCase(),m[2]]));
export const wordPicsText=m=>Object.entries(m).filter(([,k])=>k).map(([w,k])=>w+'='+k).join('|');

// An approved letter is locked (phoneme master, 4 December 2026). Returns why a draft save is refused, or ''.
// before: the letters of the draft (or else the published version) before this save. A locked letter may only have
// its status changed (to draft or review, which unlocks it); it cannot be edited or deleted while approved.
const stable=v=>Array.isArray(v)?'['+v.map(stable).join(',')+']':v&&typeof v==='object'?'{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+stable(v[k])).join(',')+'}':JSON.stringify(v??null);
export function lockedChange(before,after){
 const next=new Map((after||[]).map(l=>[l.lo,l]));
 for(const p of before||[]){if(p.status!=='approved')continue;const n=next.get(p.lo),name=p.letter+' '+p.lo;
  if(!n)return 'Letter '+name+' is approved and locked. Set its status back to Draft before deleting it.';
  if(n.status!=='approved')continue;
  const {status:_a,...x}=p,{status:_b,...y}=n;
  if(stable(x)!==stable(y))return 'Letter '+name+' is approved and locked. Set its status back to Draft to change it.';}
 return '';
}
