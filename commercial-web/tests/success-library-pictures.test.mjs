// Library pictures (3 December 2026): storage names, spreadsheet columns, keeping pictures through uploads, links.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseBookText,checkBookRows,applyLibraryChange,lettersToRows,rowsToCsv,carryPictures,bookPictures,pictureKey,isPictureKey,nameTarget,wordPics,wordPicsText,diffLetters,TEMPLATES} from '../lib/school-success/library.js';

const NOW='2026-12-03T10:00:00.000Z',sa={email:'admin@example.test',isSuperAdmin:true};
const h=c=>c.repeat(64),K=c=>'library/nursery-reading-book/'+h(c)+'.webp';
const HEAD='group,letter,action,words,blends,action_picture,story_picture,word_pictures\n';

test('storage names: only library/<book>/<sha>.<ext> from an allowed picture type', () => {
 assert.equal(pictureKey('nursery-reading-book',h('a'),'image/webp'),K('a'));
 assert.equal(pictureKey('b',h('0'),'image/jpeg'),'library/b/'+h('0')+'.jpg');
 assert.throws(()=>pictureKey('b',h('a'),'image/gif'),/JPG, PNG or WebP/);
 assert.throws(()=>pictureKey('../x',h('a'),'image/png'),/no longer/);
 assert.throws(()=>pictureKey('b','abc','image/png'),/could not be read/);
 assert.ok(isPictureKey(K('f')));
 for(const bad of ['library/x/'+h('a')+'.svg','evidence/x/'+h('a')+'.png','library/x/../'+h('a')+'.png','https://example.com/a.png'])assert.ok(!isPictureKey(bad),bad);
});

test('picture columns: checked, word pictures follow the word list, round trip through the download', () => {
 const csv=HEAD+`1,a,Cry like a baby,apple|ant,a|A,${K('1')},${K('2')},"Apple=${K('3')}|axe=${K('4')}"\n1,b,Flick,bat,ba,,,\n`;
 const {letters,problems}=checkBookRows(parseBookText(csv,'reading').rows,'reading');
 assert.deepEqual(problems,[]);
 assert.deepEqual(letters[0].pictures,{action:K('1'),story:K('2'),words:{apple:K('3')}},'axe is not a picture word, so its picture is dropped');
 assert.equal('pictures' in letters[1],false,'no pictures: no field');
 const back=checkBookRows(parseBookText(rowsToCsv(lettersToRows(letters,'reading'),'reading'),'reading').rows,'reading').letters;
 assert.deepEqual(back,letters);
 for(const bad of [`1,a,x,apple,a,https://example.com/a.png,,\n`,`1,a,x,apple,a,,,apple=evil\n`]){
  assert.match(checkBookRows(parseBookText(HEAD+bad,'reading').rows,'reading').problems[0].note,/not a Library picture/);}
 assert.deepEqual(bookPictures({letters}),[K('1'),K('2'),K('3')]);
 assert.deepEqual(diffLetters(letters,[{...letters[0],pictures:{action:K('1')}},letters[1]]),[{letter:'A',lo:'a',kind:'changed',fields:['Pictures']}]);
});

test('a spreadsheet without picture columns keeps the pictures; with empty columns it removes them', () => {
 const before=checkBookRows(parseBookText(HEAD+`1,a,x,apple,a,${K('1')},,apple=${K('3')}\n`,'reading').rows,'reading').letters;
 const plain=parseBookText(TEMPLATES.reading.replace('2,E','1,A'),'reading').rows;
 assert.equal('action_picture' in plain[0],false);
 const kept=carryPictures(plain,lettersToRows(before,'reading'),'reading');
 assert.equal(kept[0].action_picture,K('1'));
 let r=applyLibraryChange(null,{action:'create',title:'Reading Book',grade:'Nursery',kind:'reading'},{actor:sa,now:NOW});
 const id=r.book.id;
 const withWord=parseBookText('group,letter,action,words,blends\n1,A,x,apple|ant,a\n','reading').rows;
 r=applyLibraryChange(r.index,{action:'draft',id,rows:withWord},{actor:sa,now:NOW,previous:before});
 assert.deepEqual(r.write.value.letters[0].pictures,{action:K('1'),words:{apple:K('3')}});
 const cleared=parseBookText(HEAD+'1,A,x,apple,a,,,\n','reading').rows;
 r=applyLibraryChange(r.index,{action:'draft',id,rows:cleared},{actor:sa,now:NOW,previous:before});
 assert.equal('pictures' in r.write.value.letters[0],false);
 assert.deepEqual(carryPictures(plain,[],'writing'),plain);
});

test('bulk file names and word picture text', () => {
 assert.deepEqual(nameTarget('Apple.PNG'),{word:'apple'});
 assert.deepEqual(nameTarget('ice_cream.jpg'),{word:'ice cream'});
 assert.deepEqual(nameTarget('A-action.jpg'),{letter:'a',slot:'action'});
 assert.deepEqual(nameTarget('story ch.webp'),{letter:'ch',slot:'story'});
 assert.equal(nameTarget('.png'),null);
 assert.deepEqual(wordPics({word_pictures:'Apple='+K('1')+'|ant='+K('2')}),{apple:K('1'),ant:K('2')});
 assert.equal(wordPicsText({apple:K('1'),ant:''}),'apple='+K('1'));
});

test('wiring: Super Admin uploads; every book read signs its pictures; nothing logged', () => {
 const media=readFileSync(new URL('../app/api/school-success/library-media/route.js',import.meta.url),'utf8');
 assert.match(media,/checkOrigin\(req\)/);assert.match(media,/!a\.isSuperAdmin\)throw Error\('403:/);
 assert.match(media,/pictureKey\(body\.book,body\.sha,body\.type\)/);assert.match(media,/PICTURE_MAX/);
 const route=readFileSync(new URL('../app/api/school-success/library/route.js',import.meta.url),'utf8');
 assert.equal((route.match(/book:await withPictures\(/g)||[]).length,3,'draft, older version and published version');
 assert.match(route,/presignDownload\(config,k,43200\)/);
 assert.match(route,/applyLibraryChange\(saved\?\.value,body,\{actor:a,now,draft,previous:before\?\.letters\|\|null,previousLayout:before\?\.layout\}\)/);
 for(const f of [media,route,readFileSync(new URL('../app/school-success/ui/library-pictures.js',import.meta.url),'utf8')])assert.doesNotMatch(f,/console\./);
});
