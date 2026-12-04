// Print book and Simple mode (owner decision, 4 December 2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {printBookHtml,printSound,findGrid} from '../lib/school-success/library-print.js';
import {addPhonicsLayout} from '../lib/school-success/library-layout.js';

const A={group:1,letter:'A',lo:'a',ipa:'/æ/',action:'Cry like a baby: Rub your eyes',words:['apple','ant','axe','arrow','alligator'],blends:['a','A'],story:['Chiti story'],rhyme:['Little ant'],extra:{story_script:['T: secret script'],experience:'Sleepy after lunch'}};
const B={group:1,letter:'B',lo:'b',ipa:'/b/',action:'Flick the ball',words:['bat','bus'],blends:['ba','ab'],activity:'Hide <b> cards',pictures:{words:{bat:'library/x/'+'a'.repeat(64)+'.webp'}}};
const C={group:1,letter:'C',lo:'c',ipa:'/k/',action:'Angry cat',words:['cat'],blends:['cab']};
const book={title:'My Reading Book',grade:'Nursery',kind:'reading',letters:[A,B,C],pics:{['library/x/'+'a'.repeat(64)+'.webp']:'https://signed.example/bat.webp?sig=1'}};

test('print sound: plain letters from the IPA, else the letter (for parents)', () => {
 assert.equal(printSound(A),'/a/');assert.equal(printSound(C),'/k/');assert.equal(printSound({lo:'sh',ipa:'/ʃ/'}),'/sh/');assert.equal(printSound({lo:'d'}),'/d/');
});

test('the print book: a cover, then Learn and Find and Read for each letter, only the print parts', () => {
 const h=printBookHtml(book);
 assert.equal((h.match(/<section class="pg/g)||[]).length,9,'cover + A: 2 pages, B and C: 3 pages');assert.match(h,/Mix and Read · B b/);
 assert.match(h,/Group 1: a b c/);assert.match(h,/says \/a\//);assert.match(h,/says \/k\//);assert.doesNotMatch(h,/æ/,'parents see /a/, not the IPA');
 assert.match(h,/Page 2[\s\S]*Page 3[\s\S]*Page 4/);
 assert.doesNotMatch(h,/secret script|Chiti story|Little ant|Sleepy after lunch/,'story, rhyme and experience stay in the app');
 assert.doesNotMatch(h,/alligator/,'only the first four picture words are printed');
 assert.match(h,/Hide &lt;b&gt; cards/,'text is escaped');
 assert.match(h,/src="https:\/\/signed\.example\/bat\.webp\?sig=1"/,'pictures come from the signed links');
 assert.match(h,/Slide the sounds together/,'B has blends to read');assert.match(h,/Vowel first[\s\S]*Consonant first/,'VC and CV blends');assert.match(h,/Action and read: do the action and say \/a\//,'A has none: letter rows instead');
 assert.match(h,/Portal code G1-B-M/);
});

test('one letter only (the editor preview), and auto print', () => {
 const one=printBookHtml(book,{only:'b'});assert.equal((one.match(/<section class="pg/g)||[]).length,3);assert.doesNotMatch(one,/class="pg cover"/);
 assert.doesNotMatch(printBookHtml(book),/window\.onload/);assert.match(printBookHtml(book,{auto:true}),/print\(\)/);
});

test('find-it grid: 12 letters with the letter and its look-alikes', () => {
 const g=findGrid(B,1);assert.equal(g.length,12);assert.ok(g.filter(c=>c.toLowerCase()==='b').length>=4);assert.ok(g.includes('d'));
});

test('Simple mode: needs the Experiential phonics sections, and labels print and app parts', async () => {
 const src=readFileSync(new URL('../app/school-success/ui/library-simple.jsx',import.meta.url),'utf8');
 for(const t of ['Experience','Story','Sound and action','Picture words','Rhyme','Find and Read'])assert.ok(src.includes(`title="${t}"`),t);
 assert.equal((src.match(/ print>/g)||[]).length,3,'three steps are Print + App');
 const ids=addPhonicsLayout(null).layout.pages.flatMap(p=>p.blocks.map(b=>b.id));
 for(const id of ['experience','experience_picture','say_it_right','story_script','rhyme_moves'])assert.ok(ids.includes(id),id);
});
