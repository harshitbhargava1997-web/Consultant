// Phoneme master in the Library editor (owner decision, 4 December 2026): sound (IPA), review status and the lock on
// approved letters, teacher scripts, Super Admin only blocks, the Experiential phonics pages and the quality checks.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readLayout,readBlockValue,addPhonicsLayout,stripAdmin,customBlocks,pagesFor,DEFAULT_LAYOUTS,LAYOUT_LIMITS} from '../lib/school-success/library-layout.js';
import {parseBookText,checkBookRows,applyLibraryChange,lettersToRows,rowsToCsv,carryPictures,lockedChange,diffLetters,COLUMNS} from '../lib/school-success/library.js';
import {phonicsChecks} from '../lib/school-success/library-phonics.js';
import {teachSteps,lessonPlan,lessonResources,CHAPTER_LESSON} from '../lib/school-success/library-lessons.js';

const NOW='2026-12-04T10:00:00.000Z',sa={email:'admin@example.test',isSuperAdmin:true};
const PHON=addPhonicsLayout(null).layout;
const A={group:'1',letter:'a',action:'Cry like a baby',words:'apple|ant|axe|arrow',blends:'a|A',story:'An apple, an ant, an axe and an arrow.',rhyme:'Ant, ant, apple // axe and arrow',ipa:'/æ/',status:'draft',
 x_story_script:'T: Have you ever felt sleepy after lunch?\nC: Yes!\nP: Mmm, I smell an apple! | the puppet sniffs\n(Children pinch their arm gently.)',x_say_it_right:'Short /æ/, mouth wide.',x_storyboard:'Scene 1: a classroom after lunch',x_review_notes:'Owner: one story.'};
const index=()=>({books:[{id:'nursery-reading',title:'Reading',grade:'Nursery',kind:'reading',current:0,versions:[],draft:null}]});
const save=(rows,{previous=null,layout=PHON}={})=>applyLibraryChange(index(),{action:'draft',id:'nursery-reading',rows,layout},{actor:sa,now:NOW,previous,previousLayout:layout});

test('the Experiential phonics pages: added once, before Learn, nothing removed', () => {
 const {layout,added}=addPhonicsLayout(null);
 assert.deepEqual(layout.pages.map(p=>p.id),['p_experience','learn','find','p_words','p_master'],'Experience comes before Learn (ELPS)');
 assert.equal(added.length,11);
 assert.deepEqual(layout.pages.find(p=>p.id==='p_words').blocks.map(b=>b.kind),['words','words'],'Try it and the word page are word lists (checked for letters taught)');
 assert.deepEqual(layout.pages.find(p=>p.id==='learn').blocks.map(b=>b.id),['letter','action','words','rhyme_moves']);
 assert.ok(layout.pages.find(p=>p.id==='p_master').blocks.every(b=>b.admin&&b.teacher&&!b.required),'the Phoneme master page is Super Admin only');
 assert.equal(addPhonicsLayout(layout).added.length,0,'adding again changes nothing');
 // A book with its own page and a block already called say_it_right keeps both, untouched.
 const own={pages:[...DEFAULT_LAYOUTS.reading.pages,{id:'p_read_it',title:'Read it',blocks:[{id:'say_it_right',kind:'text',label:'Mine'}]}]};
 const r=addPhonicsLayout(own);
 assert.equal(r.layout.pages.find(p=>p.id==='p_read_it').blocks[0].label,'Mine');assert.equal(r.layout.pages.find(p=>p.id==='p_read_it').blocks[0].kind,'text');
 assert.ok(!r.added.includes('Say it right'));
 const full={pages:Array.from({length:LAYOUT_LIMITS.pages},(_,i)=>({id:'p_'+i,title:'P'+i,blocks:[]}))};
 assert.ok(addPhonicsLayout(full).layout.pages.length<=LAYOUT_LIMITS.pages,'never more pages than the limit');
});

test('readLayout keeps Super Admin only and script blocks; older layouts read exactly as before', () => {
 const L=readLayout(PHON,'reading'),b=customBlocks(L);
 assert.equal(b.find(x=>x.id==='story_script').kind,'script');assert.equal(b.find(x=>x.id==='story_script').teacher,true,'a script is always teacher only');
 assert.equal(b.find(x=>x.id==='storyboard').admin,true);
 assert.ok(!('admin' in b.find(x=>x.id==='say_it_right')),'admin is only stored when true');
 const forced=readLayout({pages:[{id:'p_x',title:'X',blocks:[{id:'secret',kind:'text',label:'Secret',admin:true,required:true,teacher:false}]}]},'chapter').pages[0].blocks[0];
 assert.deepEqual([forced.admin,forced.teacher,forced.required],[true,true,false],'Super Admin only blocks are teacher only and never required');
 assert.deepEqual(readLayout(DEFAULT_LAYOUTS.chapter,'chapter'),DEFAULT_LAYOUTS.chapter);
});

