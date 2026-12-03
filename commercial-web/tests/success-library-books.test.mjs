// Library books: spreadsheet → draft → published versions; teacher access through the pilot (30 November 2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseBookText,checkBookRows,applyLibraryChange,publishedBooks,bookGroups,draftKey,versionKey,TEMPLATES,slug} from '../lib/school-success/library.js';

const NOW='2026-11-30T10:00:00.000Z',sa={email:'admin@example.test',isSuperAdmin:true};
const CSV='group,letter,action,words,blends,story,rhyme,activity,game,check_learn,check_find,puppet,action_video,summary_video,rhyme_video\n'+
 '1,a,Arm action,ant|axe|arm,a|A,"Look, an ant! // The ant says /a/",,,,,,,https://example.com/a,,\n'+
 '2,E,"Elbows in, elbows out",bed|hen,eb|ed,,,Do the action,Find-it race,Say /e/,Read "bed",hen,,,\n';

test('spreadsheet: quoted commas, lists and story lines; every row checked', () => {
 const {rows}=parseBookText(CSV,'reading');assert.equal(rows.length,2);assert.equal(rows[1].action,'Elbows in, elbows out');
 const {letters,problems}=checkBookRows(rows,'reading');assert.deepEqual(problems,[]);
 assert.deepEqual(letters[0],{group:1,letter:'A',lo:'a',action:'Arm action',words:['ant','axe','arm'],blends:['a','A'],story:['Look, an ant!','The ant says /a/'],rhyme:[],activity:'',game:'',checkLearn:'',checkFind:'',puppet:'',videos:{action:'https://example.com/a'}});
 assert.equal(letters[1].checkFind,'Read "bed"');assert.equal(letters[1].puppet,'hen');
 const bad=parseBookText('group,letter,action,words,blends,action_video\nx,E,a,b,c,\n1,EE1,a,b,c,\n1,E,,b,c,\n1,F,a,,c,\n1,G,a,b,c,http://x\n1,H,a,b,c,\n1,h,a,b,c,\n','reading').rows;
 assert.deepEqual(checkBookRows(bad,'reading').problems.map(p=>p.note.split(' ')[0]),['Group','Letter','Action','Give','The','Letter']);
 assert.match(checkBookRows(parseBookText('group,letter,action,words,blends\n2,E,a,b,c\n1,A,a,b,c\n','reading').rows,'reading').problems[0].note,/group order/);
 assert.match(parseBookText('a,b\n1,2','reading').error,/headings/);assert.match(parseBookText('','writing').error,/empty/);
 for(const k of ['reading','writing'])assert.deepEqual(checkBookRows(parseBookText(TEMPLATES[k],k).rows,k).problems,[],'template '+k+' is valid');
 assert.deepEqual(bookGroups({letters:checkBookRows(rows,'reading').letters}).map(g=>[g.n,g.letters.map(l=>l.page)]),[[1,[2]],[2,[4]]]);
});

test('create → draft → publish: Super Admin only, versions never change, draft cleared', () => {
 assert.throws(()=>applyLibraryChange(null,{action:'create',title:'Reading Book',grade:'LKG',kind:'reading'},{actor:{isSuperAdmin:false},now:NOW}),/^Error: 403:/);
 assert.throws(()=>applyLibraryChange(null,{action:'create',title:'Reading Book',grade:'Grade 9',kind:'reading'},{actor:sa,now:NOW}),/Choose a class/);
 let r=applyLibraryChange(null,{action:'create',title:'Reading Book',grade:'LKG',kind:'reading'},{actor:sa,now:NOW});
 assert.equal(r.book.id,'lkg-reading-book');assert.equal(r.write,null);assert.equal(slug(' LKG  Reading/Book '),'lkg-reading-book');
 assert.throws(()=>applyLibraryChange(r.index,{action:'create',title:'reading book',grade:'LKG',kind:'reading'},{actor:sa,now:NOW}),/already exists/);
 assert.throws(()=>applyLibraryChange(r.index,{action:'publish',id:'lkg-reading-book'},{actor:sa,now:NOW,draft:null}),/Save a draft/);
 const rows=parseBookText(CSV,'reading').rows;
 assert.throws(()=>applyLibraryChange(r.index,{action:'draft',id:'lkg-reading-book',rows:[{...rows[0],words:''}]},{actor:sa,now:NOW}),/Row 2: Give 1 to 8 picture words/);
 r=applyLibraryChange(r.index,{action:'draft',id:'lkg-reading-book',rows},{actor:sa,now:NOW});
 assert.equal(r.write.key,draftKey('lkg-reading-book'));assert.equal(r.write.value.letters.length,2);assert.deepEqual(r.book.draft,{at:NOW,by:'admin@example.test',letters:2,item:'Letter'});
 assert.deepEqual(publishedBooks(r.index),[],'a draft is not visible to teachers');
 const draft=r.write.value;
 r=applyLibraryChange(r.index,{action:'publish',id:'lkg-reading-book'},{actor:sa,now:NOW,draft});
 assert.equal(r.write.key,versionKey('lkg-reading-book',1));assert.equal(r.write.value.version,1);assert.equal(r.book.draft,null);assert.equal(r.book.current,1);
 assert.deepEqual(publishedBooks(r.index),[{id:'lkg-reading-book',title:'Reading Book',grade:'LKG',kind:'reading',version:1,letters:2,item:'Letter'}]);
 r=applyLibraryChange(r.index,{action:'draft',id:'lkg-reading-book',rows:rows.slice(0,1)},{actor:sa,now:NOW});
 r=applyLibraryChange(r.index,{action:'publish',id:'lkg-reading-book'},{actor:sa,now:NOW,draft:r.write.value});
 assert.equal(r.write.key,versionKey('lkg-reading-book',2));assert.deepEqual(r.book.versions.map(v=>[v.n,v.letters]),[[1,2],[2,1]]);
});

test('routes and screens: pilot gate for teachers, Super Admin publishing, insert-only versions, Library tab', () => {
 const route=readFileSync(new URL('../app/api/school-success/library/route.js',import.meta.url),'utf8');
 assert.match(route,/open:pilotOpen\(pilot,a\.school,a\.name\)/);assert.match(route,/if\(!open\)return Response\.json\(\{open:false,books:\[\]\}/);
 assert.match(route,/if\(a\.role!=='admin'\|\|a\.leader\)throw/);assert.match(route,/if\(!a\.isSuperAdmin\)throw Error\('403:Only Super Admin previews drafts'\)/);
 assert.match(route,/if\(!a\.isSuperAdmin\)throw Error\('403:Only Super Admin publishes Library books'\)/);
 assert.match(route,/write\.key===draftKey\(book\.id\)\?\(\(await store\.get\(write\.key\)\)\?\.revision\?\?null\):null/,'a published version is insert-only');
 const portal=readFileSync(new URL('../app/school-success/ui/teacher-portal.jsx',import.meta.url),'utf8');
 assert.match(portal,/library=\{libraryOpen\}/);assert.match(portal,/mode === 'library' && libraryOpen && <LibraryReader/);
 const reader=readFileSync(new URL('../app/school-success/ui/library-reader.jsx',import.meta.url),'utf8');
 assert.match(reader,/if\(page&&proj\)return <div className="lib lib-proj"[^]*?<PageBody[^]*?<div className="lib-pbar">/);
 assert.doesNotMatch(reader.match(/if\(page&&proj\)return[^\n]*/)[0],/lib-strip/,'the projector never draws the teacher strip');
});
