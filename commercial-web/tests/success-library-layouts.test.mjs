// Book layouts: pages and blocks for every letter or lesson, and Chapter books (3 December 2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readLayout,newBlockId,newPageId,pagesFor,customBlocks,readBlockValue,pluralName,DEFAULT_LAYOUTS,LAYOUT_LIMITS} from '../lib/school-success/library-layout.js';
import {parseBookText,checkBookRows,applyLibraryChange,lettersToRows,rowsToCsv,carryPictures,bookPictures,bookGroups,columnsFor,diffLetters,TEMPLATES,publishedBooks} from '../lib/school-success/library.js';

const NOW='2026-12-03T10:00:00.000Z',sa={email:'admin@example.test',isSuperAdmin:true};
const PIC='library/lkg-reading-book/'+'a'.repeat(64)+'.webp';
// A Reading Book with an added "Read it" page: sight words, sentences and a teacher note.
const READ_IT={unit:'Group',item:'Letter',pages:[...DEFAULT_LAYOUTS.reading.pages,{id:'p_read_it',title:'Read it',blocks:[
 {id:'sight_words',kind:'words',label:'Sight words',required:true},{id:'sentences',kind:'lines',label:'Sentences'},{id:'tip',kind:'note',label:'Tip',teacher:false}]}]};
const ROW={group:'1',letter:'a',action:'Cry like a baby',words:'ant|apple',blends:'a|A'};

test('readLayout: Reading Books keep their built-in pages and blocks; unknown parts are dropped', () => {
 assert.deepEqual(readLayout(null,'reading'),DEFAULT_LAYOUTS.reading);
 assert.equal(readLayout(null,'writing'),null,'Writing Books have no layout');
 const L=readLayout({unit:'Theme',item:'Topic',pages:[{id:'p_read_it',title:'Read it',blocks:[{id:'sight_words',kind:'words',label:'Sight words'},{id:'action',kind:'text'},{id:'Bad id',kind:'text'},{id:'x',kind:'gallery'},{id:'sight_words',kind:'text'}]},{id:'evil',title:'x',blocks:[]},{id:'learn',title:'Learn it',blocks:[{id:'blends',kind:'builtin'}]}]},'reading');
 assert.equal(L.unit,'Group');assert.equal(L.item,'Letter','a Reading Book is always Group / Letter');
 assert.ok(L.pages.some(p=>p.id==='learn')&&L.pages.some(p=>p.id==='find'),'Learn and Find always there');
 const learn=L.pages.find(p=>p.id==='learn');assert.equal(learn.title,'Learn it');
 assert.deepEqual(learn.blocks.map(b=>b.id).sort(),['action','letter','words'],'a built-in block cannot move to another page; missing ones come back');
 assert.deepEqual(L.pages.find(p=>p.id==='find').blocks.map(b=>b.id).sort(),['blends','findit']);
 assert.deepEqual(L.pages.find(p=>p.id==='p_read_it').blocks.map(b=>b.id),['sight_words'],'built-in ids, bad ids, unknown kinds and repeats are dropped');
 assert.ok(!L.pages.some(p=>p.id==='evil'));
 const note=readLayout(READ_IT,'reading').pages.at(-1).blocks.find(b=>b.id==='tip');assert.equal(note.teacher,true,'a teacher note is always teacher only');
 const big={pages:Array.from({length:30},(_,i)=>({id:'p_'+i,title:'P'+i,blocks:Array.from({length:30},(_,j)=>({id:'b'+i+'_'+j,kind:'text'}))}))};
 const C=readLayout(big,'chapter');assert.equal(C.pages.length,LAYOUT_LIMITS.pages);assert.equal(C.pages[0].blocks.length,LAYOUT_LIMITS.blocks);
 assert.deepEqual(readLayout({unit:'Unit',item:'Topic',pages:[]},'chapter'),DEFAULT_LAYOUTS.chapter,'no pages → the default');
 const named=readLayout({unit:' Theme ',item:'Topic',pages:DEFAULT_LAYOUTS.chapter.pages},'chapter');assert.equal(named.unit,'Theme');assert.equal(named.item,'Topic');
});

test('ids: from the label, unique, never a built-in; plurals for labels', () => {
 const taken=new Set(['sight_words']);
 assert.equal(newBlockId('Sight words!',taken),'sight_words_2');assert.equal(newBlockId('Action',new Set()),'action_2');
 assert.equal(newBlockId('2 words',new Set()),'b_2_words');assert.equal(newBlockId('',new Set()),'block');
 assert.equal(newPageId('Read it',new Set(['p_read_it'])),'p_read_it_2');
 assert.deepEqual(['Letter','Lesson','Story','Class'].map(pluralName),['Letters','Lessons','Stories','Class']);
});