test('teacher script cells: new lines or //, | kept inside a line, limits', () => {
 const b={id:'s',kind:'script',label:'Story script'};
 assert.deepEqual(readBlockValue(b,'T: Hello // C: Hi | there\n\n(clap)').value,['T: Hello','C: Hi | there','(clap)']);
 assert.match(readBlockValue(b,Array.from({length:LAYOUT_LIMITS.script+1},()=>'T: x').join('\n')).error,/at most 80 lines/);
 assert.match(readBlockValue(b,'T: '+'x'.repeat(LAYOUT_LIMITS.scriptLine)).error,/too long/);
});

test('IPA and status: checked, saved, and round-trip through the spreadsheet', () => {
 assert.ok(COLUMNS.reading.includes('ipa')&&COLUMNS.reading.includes('status'));
 const ok=checkBookRows([{...A,line:2}],'reading',PHON);assert.deepEqual(ok.problems,[]);
 const L=ok.letters[0];assert.equal(L.ipa,'/æ/');assert.equal(L.status,'draft');
 assert.deepEqual(L.extra.story_script,['T: Have you ever felt sleepy after lunch?','C: Yes!','P: Mmm, I smell an apple! | the puppet sniffs','(Children pinch their arm gently.)']);
 for(const [ipa,status,re] of [['æ','',/between slashes/],['/a b/','',/between slashes/],['/æ/','done',/draft, review or approved/],['/æ/','constructor',/draft, review or approved/]]){
  const r=checkBookRows([{...A,ipa,status,line:2}],'reading',PHON);assert.match(r.problems[0]?.note||'',re,ipa+' '+status);}
 const upper=checkBookRows([{...A,status:'Approved',line:2}],'reading',PHON);assert.equal(upper.letters[0].status,'approved');
 const empty=checkBookRows([{...A,ipa:'',status:'',line:2}],'reading',PHON).letters[0];assert.ok(!('ipa' in empty)&&!('status' in empty),'nothing stored when empty');
 const csv=rowsToCsv(lettersToRows([L],'reading',PHON),'reading',PHON),back=checkBookRows(parseBookText(csv,'reading',PHON).rows,'reading',PHON);
 assert.deepEqual(back.problems,[]);assert.deepEqual(back.letters[0],L,'a downloaded sheet uploads back to the same letter, script lines and all');
});

test('a sheet without the ipa and status columns keeps what the book has', () => {
 const before=lettersToRows(checkBookRows([{...A,line:2}],'reading',PHON).letters,'reading',PHON);
 const sheet=parseBookText('group,letter,action,words,blends\n1,a,Cry like a baby,apple|ant|axe|arrow,a|A\n','reading',PHON).rows;
 assert.ok(!('ipa' in sheet[0])&&!('status' in sheet[0]),'missing columns are left out, not emptied');
 const rows=carryPictures(sheet,before,'reading',PHON);assert.equal(rows[0].ipa,'/æ/');assert.equal(rows[0].status,'draft');
});

test('lock: the draft step refuses changes to an approved letter', () => {
 const approved=checkBookRows([{...A,status:'approved',line:2},{...A,letter:'t',words:'tap',story:'',rhyme:'',status:'',line:3}],'reading',PHON).letters;
 const rowsOf=ls=>lettersToRows(ls,'reading',PHON);
 assert.doesNotThrow(()=>save(rowsOf(approved),{previous:approved}),'unchanged');
 const edited=rowsOf(approved);edited[0].action='Pinch like an ant';
 assert.throws(()=>save(edited,{previous:approved}),/Letter A a is approved and locked\. Set its status back to Draft to change it/);
 const picture=rowsOf(approved);picture[0].x_say_it_right='Changed';
 assert.throws(()=>save(picture,{previous:approved}),/locked/,'a block value counts too');
 assert.throws(()=>save(rowsOf(approved).slice(1),{previous:approved}),/before deleting it/);
 const other=rowsOf(approved);other[1].action='Tap your head';
 assert.doesNotThrow(()=>save(other,{previous:approved}),'other letters stay editable');
 const unlock=rowsOf(approved);unlock[0].status='draft';unlock[0].action='Pinch like an ant';
 assert.doesNotThrow(()=>save(unlock,{previous:approved}),'setting it back to draft unlocks it in the same save');
 const draftNow=checkBookRows(unlock.map((r,i)=>({...r,line:i+2})),'reading',PHON).letters;
 const relock=rowsOf(draftNow);relock[0].status='approved';
 assert.doesNotThrow(()=>save(relock,{previous:draftNow}),'approving locks it from then on');
 const viaSheet=parseBookText('group,letter,action,words,blends\n1,a,Changed,apple|ant|axe|arrow,a|A\n1,t,x,tap,a|A\n','reading',PHON).rows;
 assert.throws(()=>applyLibraryChange(index(),{action:'draft',id:'nursery-reading',rows:viaSheet},{actor:sa,now:NOW,previous:approved,previousLayout:PHON}),/locked/,'a spreadsheet upload cannot change it either');
 const d=diffLetters(draftNow,checkBookRows(relock.map((r,i)=>({...r,line:i+2})),'reading',PHON).letters);
 assert.deepEqual(d[0].fields,['Review status'],'the publish summary names a status change');
});

