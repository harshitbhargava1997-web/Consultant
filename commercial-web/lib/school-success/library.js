// Library books (owner decision, 30 November 2026; docs/school-success-library-pilot.md). Books are data: Super Admin
// uploads one spreadsheet per book (one row per letter), saves it as a draft, previews it and publishes it as a
// numbered version. A published version never changes; a fix is a new version. The reader draws every page from the
// book's section template, so a new book needs no new code. Pure functions: no database access here.
import {GRADES} from './students.js';
export const INDEX_KEY='libraryIndex';
export const draftKey=id=>'libraryBook:'+id+':draft';
export const versionKey=(id,n)=>'libraryBook:'+id+':v'+n;
export const KINDS={reading:'Reading Book',writing:'Writing Book'};
// The sections of one letter, in page order. Page numbers: letter i (from 0) starts on page 2+2i.
export const SECTIONS={reading:[['learn','Learn'],['find','Find and Read']],writing:[['big','Big letter'],['small','Small letter']]};
export const BOOK_LIMIT=40,LETTER_LIMIT=60;
const text=v=>typeof v==='string'?v.replace(/\s+/g,' ').trim():'';
const list=v=>text(v).split(/\s*[|;]\s*/).map(text).filter(Boolean);
const lines=v=>String(v||'').split(/\s*(?:\n|\/\/|\|)\s*/).map(text).filter(Boolean);
const url=v=>{const s=text(v);if(!s)return '';try{const u=new URL(s);return u.protocol==='https:'?u.href:null;}catch{return null;}};

export const COLUMNS={
 reading:['group','letter','action','words','blends','story','rhyme','activity','game','check_learn','check_find','puppet','action_video','summary_video','rhyme_video'],
 writing:['group','letter','activity','check','big_video','small_video']
};
export const TEMPLATES={
 reading:'group,letter,action,words,blends,story,rhyme,activity,game,check_learn,check_find,puppet,action_video,summary_video,rhyme_video\n2,E,"Elbows in, elbows out",bed|hen|net|leg,eb|ed|de|bed,Look! A bed. // Look! A hen.,"Elbows in, elbows out // Say /e/ with me",Do the action and say /e/ round the class,Find-it race: tap every E and e,Each child does the action and says /e/,Each child reads "bed",hen,https://example.com/e-action,,\n',
 writing:'group,letter,activity,check,big_video,small_video\n2,E,Write big E in the air then on the lines,Each child writes big E and small e,,\n'
};
export const slug=s=>text(s).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,60);

