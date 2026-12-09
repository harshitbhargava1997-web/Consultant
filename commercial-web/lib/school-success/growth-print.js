// School Growth 360° → Promote → Print (phase 3, 9 December 2026): the checks and suggested lines for printable
// admissions material. Pure and small, so the screen can use it without loading the PDF code; the drawing is in
// growth-print-pdf.js. Content comes only from the school's facts card, the chosen campaign and season, and the few lines
// the user types. Nothing is invented: an empty fact is left out. No family's or student's details are ever used.
// English only for now: the PDF font has no Devanagari.
import {playbook} from './growth-playbooks.js';

export const TEMPLATES={
 poster:{label:'Poster (A4)',hint:'For notice boards, shops and the school gate.'},
 flyer:{label:'Flyer (A5)',hint:'To hand out. Prints two on one A4 sheet if you choose.'},
 cards:{label:'QR cards (8 per A4)',hint:'Small cards to hand out at stalls and events: cut along the dashed lines.'}};
export const THEMES={
 green:{label:'Green',main:'#2b6d55',dark:'#1f5240',soft:'#e8f1ea',accent:'#f2b705'},
 blue:{label:'Blue',main:'#1f5fa8',dark:'#174a83',soft:'#e7effa',accent:'#f29f05'},
 maroon:{label:'Maroon',main:'#8a2433',dark:'#6b1a27',soft:'#f8eaed',accent:'#e3b23c'},
 navy:{label:'Navy',main:'#1d2b53',dark:'#141e3b',soft:'#e8ebf4',accent:'#e8643c'}};
export const LIMITS={headline:60,subline:120,point:60,points:4,cta:60};

const clean=s=>String(s??'').replace(/\s+/g,' ').trim();
const nice=d=>{if(!d)return '';const [y,m,dd]=d.split('-').map(Number);return new Date(Date.UTC(y,m-1,dd)).toLocaleDateString('en-IN',{day:'numeric',month:'short',timeZone:'UTC'});};
// Characters the PDF font cannot draw (Devanagari and other Indian scripts, emoji).
export const unprintable=s=>/[ऀ-෿\u{1F000}-\u{1FAFF}☀-➿]/u.test(String(s||''));

// Suggested lines for a new print: the user edits them. Taken from the campaign, the season and the facts card only.
export function suggestedLines({facts={},campaign=null,season=null,grades=[]}={}){
 const p=campaign&&playbook(campaign.playbook),openDay=p?.id==='open_day';
 const dates=campaign?.startsOn?nice(campaign.startsOn)+(campaign.endsOn&&campaign.endsOn!==campaign.startsOn?' – '+nice(campaign.endsOn):''):'';
 return {
  headline:openDay?'Open day: come and see us':(season?.label?'Admissions open '+season.label:'Admissions open'),
  subline:clean(facts.classes)?clean(facts.classes)+(clean(facts.board)?' · '+clean(facts.board):''):(grades.length?grades.join(' · '):clean(facts.board)),
  points:(facts.highlights||[]).map(clean).filter(Boolean).slice(0,LIMITS.points),
  cta:openDay&&dates?'Visit us '+dates:'Scan to enquire'};
}

// Everything that goes on the page, checked. Returns {content} or {problems:[...]} in plain words.
export function printContent({facts={},lines={},url=''}={}){
 const problems=[];
 const headline=clean(lines.headline),subline=clean(lines.subline),cta=clean(lines.cta);
 const points=(lines.points||[]).map(clean).filter(Boolean);
 if(!headline)problems.push('Write a headline.');
 if(headline.length>LIMITS.headline)problems.push(`Keep the headline under ${LIMITS.headline} characters.`);
 if(subline.length>LIMITS.subline)problems.push(`Keep the line under the headline under ${LIMITS.subline} characters.`);
 if(points.length>LIMITS.points)problems.push(`Use up to ${LIMITS.points} points.`);
 if(points.some(x=>x.length>LIMITS.point))problems.push(`Keep each point under ${LIMITS.point} characters.`);
 if(cta.length>LIMITS.cta)problems.push(`Keep the call to action under ${LIMITS.cta} characters.`);
 if(!/^https:\/\/[^\s]+\/school-success\/enquire\/[A-Za-z0-9_-]{16,}$/.test(url)&&!/^http:\/\/localhost(:\d+)?\/school-success\/enquire\/[A-Za-z0-9_-]{16,}$/.test(url))problems.push('Choose a form link for the QR code.');
 const name=clean(facts.name),phone=clean(facts.admissionsPhone);
 if(!name)problems.push('Add the school name to the facts card.');
 if(!phone)problems.push('Add the admissions phone to the facts card.');
 const contact={phone,whatsapp:clean(facts.whatsapp),address:[clean(facts.address),clean(facts.landmark)&&'Near '+clean(facts.landmark).replace(/^near\s+/i,''),clean(facts.city)].filter(Boolean).join(', '),
  hours:clean(facts.officeHours),website:clean(facts.website).replace(/^https?:\/\//,'')};
 const content={name,tagline:clean(facts.tagline),headline,subline,points,cta,url,contact};
 const all=[content.name,content.tagline,headline,subline,cta,...points,...Object.values(contact)].join(' ');
 if(unprintable(all))problems.push('Hindi text and emoji cannot be printed in these templates yet. Use English on the print (the facts card can keep Hindi).');
 return problems.length?{problems}:{content};
}

export const printFileName=(template,content)=>`${TEMPLATES[template]?.label||'Print'} - ${content.name}.pdf`.replace(/[\\/:*?"<>|]+/g,' ');

