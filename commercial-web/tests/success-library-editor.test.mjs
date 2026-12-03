// Super Admin book editor (3 December 2026): rows ↔ letters, spreadsheet download, what changed, stale-draft guard.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseBookText,checkBookRows,applyLibraryChange,lettersToRows,letterToRow,rowsToCsv,diffLetters,missingParts,blankRow,COLUMNS,TEMPLATES} from '../lib/school-success/library.js';

const NOW='2026-12-03T10:00:00.000Z',LATER='2026-12-03T11:00:00.000Z',sa={email:'admin@example.test',isSuperAdmin:true};
const CSV='group,letter,action,words,blends,story,rhyme,activity,game,check_learn,check_find,puppet,action_video,summary_video,rhyme_video\n'+
 '1,a,Cry like a baby,apple|ant,a|A,"Anu has a red apple. // An ant is on the apple!","Anu, Anu, why do you cry? // अनु, अनु, क्यों रोती हो?",Act it,Find it,Say /a/,Read a,Anu,https://example.com/a,,\n'+
 '1,B,"Flick the ball",bat|bag,ba|ab,,,,,,,,,,\n';

test('a saved letter becomes an editable row and back, unchanged (reading and writing)', () => {
 for(const [kind,text] of [['reading',CSV],['writing',TEMPLATES.writing]]){
  const {letters}=checkBookRows(parseBookText(text,kind).rows,kind);
  const rows=lettersToRows(letters,kind);assert.deepEqual(rows.map(r=>r.line),letters.map((_,i)=>i+1));
  assert.deepEqual(checkBookRows(rows,kind),{letters,problems:[]},kind+' round trip');
 }
 const {letters}=checkBookRows(parseBookText(CSV,'reading').rows,'reading');
 const r=letterToRow(letters[0],'reading');
 assert.equal(r.words,'apple|ant');assert.equal(r.story,'Anu has a red apple.\nAn ant is on the apple!');assert.equal(r.check_learn,'Say /a/');assert.equal(r.action_video,'https://example.com/a');assert.equal(r.summary_video,'');
 assert.deepEqual(Object.keys(r),COLUMNS.reading);
 assert.deepEqual(blankRow('writing',3),{group:'3',letter:'',activity:'',check:'',big_video:'',small_video:''});
});

test('download: a spreadsheet the upload reads back the same, quotes and Hindi kept', () => {
 const {letters}=checkBookRows(parseBookText(CSV,'reading').rows,'reading');
 const csv=rowsToCsv(lettersToRows(letters,'reading'),'reading');
 assert.ok(csv.startsWith('﻿group,letter,action'),'byte-order mark for Excel, then the template headings');
 assert.match(csv,/"Anu, Anu, why do you cry\? \/\/ अनु, अनु, क्यों रोती हो\?"/);
 assert.deepEqual(checkBookRows(parseBookText(csv,'reading').rows,'reading').letters,letters);
 const tricky=[{...blankRow('reading',1),letter:'C',action:'Say "cat", then swipe',words:'cat',blends:'ca'}];
 assert.equal(checkBookRows(parseBookText(rowsToCsv(tricky,'reading'),'reading').rows,'reading').letters[0].action,'Say "cat", then swipe');
});

test('what changed between versions, and what is still empty', () => {
 const {letters:a}=checkBookRows(parseBookText(CSV,'reading').rows,'reading');
 const b=[{...a[0],words:['apple','ant','axe'],videos:{}},{...a[1],letter:'C',lo:'c'}];
 assert.deepEqual(diffLetters(a,b),[{letter:'A',lo:'a',kind:'changed',fields:['Picture words','Videos']},{letter:'C',lo:'c',kind:'added',fields:[]},{letter:'B',lo:'b',kind:'removed',fields:[]}]);
 assert.deepEqual(diffLetters(a,a),[]);
 assert.deepEqual(missingParts(a,'reading'),[{letter:'A',lo:'a',missing:['word pictures']},{letter:'B',lo:'b',missing:['story','rhyme','action video','word pictures']}]);
});

test('the editor never overwrites a draft saved after it opened', () => {
 let r=applyLibraryChange(null,{action:'create',title:'Reading Book',grade:'Nursery',kind:'reading'},{actor:sa,now:NOW});
 const id=r.book.id,rows=parseBookText(CSV,'reading').rows;
 r=applyLibraryChange(r.index,{action:'draft',id,rows,base:''},{actor:sa,now:NOW});assert.equal(r.book.draft.at,NOW);
 assert.throws(()=>applyLibraryChange(r.index,{action:'draft',id,rows,base:''},{actor:sa,now:LATER}),/^Error: 409:The draft was changed somewhere else/);
 const ok=applyLibraryChange(r.index,{action:'draft',id,rows,base:NOW},{actor:sa,now:LATER});assert.equal(ok.book.draft.at,LATER);
 // A spreadsheet upload sends no base and replaces the draft as before.
 assert.equal(applyLibraryChange(r.index,{action:'draft',id,rows},{actor:sa,now:LATER}).book.draft.at,LATER);
 // After publishing there is no draft, so an editor opened then starts from base ''.
 const pub=applyLibraryChange(ok.index,{action:'publish',id},{actor:sa,now:LATER,draft:ok.write.value});
 assert.equal(applyLibraryChange(pub.index,{action:'draft',id,rows,base:''},{actor:sa,now:LATER}).book.draft.at,LATER);
 assert.throws(()=>applyLibraryChange(pub.index,{action:'draft',id,rows,base:LATER},{actor:sa,now:LATER}),/^Error: 409:/);
});

test('wiring: Super Admin only for older versions; editor reachable from Library books; same checks as upload', () => {
 const route=readFileSync(new URL('../app/api/school-success/library/route.js',import.meta.url),'utf8');
 assert.match(route,/q\.get\('v'\)!==null\)\{[\s\S]{0,200}if\(!a\.isSuperAdmin\)throw Error\('403:/);
 const admin=readFileSync(new URL('../app/school-success/ui/library-admin.jsx',import.meta.url),'utf8');
 assert.match(admin,/editing&&isSuper&&data\)return <LibraryEditor/);
 const ed=readFileSync(new URL('../app/school-success/ui/library-editor.jsx',import.meta.url),'utf8');
 assert.match(ed,/action:'draft',id:entry\.id,rows:clean\(rows,kind,layout\),base,\.\.\.\(layout\?\{layout\}:\{\}\)\}/);
 assert.match(ed,/checkBookRows\(clean\(rows,kind,layout\),kind,layout\)/);
 assert.doesNotMatch(ed,/console\.|localStorage/);
 assert.match(ed,/;const r=keyed\(lettersToRows\(b\.letters/,'Load into editor declares its rows');
});