// Spreadsheet text → {rows, error}. Quoted cells may contain commas.
export function parseBookText(raw,kind){
 if(!SECTIONS[kind])return {rows:[],error:'Choose Reading Book or Writing Book'};
 const t=String(raw||'').replace(/^﻿/,'').replace(/\r\n?/g,'\n');
 const records=[];let row=[],cell='',q=false;
 for(let i=0;i<t.length;i++){const c=t[i];
  if(q){if(c==='"'&&t[i+1]==='"'){cell+='"';i++;}else if(c==='"')q=false;else cell+=c;continue;}
  if(c==='"'&&!cell)q=true;else if(c===','||c==='\t'){row.push(cell);cell='';}else if(c==='\n'){row.push(cell);records.push(row);row=[];cell='';}else cell+=c;}
 if(cell||row.length){row.push(cell);records.push(row);}
 const rows=records.filter(r=>r.some(c=>c.trim()));
 if(!rows.length)return {rows:[],error:'The file is empty'};
 const head=rows[0].map(h=>h.trim().toLowerCase().replace(/[^a-z_]/g,''));
 if(!head.includes('group')||!head.includes('letter'))return {rows:[],error:'Use the headings from the template (group, letter, …)'};
 return {rows:rows.slice(1).map((r,i)=>{const o={line:i+2};COLUMNS[kind].forEach(k=>{const j=head.indexOf(k);o[k]=j<0?'':r[j]||'';});return o;})};
}
// Rows → {letters, problems:[{line, note}]}. Every row is checked; letters keep the file's order.
export function checkBookRows(rows,kind){
 const problems=[],letters=[],seen=new Set();
 if(rows.length>LETTER_LIMIT)return {letters:[],problems:[{line:0,note:'At most '+LETTER_LIMIT+' letters in one book'}]};
 for(const r of rows){
  const bad=note=>problems.push({line:r.line,note});
  const group=Number(text(r.group)),letter=text(r.letter);
  if(!Number.isInteger(group)||group<1||group>20){bad('Group must be a number from 1 to 20');continue;}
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
 if(order.some((g,i)=>i&&g<order[i-1]))problems.push({line:0,note:'Keep the rows in group order (all of Group 1, then Group 2, …)'});
 return {letters,problems};
}
// The groups of a book, each with its letters and their first page number.
export function bookGroups(book){
 const groups=[];(book?.letters||[]).forEach((l,i)=>{let g=groups.find(x=>x.n===l.group);if(!g){g={n:l.group,letters:[]};groups.push(g);}g.letters.push({...l,i,page:2+2*i});});
 return groups;
}
export function readIndex(value){
 const books=Array.isArray(value?.books)?value.books.filter(b=>b&&typeof b.id==='string'&&SECTIONS[b.kind]):[];
 return {books:books.map(b=>({id:b.id,title:text(b.title),grade:text(b.grade),kind:b.kind,current:Number.isInteger(b.current)?b.current:0,versions:Array.isArray(b.versions)?b.versions:[],draft:b.draft||null}))};
}
// One Super Admin change to the index. Returns {index, write:{key,value}|null, audit, book}.
// create {title, grade, kind}; draft {id, rows} (checked; nothing saved when a row has a problem); publish {id, draft}.
export function applyLibraryChange(prev,input,{actor,now,draft}){
 if(!actor?.isSuperAdmin)throw Error('403:Only Super Admin publishes Library books');
 const index=readIndex(prev),books=index.books.map(b=>({...b}));
 if(input?.action==='create'){
  const title=text(input.title),grade=text(input.grade),kind=input.kind;
  if(!title||title.length>80)throw Error('Give the book a title (80 characters at most)');
  if(!GRADES.includes(grade))throw Error('Choose a class for the book');
  if(!SECTIONS[kind])throw Error('Choose Reading Book or Writing Book');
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
  const rows=Array.isArray(input.rows)?input.rows:[];
  const {letters,problems}=checkBookRows(rows,book.kind);
  if(problems.length)throw Error((problems[0].line?'Row '+problems[0].line+': ':'')+problems[0].note);
  if(!letters.length)throw Error('Add at least one letter');
  book.draft={at:now,by:actor.email||'',letters:letters.length};
  return {index:{books},write:{key:draftKey(book.id),value:{id:book.id,title:book.title,grade:book.grade,kind:book.kind,letters,savedAt:now}},audit:'library-draft-saved',book};
 }
 if(input.action==='publish'){
  if(!book.draft||!draft?.letters?.length)throw Error('Save a draft before publishing');
  const n=(book.versions.at(-1)?.n||0)+1;
  book.versions=[...book.versions,{n,at:now,by:actor.email||'',letters:draft.letters.length}];book.current=n;book.draft=null;
  return {index:{books},write:{key:versionKey(book.id,n),value:{...draft,version:n,publishedAt:now}},audit:'library-published',book};
 }
 throw Error('Choose create, draft or publish');
}
// The books a teacher sees: published ones, newest version, grade order.
export const publishedBooks=index=>readIndex(index).books.filter(b=>b.current>0).map(b=>({id:b.id,title:b.title,grade:b.grade,kind:b.kind,version:b.current,letters:b.versions.find(v=>v.n===b.current)?.letters||0})).sort((a,b)=>GRADES.indexOf(a.grade)-GRADES.indexOf(b.grade)||(a.kind===b.kind?0:a.kind==='reading'?-1:1)||a.title.localeCompare(b.title));

// Super Admin book editor (owner decision, 3 December 2026): the editor edits spreadsheet rows, so a book saved from
// the editor and one uploaded as a spreadsheet are checked by the same checkBookRows and saved by the same draft step.
const LIST_COLS=new Set(['words','blends']),LINE_COLS=new Set(['story','rhyme']);
const FROM={check_learn:'checkLearn',check_find:'checkFind'};
// One saved letter → one editable row (lists joined with |, story and rhyme lines with new lines).
export function letterToRow(L,kind){
 const o={};for(const k of COLUMNS[kind]){
  if(k==='group')o[k]=String(L.group??'');else if(k==='letter')o[k]=L.letter||'';
  else if(k.endsWith('_video'))o[k]=L.videos?.[k.slice(0,-6)]||'';
  else if(LIST_COLS.has(k))o[k]=(L[k]||[]).join('|');else if(LINE_COLS.has(k))o[k]=(L[k]||[]).join('\n');
  else o[k]=L[FROM[k]||k]??'';}
 return o;
}
export const lettersToRows=(letters,kind)=>(letters||[]).map((L,i)=>({...letterToRow(L,kind),line:i+1}));
export const blankRow=(kind,group=1)=>({...Object.fromEntries(COLUMNS[kind].map(k=>[k,''])),group:String(group)});
// Rows → spreadsheet text in the template's columns. Starts with a byte-order mark so Excel opens Hindi correctly.
export function rowsToCsv(rows,kind){
 const cell=v=>{const s=String(v??'');return /[",\n\t]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;};
 const out=rows.map(r=>COLUMNS[kind].map(k=>cell(LINE_COLS.has(k)?lines(r[k]).join(' // '):r[k])).join(','));
 return '\ufeff'+[COLUMNS[kind].join(','),...out].join('\n')+'\n';
}
export const FIELD_LABELS={group:'Group',letter:'Letter',action:'Action',words:'Picture words',blends:'Blends',story:'Story',rhyme:'Rhyme',activity:'Activity',game:'Game',checkLearn:'Learn check',checkFind:'Find and Read check',puppet:'Puppet',check:'Check',videos:'Videos'};
// What changed between two versions of a book's letters: [{letter, lo, kind:'added'|'removed'|'changed', fields}].
export function diffLetters(before,after){
 const prev=new Map((before||[]).map(l=>[l.lo,l])),next=new Set((after||[]).map(l=>l.lo)),out=[];
 for(const l of after||[]){const p=prev.get(l.lo);
  if(!p){out.push({letter:l.letter,lo:l.lo,kind:'added',fields:[]});continue;}
  const fields=Object.keys(FIELD_LABELS).filter(k=>JSON.stringify(p[k]??null)!==JSON.stringify(l[k]??null)).map(k=>FIELD_LABELS[k]);
  if(fields.length)out.push({letter:l.letter,lo:l.lo,kind:'changed',fields});}
 for(const p of before||[])if(!next.has(p.lo))out.push({letter:p.letter,lo:p.lo,kind:'removed',fields:[]});
 return out;
}
// Optional parts still empty, for the publish summary (publishing is allowed anyway).
export function missingParts(letters,kind){
 return (letters||[]).map(l=>({letter:l.letter,lo:l.lo,missing:kind==='reading'?[!l.story?.length&&'story',!l.rhyme?.length&&'rhyme',!l.videos?.action&&'action video'].filter(Boolean):[!l.check&&'check'].filter(Boolean)})).filter(x=>x.missing.length);
}