test('stripAdmin: Super Admin only blocks never reach teachers or consultants', () => {
 const letters=checkBookRows([{...A,line:2}],'reading',PHON).letters,book={id:'b',kind:'reading',layout:PHON,letters};
 const out=stripAdmin(book),json=JSON.stringify(out);
 assert.ok(!json.includes('Scene 1')&&!json.includes('Owner: one story'),'their values are gone');
 assert.ok(!customBlocks(out.layout).some(b=>b.admin),'and so are the blocks');
 assert.deepEqual(out.letters[0].extra.story_script,letters[0].extra.story_script,'teacher blocks stay');
 assert.ok(!pagesFor(readLayout(out.layout,'reading'),out.letters[0]).some(p=>p.id==='p_master'),'the Phoneme master page does not show');
 const plain={id:'c',kind:'reading',layout:DEFAULT_LAYOUTS.reading,letters};assert.equal(stripAdmin(plain),plain,'a book without them is returned as it is');
 const w={id:'w',kind:'writing',letters:[]};assert.equal(stripAdmin(w),w);
 const route=readFileSync(new URL('../app/api/school-success/library/route.js',import.meta.url),'utf8');
 assert.match(route,/withPictures\(a\.isSuperAdmin\?saved:stripAdmin\(saved\)\)/,'the route strips them before signing pictures');
});

test('Chapter plans leave out Super Admin only blocks and pages', () => {
 const lay=readLayout({unit:'Chapter',item:'Lesson',pages:[{id:'p_page_1',title:'Page 1',blocks:[{id:'heading',kind:'text',label:'Heading'}]},{id:'p_notes',title:'Notes',blocks:[{id:'brief',kind:'lines',label:'Brief',admin:true}]}]},'chapter');
 const book={id:'c',title:'Ch',kind:'chapter',layout:lay,letters:checkBookRows([{group:'1',title:'My family',x_heading:'My family',x_brief:'Secret brief',line:2}],'chapter',lay).letters};
 const l=book.letters[0],text=JSON.stringify([teachSteps(book,l,CHAPTER_LESSON),lessonPlan(book,l,CHAPTER_LESSON),lessonResources(l,CHAPTER_LESSON,book)]);
 assert.match(text,/My family/,'the lesson is built');
 assert.ok(!text.includes('Secret brief')&&!text.includes('"Notes"'),text.slice(0,300));
});

test('quality checks: advice for each phoneme master', () => {
 const ls=checkBookRows([{...A,line:2},{...A,letter:'t',words:'tap|tin',blends:'at|ta|tan',story:'A tap.',rhyme:'Tap, tap.',ipa:'',status:'',x_story_script:'Hello there',line:3}],'reading',PHON).letters;
 const a=Object.fromEntries(phonicsChecks(ls,0,PHON).map(q=>[q.id,q]));
 assert.ok(['ipa','story','words-story','words-rhyme','script','taught'].every(k=>a[k]?.ok),JSON.stringify(a));
 const t=Object.fromEntries(phonicsChecks(ls,1,PHON).map(q=>[q.id,q]));
 assert.equal(t.ipa.ok,false);assert.match(t['words-story'].note,/tin/);assert.match(t['words-rhyme'].note,/tin/);
 assert.equal(t.script.ok,false,'a script line without a speaker');
 assert.match(t.taught.note,/tan/,'n is not taught yet');assert.doesNotMatch(t.taught.note,/\bat\b/);
 const plural=checkBookRows([{...A,story:'Two ants, two apples, axes and arrows.',x_story_script:'',line:2}],'reading',PHON).letters;
 assert.equal(phonicsChecks(plural,0,PHON).find(q=>q.id==='words-story').ok,true,'plurals count');
 const giant=checkBookRows([{...A,words:'ant',story:'A giant.',x_story_script:'',line:2}],'reading',PHON).letters;
 assert.equal(phonicsChecks(giant,0,PHON).find(q=>q.id==='words-story').ok,false,'part of another word does not');
 assert.deepEqual(phonicsChecks([],0,PHON),[]);
});