test('block values: words, lines, picture, video and text are checked', () => {
 const b=(kind,label='X')=>({id:'x',kind,label});
 assert.deepEqual(readBlockValue(b('words'),'the | is|a'),{value:['the','is','a']});
 assert.match(readBlockValue(b('words'),Array(21).fill('w').join('|')).error,/at most 20/);
 assert.deepEqual(readBlockValue(b('lines'),'I am Anu.\nI see an ant. // Yum!'),{value:['I am Anu.','I see an ant.','Yum!']});
 assert.deepEqual(readBlockValue(b('picture'),PIC),{value:PIC});assert.match(readBlockValue(b('picture'),'https://x/y.png').error,/not a Library picture/);
 assert.match(readBlockValue(b('video'),'http://x.test').error,/https/);assert.equal(readBlockValue(b('video'),'https://x.test/v').value,'https://x.test/v');
 assert.match(readBlockValue(b('text'),'x'.repeat(2001)).error,/too long/);
});

test('Reading Book with added blocks: columns, checks, round trip and pages shown', () => {
 const lay=readLayout(READ_IT,'reading');
 assert.deepEqual(columnsFor('reading',lay).slice(-3),['x_sight_words','x_sentences','x_tip']);
 assert.equal(columnsFor('writing',lay).some(c=>c.startsWith('x_')),false);
 let r=checkBookRows([{...ROW,line:2}],'reading',lay);assert.match(r.problems[0].note,/Sight words is missing for a/);
 r=checkBookRows([{...ROW,x_sight_words:'a|the',x_sentences:'I am Anu. // An ant!',line:2}],'reading',lay);assert.deepEqual(r.problems,[]);
 const L=r.letters[0];assert.deepEqual(L.extra,{sight_words:['a','the'],sentences:['I am Anu.','An ant!']});
 assert.deepEqual(pagesFor(lay,L).map(p=>p.id),['learn','find','p_read_it']);
 assert.deepEqual(pagesFor(lay,{extra:{}}).map(p=>p.id),['learn','find'],'an empty added page is not shown');
 const rows=lettersToRows(r.letters,'reading',lay);assert.equal(rows[0].x_sentences,'I am Anu.\nAn ant!');
 assert.deepEqual(checkBookRows(rows,'reading',lay).letters,r.letters,'rows → letters → rows is lossless');
 const csv=rowsToCsv(rows,'reading',lay);assert.match(csv,/x_sight_words,x_sentences,x_tip\n/);assert.match(csv,/a\|the,I am Anu\. \/\/ An ant!,/);
 assert.deepEqual(checkBookRows(parseBookText(csv,'reading',lay).rows,'reading',lay).letters,r.letters,'the downloaded sheet uploads back the same');
 // A sheet without a block's column keeps what the book has; a removed block's values go.
 const old=parseBookText('group,letter,action,words,blends\n1,a,Cry like a baby,ant|apple,a|A\n','reading',lay).rows;
 assert.equal('x_sight_words' in old[0],false);assert.equal(carryPictures(old,rows,'reading',lay)[0].x_sight_words,'a|the');
 const fewer=readLayout({...READ_IT,pages:READ_IT.pages.map(p=>p.id==='p_read_it'?{...p,blocks:p.blocks.slice(0,1)}:p)},'reading');
 assert.equal(checkBookRows(rows,'reading',fewer).letters[0].extra.sentences,undefined);
 assert.deepEqual(diffLetters([L],[{...L,extra:{sight_words:['a']}}])[0].fields,['Your own blocks']);
});

