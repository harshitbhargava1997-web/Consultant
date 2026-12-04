// Quality checks for a phoneme master (owner decision, 4 December 2026; docs/school-success-library-phonics.md).
// Each letter of a Reading Book is its phoneme's master record; these checks run in the editor while Super Admin
// writes it. They advise and never block a save: the owner's review decides. Pure functions: no database access.
import {customBlocks,readLayout} from './library-layout.js';

const esc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
// The word on its own (any case), also with -s or -es: "ant" is in "Two ants!" but not in "giant".
const has=(text,w)=>new RegExp('(^|[^a-z])'+esc(w.toLowerCase())+'(e?s)?([^a-z]|$)').test(text);
const SCRIPT_LINE=/^(\(|[A-Za-z][A-Za-z .'-]{0,24}:)/;

// letters: the book's checked letters in order; i: the letter to check. layout: the book's layout.
// Returns [{id, ok, label, note}] in a fixed order.
export function phonicsChecks(letters,i,layout){
 const l=letters?.[i];if(!l)return [];
 const lay=readLayout(layout,'reading'),blocks=customBlocks(lay),of=kind=>blocks.filter(b=>b.kind===kind&&!b.admin);
 const scripts=of('script').flatMap(b=>l.extra?.[b.id]||[]);
 const story=[...(l.story||[]),...scripts].join(' ').toLowerCase(),rhyme=(l.rhyme||[]).join(' ').toLowerCase();
 const words=l.words||[],out=[];
 const add=(id,ok,label,note='')=>out.push({id,ok:Boolean(ok),label,note:ok?'':note});
 add('ipa',l.ipa,'Sound written as IPA','Add the sound between slashes, for example /æ/.');
 add('story',story,'Has a story','Write the story (the Story field or the teacher script).');
 const notInStory=words.filter(w=>!has(story,w));
 add('words-story',story&&!notInStory.length,'Every picture word is in the story',story?'Not in the story: '+notInStory.join(', ')+'.':'Write the story first.');
 const notInRhyme=words.filter(w=>!has(rhyme,w));
 add('words-rhyme',rhyme&&!notInRhyme.length,'Every picture word is in the rhyme',rhyme?'Not in the rhyme: '+notInRhyme.join(', ')+'.':'Write the rhyme first.');
 const bad=scripts.filter(s=>!SCRIPT_LINE.test(s));
 if(scripts.length)add('script',!bad.length,'Every script line says who speaks','Start each line with T:, C:, P: or a name, or put an action in brackets. Check: "'+(bad[0]||'').slice(0,60)+'"');
 // Blends and word lists (for example Read with me) use only letters taught so far: this one and those before it.
 const taught=new Set(letters.slice(0,i+1).flatMap(x=>[...String(x.lo||'').toLowerCase()]));
 const read=[...(l.blends||[]),...of('words').flatMap(b=>l.extra?.[b.id]||[])];
 const untaught=read.filter(w=>[...w.toLowerCase()].some(c=>/[a-z]/.test(c)&&!taught.has(c)));
 add('taught',!untaught.length,'Blends and word lists use only letters taught so far','Uses letters not taught yet: '+untaught.slice(0,8).join(', ')+(untaught.length>8?' …':'')+'.');
 return out;
}