test('Chapter book: titles, unit names, template, pictures and groups', () => {
 const lay=DEFAULT_LAYOUTS.chapter;
 const p=parseBookText(TEMPLATES.chapter,'chapter',lay);assert.equal(p.error,undefined);
 const r=checkBookRows(p.rows,'chapter',lay);assert.deepEqual(r.problems,[],'the template is valid');
 assert.deepEqual(r.letters[0],{group:1,title:'My family',letter:'My family',lo:'my-family',videos:{},extra:{heading:'My family',sentences:['This is my mother.','This is my father.']}});
 assert.match(parseBookText('chapter,letter\n1,x\n','chapter',lay).error,/title/);
 assert.equal(parseBookText('Unit,Title,x_heading\n2,Our school,Our school\n','chapter',lay).rows[0].group,'2','chapter / unit / theme mean group');
 const bad=checkBookRows([{group:'1',title:'',line:2},{group:'1',title:'Home',line:3},{group:'1',title:'home',x_heading:'H',line:4},{group:'1',title:'Park',line:5}],'chapter',lay);
 assert.deepEqual(bad.problems.map(x=>x.note),['Give each lesson a title','Heading is missing for Home','home appears twice','Heading is missing for Park']);
 const unit=readLayout({...lay,unit:'Theme'},'chapter');
 assert.match(checkBookRows([{group:'x',title:'A',x_heading:'A',line:2}],'chapter',unit).problems[0].note,/^Theme must be/);
 assert.match(checkBookRows([{group:'2',title:'A',x_heading:'A',line:2},{group:'1',title:'B',x_heading:'B',line:3}],'chapter',unit).problems[0].note,/theme order \(all of Theme 1/);
 const withPic=checkBookRows([{group:'1',title:'Home',x_heading:'Home',x_picture:PIC,line:2}],'chapter',lay).letters;
 assert.deepEqual(bookPictures({kind:'chapter',layout:lay,letters:withPic}),[PIC]);
 assert.equal(bookGroups({kind:'chapter',letters:withPic})[0].letters[0].name,'Home');
});

test('saving: the layout is saved with the draft and the version; an upload keeps the previous layout', () => {
 let r=applyLibraryChange(null,{action:'create',title:'My World',grade:'UKG',kind:'chapter'},{actor:sa,now:NOW});
 const id=r.book.id,lay={...DEFAULT_LAYOUTS.chapter,unit:'Unit',item:'Topic'};
 assert.throws(()=>applyLibraryChange(r.index,{action:'draft',id,rows:[],layout:lay},{actor:sa,now:NOW}),/Add at least one topic/);
 r=applyLibraryChange(r.index,{action:'draft',id,rows:[{group:'1',title:'Home',x_heading:'Home'}],layout:lay},{actor:sa,now:NOW});
 assert.equal(r.write.value.layout.item,'Topic');assert.deepEqual(r.book.draft,{at:NOW,by:'admin@example.test',letters:1,item:'Topic'});
 const draft=r.write.value;
 // A spreadsheet without a layout keeps it, and the cells of columns the sheet does not have.
 const r2=applyLibraryChange(r.index,{action:'draft',id,rows:[{group:'1',title:'Home'}]},{actor:sa,now:NOW,previous:draft.letters,previousLayout:draft.layout});
 assert.equal(r2.write.value.layout.unit,'Unit');assert.equal(r2.write.value.letters[0].extra.heading,'Home');
 r=applyLibraryChange(r.index,{action:'publish',id},{actor:sa,now:NOW,draft});
 assert.equal(r.write.value.layout.item,'Topic');assert.equal(r.book.versions[0].item,'Topic');
 assert.equal(publishedBooks(r.index)[0].item,'Topic');
 // A posted layout is cleaned on the server.
 let w=applyLibraryChange(null,{action:'create',title:'Reading Book',grade:'LKG',kind:'reading'},{actor:sa,now:NOW});
 w=applyLibraryChange(w.index,{action:'draft',id:w.book.id,rows:[{...ROW,x_sight_words:'a'}],layout:{pages:[{id:'p_read_it',title:'<b>Read</b>',blocks:[{id:'sight_words',kind:'words',label:'Sight words',onclick:'x'}]}]}},{actor:sa,now:NOW});
 const saved=w.write.value.layout;assert.deepEqual(saved.pages.map(p=>p.id).sort(),['find','learn','p_read_it']);
 assert.equal(JSON.stringify(saved).includes('onclick'),false);assert.deepEqual(w.write.value.letters[0].extra,{sight_words:['a']});
 w=applyLibraryChange(null,{action:'create',title:'Writing',grade:'LKG',kind:'writing'},{actor:sa,now:NOW});
 w=applyLibraryChange(w.index,{action:'draft',id:w.book.id,rows:[{group:'1',letter:'a'}],layout:READ_IT},{actor:sa,now:NOW});
 assert.equal('layout' in w.write.value,false,'Writing Books never store a layout');
});

test('screens: editor has Pages · whole book and block fields; reader renders blocks; admin opens uploads in the editor', () => {
 const ed=readFileSync(new URL('../app/school-success/ui/library-editor.jsx',import.meta.url),'utf8');
 assert.match(ed,/Pages · whole book/);assert.match(ed,/function LayoutEditor\(/);
 assert.match(ed,/slot==='x'\?\{\.\.\.r,\['x_'\+word\]:key\}/,'a picture block writes its own column');
 assert.match(ed,/initialFile&&!usedFile\.current/,'an uploaded file is loaded once');
 assert.match(ed,/lettersToRows\(b\.letters,kind,lay\)/,'restoring a version restores its pages');
 const rd=readFileSync(new URL('../app/school-success/ui/library-reader.jsx',import.meta.url),'utf8');
 assert.match(rd,/lib-tonly/);assert.match(rd,/pagesFor\(lay,l\)/);
 const css=readFileSync(new URL('../app/school-success/ui/library.css',import.meta.url),'utf8');
 assert.match(css,/\.lib\.lib-proj \.lib-tonly\{display:none\}/,'teacher-only blocks are hidden on the projector');
 const admin=readFileSync(new URL('../app/school-success/ui/library-admin.jsx',import.meta.url),'utf8');
 assert.match(admin,/initialFile=\{file\}/);assert.match(admin,/f\.size>1000000/);
 assert.doesNotMatch(admin,/parseBookText|checkBookRows/,'uploads are checked in the editor only');
 for(const s of [ed,rd,admin])assert.doesNotMatch(s,/dangerouslySetInnerHTML|console\.|localStorage/);
});
