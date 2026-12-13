// School Growth 360°: the parent routine form (owner, 9–13 December 2026). A two-page printable sheet that the class
// teacher sends home with each child, for the "Parent routine form" playbook (retention of current families).
//   Page 1 "My child's day · Holistic development (सर्वांगीण विकास)": hourly blocks with eight areas to tick, the
//   most and least time of the day, a healthy-day guide for the age, and one reflection question.
//   Page 2 "Parent involvement · This month": weeks 1–2 are fixed (learn together, one small habit; same bedtime,
//   morning daylight), weeks 3–4 are chosen by the school from ACTIVITY_BANK or typed, or left blank for the teacher.
// English and Hindi on the same sheet. Built as HTML and printed by the browser, which joins Hindi letters correctly
// (the jsPDF engine used for posters cannot). Pure: no data is read or stored, and nothing about a child is recorded.

export const ROUTINE_VERSIONS=['nursery','primary'];
export const ROUTINE_LIMITS={custom:90};

const AREAS=[
 ['P','Play','खेल','Physical','शारीरिक','#2f7d4f'],
 ['F','Feel','भाव','Social & emotional','सामाजिक-भावनात्मक','#c2410c'],
 ['T','Talk','बात','Communication','संवाद','#7c3aed'],
 ['H','Habit','आदत','Learning habits','सीखने की आदतें','#0e7490'],
 ['W','Study','पढ़ाई','Classwork & homework','कक्षा कार्य और गृहकार्य','#1d4ed8'],
 ['E','Extra','अन्य','Other activities','अन्य गतिविधियाँ','#a16207'],
 ['Z','Sleep','नींद','Sleep & rest','नींद और आराम','#475569'],
 ['S','School','स्कूल','At school','स्कूल में','#9ca3af']];
const ICONS={
 P:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
 F:'<path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/>',
 T:'<path d="M4 5h16v10H9l-5 4z"/>',
 H:'<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.8l6.1-.9z"/>',
 W:'<path d="M4 5a2 2 0 0 1 2-2h14v16H6a2 2 0 0 0-2 2zM4 5v16"/>',
 E:'<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
 Z:'<path d="M20 14A8 8 0 1 1 10 4a6 6 0 0 0 10 10z"/>',
 S:'<path d="M3 21h18M5 21V10l7-5 7 5v11M10 21v-5h4v5"/>'};

const a=(en,hi,lineEn,lineHi)=>({en,hi,lineEn,lineHi});
const SLEEP=['Sleep and morning light','नींद और सुबह की रोशनी',[
 a('Same bedtime, dark room','एक ही समय पर सोना, अँधेरा कमरा','Same time every night, dark room, screens off an hour before.','रोज़ एक ही समय, अँधेरा कमरा, सोने से एक घंटा पहले स्क्रीन बंद।'),
 // Owner's idea, made safe: morning daylight outdoors, never looking at the sun.
 a('Morning daylight (optional)','सुबह की रोशनी (वैकल्पिक)','10–15 minutes outdoors after waking. Never look at the sun.','उठने के बाद 10–15 मिनट बाहर। सूरज की ओर कभी न देखें।')]];

export const VERSIONS={
 nursery:{label:'Nursery – KG',labelHi:'नर्सरी – केजी',hours:[6,21],
  guide:[['Sleep','नींद','10–13 hours (with nap)','10–13 घंटे (दोपहर की झपकी सहित)'],
   ['Active play','सक्रिय खेल','About 3 hours, through the day','दिन भर में लगभग 3 घंटे'],
   ['Learning together','साथ में सीखना','20–30 minutes of reading and talk','20–30 मिनट पढ़ना और बातचीत'],
   ['Useful time','उपयोगी समय','Drawing, music, small jobs at home','चित्र बनाना, संगीत, घर के छोटे काम']],
  weeks:[['Learn together','साथ में सीखें',[
   a('Learn together','साथ में सीखें','20–30 minutes reading and talking about what your child learnt today.','20–30 मिनट पढ़ें और बात करें कि आज बच्चे ने क्या सीखा।'),
   a('One small habit','एक छोटी आदत','The same small job every day: put toys back, water a plant.','रोज़ वही छोटा काम: खिलौने वापस रखना, पौधे को पानी देना।')]],SLEEP]},
 primary:{label:'Grade 1 – 5',labelHi:'कक्षा 1 – 5',hours:[6,22],
  guide:[['Sleep','नींद','9–12 hours','9–12 घंटे'],
   ['Active play','सक्रिय खेल','At least 60 minutes','कम से कम 60 मिनट'],
   ['Homework & learning','गृहकार्य और सीखना','30 minutes to 1 hour','30 मिनट से 1 घंटा'],
   ['Useful time','उपयोगी समय','Reading, hobbies, helping at home','पढ़ना, शौक, घर में मदद']],
  weeks:[['Learn together','साथ में सीखें',[
   a('Learn together','साथ में सीखें','30 minutes to 1 hour on homework and what your child learnt today.','30 मिनट से 1 घंटा गृहकार्य और आज बच्चे ने क्या सीखा, इस पर।'),
   a('One small habit','एक छोटी आदत','The same small job every day: pack the school bag, shoes in place.','रोज़ वही छोटा काम: स्कूल बैग लगाना, जूते जगह पर रखना।')]],SLEEP]}};

// Ready activities for weeks 3 and 4, so teachers do not start from a blank line. `for`: the versions it suits.
const b=(id,forV,en,hi,lineEn,lineHi)=>({id,for:forV,...a(en,hi,lineEn,lineHi)});
const BOTH=['nursery','primary'];
export const ACTIVITY_BANK=[
 b('active_play',['nursery'],'Active play every day','रोज़ सक्रिय खेल','Running, jumping, dancing, climbing, in little bursts through the day.','दौड़ना, कूदना, नाचना, चढ़ना, दिन भर थोड़ा-थोड़ा।'),
 b('active_60',['primary'],'60 minutes of active play','60 मिनट सक्रिय खेल','Cycling, skipping or a sport, enough to breathe faster.','साइकिल, रस्सी कूदना या कोई खेल, इतना कि साँस तेज़ हो।'),
 b('little_hands',['nursery'],'Little hands','नन्हे हाथ','Tear paper, roll dough, pick up beads: hand strength for writing.','कागज़ फाड़ना, आटा बेलना, मोती उठाना: लिखने के लिए हाथ की पकड़।'),
 b('name_feeling',BOTH,'Name the feeling','भावना को नाम दें','When upset, help your child say the feeling, then calm down together.','परेशान होने पर बच्चे को भावना बताने में मदद करें, फिर साथ में शांत हों।'),
 b('talk_10',BOTH,'10 minutes of talk, phone away','फ़ोन दूर रखकर 10 मिनट बात','Ask "What made you laugh today?" and wait for the answer.','पूछें "आज किस बात पर हँसी आई?" और जवाब का इंतज़ार करें।'),
 b('story_time',BOTH,'Family story time','पारिवारिक कहानी का समय','Tell or read one story together; ask "What happens next?"','साथ में एक कहानी सुनाएँ या पढ़ें; पूछें "आगे क्या होगा?"'),
 b('screen_free_meal',BOTH,'One screen-free family meal','एक भोजन बिना स्क्रीन के','TV and phones off; everyone shares one good thing from the day.','टीवी और फ़ोन बंद; हर कोई दिन की एक अच्छी बात बताए।'),
 b('help_cook',BOTH,'Help in the kitchen','रसोई में मदद','Wash, count, measure or stir for one dish, with an adult.','किसी बड़े के साथ एक व्यंजन के लिए धोना, गिनना, नापना या चलाना।'),
 b('nature_walk',BOTH,'Look-and-tell walk','देखो-और-बताओ सैर','On a walk, find five things and talk about them.','सैर पर पाँच चीज़ें ढूँढें और उनके बारे में बात करें।'),
 b('rhyme',['nursery'],'Sing a rhyme together','साथ में कविता गाएँ','One rhyme or song a day, with actions.','रोज़ एक कविता या गीत, हाव-भाव के साथ।'),
 b('teach_me',['primary'],'Teach me what you learnt','जो सीखा, मुझे सिखाओ','Your child teaches you one thing from school today.','बच्चा आज स्कूल में सीखी एक बात आपको सिखाए।'),
 b('not_yet',['primary'],'"I can\'t do it… yet"','"मुझसे अभी नहीं होता… पर हो जाएगा"','When something is hard, add "yet"; praise the effort, not "clever".','मुश्किल लगे तो "अभी" जोड़ें; "होशियार" नहीं, मेहनत की तारीफ़ करें।'),
 b('plan_bag',['primary'],'Plan tomorrow together','कल की तैयारी साथ में','Check the timetable and pack the bag the night before.','रात को ही समय-सारणी देखें और बैग लगाएँ।')];

export const bankFor=version=>ACTIVITY_BANK.filter(x=>x.for.includes(version));

// A week 3/4 slot: '' (blank for the teacher), a bank id, or typed text ({custom:'...'}). Typed text is one line.
export function slotActivity(slot,version){
 if(!slot)return null;
 if(typeof slot==='string'){const x=ACTIVITY_BANK.find(y=>y.id===slot&&y.for.includes(version));return x||null;}
 const t=String(slot.custom||'').replace(/\s+/g,' ').trim().slice(0,ROUTINE_LIMITS.custom);
 return t?{custom:t}:null;
}

const esc=s=>String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const bi=(en,hi)=>`<span class="en">${esc(en)}</span><span class="hi">${esc(hi)}</span>`;
const chip=x=>`<b class="chip" style="background:${x[5]}"><svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${ICONS[x[0]]}</svg></b>`;
const hour=h=>`${h%12||12} ${h<12?'AM':'PM'}`;
const initials=n=>String(n||'').trim().split(/\s+/).filter(w=>/^[A-Za-z]/.test(w)).slice(0,2).map(w=>w[0]).join('').toUpperCase()||'S';
const SAFE_COLOUR=/^#[0-9a-f]{6}$/i;

function header(school,v,en,hi,page){
 return `<header><div class="mono">${esc(initials(school))}</div><div class="ht"><div class="school">${esc(school)}</div>
 <h1>${esc(en)} <span class="h1hi">${esc(hi)}</span></h1><div class="ver">${esc(v.label)} · ${esc(v.labelHi)}</div></div>
 <div class="pg">Page ${page} of 2<br/><span class="hi">पृष्ठ ${page} / 2</span></div></header>`;
}

function page1(school,v){
 const [from,to]=v.hours,rows=[];
 for(let h=from;h<to;h++){
  const ex=h===from+1;
  rows.push(`<tr class="${ex?'ex':''}"><td class="t">${hour(h)} – ${hour(h+1)}</td><td class="w">${ex?bi('Example: walked to school, talked about friends','उदाहरण: पैदल स्कूल गए, दोस्तों के बारे में बात की'):''}</td>${AREAS.map(x=>`<td class="b"><span class="${ex&&(x[0]==='P'||x[0]==='T')?'tick':''}"></span></td>`).join('')}</tr>`);
 }
 rows.push(`<tr class="night"><td class="t">${hour(to)} – ${hour(from)}</td><td class="w">${bi('Night sleep','रात की नींद')}</td>${AREAS.map(x=>`<td class="b">${x[0]==='Z'?'<span class="on"></span>':''}</td>`).join('')}</tr>`);
 return `<section class="page">${header(school,v,"My child's day · Holistic development",'मेरे बच्चे का दिन · सर्वांगीण विकास',1)}
 <div class="fields"><div>${bi("Child's name",'बच्चे का नाम')}<i></i></div><div class="sm">${bi('Class','कक्षा')}<i></i></div><div class="sm">${bi('Date','तारीख')}<i></i></div></div>
 <div class="why"><div class="wyh">${bi('Why this form? Holistic development (सर्वांगीण विकास)','यह पत्रक क्यों? सर्वांगीण विकास')}</div>
 ${bi('A child grows in body, feelings, language, habits and learning, all at the same time. How the hours of an ordinary day are spent shapes every one of these. Fill this page for one normal day, then look at the balance: which areas got good time, and which got very little?','बच्चा एक साथ शरीर, भावनाओं, भाषा, आदतों और पढ़ाई में बढ़ता है। एक आम दिन के घंटे कैसे बीतते हैं, इसी से ये सब बनते हैं। किसी एक सामान्य दिन के लिए यह पृष्ठ भरें, फिर संतुलन देखें: किन क्षेत्रों को अच्छा समय मिला और किन्हें बहुत कम?')}</div>
 <div class="legend">${AREAS.map(x=>`<div>${chip(x)}${bi(x[3],x[4])}</div>`).join('')}</div>
 <table class="grid"><thead><tr><th class="t">${bi('Time','समय')}</th><th class="w">${bi('What we did','हमने क्या किया')}</th>
 ${AREAS.map(x=>`<th class="b">${chip(x)}<span class="en">${x[1]}</span><span class="hi">${x[2]}</span></th>`).join('')}</tr></thead>
 <tbody>${rows.join('')}</tbody>
 <tfoot>${[['Most time today: tick one','आज सबसे ज़्यादा समय: एक पर ✓','most'],['Least time today: tick one','आज सबसे कम समय: एक पर ✓','least']].map(r=>`<tr class="${r[2]}"><td class="t" colspan="2">${bi(r[0],r[1])}</td>${AREAS.map(()=>'<td class="b"><u></u></td>').join('')}</tr>`).join('')}</tfoot></table>
 <div class="guide"><div class="gh">${bi('A healthy day for this age (guide)','इस उम्र के लिए स्वस्थ दिन (मार्गदर्शन)')}</div>
 ${v.guide.map(g=>`<div class="g"><b>${bi(g[0],g[1])}</b>${bi(g[2],g[3])}</div>`).join('')}</div>
 <div class="reflect"><div class="rh">${bi('Think about the day','दिन के बारे में सोचें')}</div>
 <div class="q1">${bi('Look at your two ticks above. What went well today, and what is one thing we will do better tomorrow?','ऊपर के दोनों ✓ देखें। आज क्या अच्छा रहा, और कल हम कौन-सी एक बात बेहतर करेंगे?')}</div><i></i><i></i><i></i></div></section>`;
}

function page2(school,v,later,qrSvg){
 const days=[['Mon','सोम'],['Tue','मंगल'],['Wed','बुध'],['Thu','गुरु'],['Fri','शुक्र'],['Sat','शनि'],['Sun','रवि']];
 const ticks=`<div class="days">${days.map((d,i)=>`<div class="${i===6?'opt':''}"><span class="en">${d[0]}${i===6?'*':''}</span><span class="hi">${d[1]}</span><i></i></div>`).join('')}</div>`;
 const row=x=>!x?`<div class="act"><div class="line"><i></i></div>${ticks}</div>`
  :x.custom?`<div class="act"><div class="line custom">${esc(x.custom)}</div>${ticks}</div>`
  :`<div class="act"><div class="line"><b>${bi(x.en,x.hi)}</b>${bi(x.lineEn,x.lineHi)}</div>${ticks}</div>`;
 const weeks=[...v.weeks.map(w=>({title:[w[0],w[1]],acts:w[2]})),...later.map(acts=>({title:acts.some(Boolean)?['Activities for this week','इस हफ़्ते की गतिविधियाँ']:['Activities from the class teacher','कक्षा शिक्षक द्वारा गतिविधियाँ'],acts}))];
 return `<section class="page">${header(school,v,'Parent involvement · This month','अभिभावक की भागीदारी · इस महीने',2)}
 ${weeks.map((w,i)=>`<div class="week"><div class="wh"><span class="wn">${bi(`Week ${i+1}`,`सप्ताह ${i+1}`)}</span><span class="wt">${bi(w.title[0],w.title[1])}</span></div>
 ${w.acts.map(row).join('')}<div class="noticed">${bi('What we noticed','हमने क्या देखा')}<i></i></div></div>`).join('')}
 <div class="dnote">${bi('* Sunday is optional.','* रविवार वैकल्पिक है।')}</div>
 <div class="tnote"><b>${bi("Teacher's note",'शिक्षक की टिप्पणी')}</b><i></i><i></i><div class="sign">${bi('Class teacher','कक्षा शिक्षक')}<i></i></div></div>
 <footer>${qrSvg?`<div class="qrw"><div class="qr has">${qrSvg}</div><small>${bi('Friends looking for a school? Scan.','कोई परिचित स्कूल ढूँढ रहे हैं? स्कैन करें।')}</small></div>`:''}<div class="sharebox"><b>${bi('Share with the class group','कक्षा के ग्रुप में साझा करें')}</b>
 ${bi('One thing your family noticed or enjoyed this month.','इस महीने आपके परिवार ने जो एक बात देखी या जिसका आनंद लिया।')}<i></i><i></i></div></footer></section>`;
}

// The whole printable document. `qrSvg` is an <svg> string made by the qrcode package from the school's own link.
export function routineFormHtml({school,versions=ROUTINE_VERSIONS,weeks={},colour='#2b6d55',qrSvg='',fontUrl='/fonts/Lesson-Devanagari.ttf'}={}){
 const name=String(school||'').replace(/\s+/g,' ').trim().slice(0,160);
 if(!name)throw Error('Add the school’s name in the facts card first.');
 const list=ROUTINE_VERSIONS.filter(v=>versions.includes(v));
 if(!list.length)throw Error('Choose at least one age group.');
 const main=SAFE_COLOUR.test(colour)?colour:'#2b6d55';
 const qr=/^<svg[\s>]/.test(String(qrSvg||''))&&!/<script|on\w+=/i.test(qrSvg)?qrSvg:'';
 const pages=list.map(v=>{
  const later=[3,4].map(n=>{const s=(weeks[v]||{})[n]||[];return [0,1].map(i=>slotActivity(s[i],v));});
  return page1(name,VERSIONS[v])+page2(name,VERSIONS[v],later,qr);
 }).join('');
 return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Parent routine form - ${esc(name)}</title>
<style>@font-face{font-family:'SSRoutine';src:url('${esc(fontUrl)}') format('truetype');font-weight:100 900}
:root{--main:${main}}
${CSS}</style></head><body>${pages}</body></html>`;
}

const CSS=`

@page { size: A4; margin: 0 }
* { box-sizing: border-box; margin: 0; padding: 0 }
body { font-family: 'SSRoutine', 'Noto Sans Devanagari', 'Nirmala UI', 'Mangal', sans-serif; color: #1f2937; font-size: 8.6pt; }
.hi { font-family: 'SSRoutine', 'Noto Sans Devanagari', 'Nirmala UI', 'Mangal', sans-serif; }
.en + .hi { display: block; color: #4b5563; font-size: 1em; line-height: 1.3 }
.page { width: 210mm; height: 297mm; padding: 8mm 10mm 7mm; display: flex; flex-direction: column; gap: 2.2mm; page-break-after: always; overflow: hidden }
header { display: flex; align-items: center; gap: 4mm; border-bottom: 1.2mm solid var(--main); padding-bottom: 2.4mm }
.mono { width: 15mm; height: 15mm; border-radius: 2mm; background: var(--main); color: #fff; display: grid; place-items: center; font-weight: 700; font-size: 13pt; flex: none }
.qr svg { width: 100%; height: 100% } .qr.has { border: 0; width: 19mm; height: 19mm }
.qrw { width: 30mm; flex: none; display: flex; flex-direction: column; align-items: center; gap: 1mm; text-align: center; font-size: 6.4pt; line-height: 1.2; color: #4b5563 } footer .qrw .en + .hi { display: block; margin: 0 }
.logo, .qr { width: 15mm; height: 15mm; border: .3mm dashed #9ca3af; border-radius: 2mm; display: grid; place-items: center; text-align: center; font-size: 6.5pt; color: #9ca3af; flex: none }
.ht { flex: 1 } .school { font-weight: 700; font-size: 9pt; color: var(--main); letter-spacing: .02em }
.custom { font-size: 8.6pt; font-weight: 600 }
.sample { font-size: 6pt; background: #fde68a; color: #92400e; padding: .3mm 1.4mm; border-radius: 1mm; margin-left: 2mm; vertical-align: middle }
h1 { font-size: 16pt; line-height: 1.15 } .h1hi { display: block; font-family: 'SSRoutine', 'Noto Sans Devanagari', sans-serif; font-weight: 600; font-size: 11.5pt; color: #374151 }
.ver { font-size: 8pt; color: #6b7280 } .pg { font-size: 7pt; color: #6b7280; text-align: right }
.pg .hi { display: inline }
.fields { display: flex; gap: 4mm } .fields > div { flex: 3; display: flex; align-items: flex-end; gap: 2mm } .fields .sm { flex: 1.2 }
.fields .en + .hi { display: inline; margin-left: 1mm }
.fields i, .q i, .noticed i { flex: 1; border-bottom: .3mm solid #9ca3af; min-height: 5mm; display: block }
.why { border-left: 1.2mm solid var(--main); background: #f0fdf4; border-radius: 1.5mm; padding: 1.6mm 2.6mm; font-size: 7.9pt; line-height: 1.3 }
.wyh { font-weight: 700; color: #166534; font-size: 8.6pt; margin-bottom: .4mm } .wyh .en + .hi { display: none }
.how { font-size: 8pt; background: #f3f4f6; border-radius: 1.5mm; padding: 1.6mm 2.4mm }
.legend { display: grid; grid-template-columns: repeat(4, 1fr); gap: 1.2mm 3mm }
.legend div { display: flex; gap: 1.6mm; align-items: center; font-size: 7.4pt; line-height: 1.1 } .legend div > span.en { font-weight: 600 }
.legend div { flex-wrap: wrap } .legend b { width: 4.6mm; height: 4.6mm }
b[style] { color: #fff; border-radius: 1mm; display: inline-grid; place-items: center; font-size: 7pt; flex: none }
.legend .en + .hi { display: inline; font-size: 7pt }
.legend div { display: grid; grid-template-columns: 4.6mm 1fr; column-gap: 1.6mm }
.legend .hi { grid-column: 2 }
table.grid { width: 100%; border-collapse: collapse; table-layout: fixed }
.grid th, .grid td { border: .25mm solid #d1d5db; }
.grid th { background: #f9fafb; font-weight: 600; padding: .8mm .6mm; font-size: 7.4pt; vertical-align: bottom }
.grid th.t, .grid td.t { width: 23mm } .grid th.b, .grid td.b { width: 10.4mm; text-align: center }
.grid th.b b { width: 4.6mm; height: 4.6mm; margin: 0 auto .6mm; display: grid }
.grid th.b .en { display: block; font-size: 6.4pt } .grid th.b .hi { font-size: 6.2pt }
.grid td { height: 6mm; padding: 0 1.4mm } .grid td.t { font-size: 7.4pt; white-space: nowrap; color: #374151 }
.grid td.b span { display: inline-block; width: 3.6mm; height: 3.6mm; border: .3mm solid #9ca3af; border-radius: .6mm; vertical-align: middle }
.grid td.b span.on { background: #475569; border-color: #475569 }
.grid tr.night td { background: #f1f5f9 } .grid tr.night .en + .hi { display: inline; margin-left: 1.5mm }
.grid tfoot td { background: #ecfdf5; font-weight: 700; height: 6.6mm } .grid tfoot tr.least td { background: #fff7ed }
.grid tfoot u { display: inline-block; width: 4.2mm; height: 4.2mm; border: .35mm solid #6b7280; border-radius: 50%; vertical-align: middle }
.grid tr.ex td { color: #9ca3af; font-style: italic; font-size: 7.2pt } .grid tr.ex .en + .hi { display: inline; margin-left: 1.5mm; color: #b0b6bf }
.grid td.b span.tick { border-color: #9ca3af; position: relative } .grid td.b span.tick::after { content: '✓'; position: absolute; left: .3mm; top: -1.6mm; color: #9ca3af; font-size: 9pt; font-style: normal }
.chip svg { width: 3.4mm; height: 3.4mm } .grid tfoot .en + .hi { display: inline; margin-left: 1.5mm }
.guide { border: .3mm solid #bbf7d0; background: #f0fdf4; border-radius: 2mm; padding: 1.8mm 2.6mm; display: grid; grid-template-columns: repeat(4, 1fr); gap: 1mm 3mm }
.guide .gh { grid-column: 1 / -1; font-weight: 700; color: #166534 } .guide .gh .en + .hi { display: inline; margin-left: 1.5mm; color: #166534 }
.guide .g { font-size: 7.6pt } .guide .g > b { display: block; margin-bottom: .4mm } .guide .g b .en + .hi { display: inline; margin-left: 1mm }
.reflect { flex: 1; display: flex; flex-direction: column; gap: 1.2mm } .reflect > i { display: block; border-bottom: .3mm solid #9ca3af; height: 7mm; flex: none } .q1 { font-weight: 600 } .q1 .en + .hi { font-weight: 400 }
.rh { font-weight: 700; font-size: 9.5pt } .rh .en + .hi { display: inline; margin-left: 1.5mm; font-size: 9pt }
.q { display: flex; gap: 2.4mm; flex: 1 } .q > div { flex: 1; display: flex; flex-direction: column }
.q .n { width: 5.6mm; height: 5.6mm; border-radius: 50%; background: #2f7d4f; color: #fff; display: grid; place-items: center; font-weight: 700; flex: none }
.q .en { font-weight: 600 } .q .en + .hi { display: block; font-weight: 400 }
.q i { margin-top: 3.6mm } .q i + i { margin-top: 3.6mm }
.week { flex: 1; display: flex; flex-direction: column; border: .3mm solid #e5e7eb; border-radius: 2mm; overflow: hidden }
.wh { display: flex; gap: 3mm; align-items: baseline; background: var(--main); color: #fff; padding: 1mm 2.6mm }
.wh .en + .hi { display: inline; color: #dcfce7; margin-left: 1.5mm }
.wn { font-weight: 700; font-size: 8.4pt; background: rgba(255,255,255,.18); padding: .2mm 2mm; border-radius: 1mm }
.wt { font-weight: 700; font-size: 9.2pt }
.act { flex: 1; display: grid; grid-template-columns: 1fr 66mm; column-gap: 3mm; align-items: center; padding: 1.6mm 2.6mm; border-bottom: .25mm dashed #e5e7eb }
.line { font-size: 8pt; line-height: 1.3 } .line > b { display: block; font-size: 8.8pt } .line > b .en + .hi { display: inline; margin-left: 1.5mm; font-weight: 600 }
.line > i { display: block; border-bottom: .3mm solid #9ca3af; height: 8mm }
.days .opt { opacity: .55 } .days .opt i { border-style: dashed }
.tnote { flex: none; border: .3mm solid #c7d2fe; background: #eef2ff; border-radius: 2mm; padding: 1.8mm 3mm; font-size: 8pt }
.tnote > b { color: #3730a3; font-size: 9pt } .tnote .en + .hi { display: inline; margin-left: 1.5mm }
.tnote > i { display: block; border-bottom: .3mm solid #a5b4fc; height: 6.5mm }
.tnote .sign { display: flex; justify-content: flex-end; align-items: flex-end; gap: 2mm; margin-top: 1.2mm; font-size: 7.4pt; color: #4b5563 } .tnote .sign i { width: 45mm; border-bottom: .3mm solid #a5b4fc; height: 5mm }
.dnote { font-size: 7pt; color: #6b7280; text-align: right; margin-top: -1mm } .dnote .en + .hi { display: inline; margin-left: 1mm }
.sharebox { flex: 1; border: .3mm solid #fde68a; background: #fffbeb; border-radius: 2mm; padding: 2mm 3mm; font-size: 8pt }
.sharebox > b { color: #92400e; font-size: 9pt } .sharebox .en + .hi { display: inline; margin-left: 1.5mm }
.sharebox i { display: block; border-bottom: .3mm solid #d6c58f; height: 7mm }
.at { grid-column: 1; font-weight: 700; font-size: 8.6pt } .at .en + .hi { display: inline; margin-left: 1.5mm; font-weight: 600 }
.ad { grid-column: 1; font-size: 7.4pt; line-height: 1.22 }
.days { display: grid; grid-template-columns: repeat(7, 1fr); gap: 1mm; align-self: center }
.days div { text-align: center; font-size: 6.4pt } .days .en + .hi { font-size: 6pt }
.days i { display: block; width: 6.2mm; height: 6.2mm; border: .3mm solid #9ca3af; border-radius: 1mm; margin: .6mm auto 0 }
.noticed { display: flex; gap: 0 2mm; align-items: flex-end; align-content: flex-end; padding: .8mm 2.6mm 1.4mm; font-weight: 600; font-size: 8pt }
.wf { display: grid; grid-template-columns: 1fr 1fr } .share { background: #fffbeb; border-left: .25mm solid #fde68a; padding: 1mm 2.4mm; font-size: 7.2pt; line-height: 1.25 } .share b { display: block }
.share b { color: #92400e } .share .en + .hi { display: inline; margin-left: 1mm } .share > .en + .hi { display: block; margin-left: 0 } .share b .hi { color: #92400e; font-weight: 600 }
.noticed .en + .hi { display: inline; margin-left: 1mm; font-weight: 400 } .noticed i { flex: 1; min-height: 6mm }
footer { margin-top: auto; display: flex; gap: 4mm; align-items: center; border-top: .3mm solid #e5e7eb; padding-top: 1.6mm; font-size: 7.6pt }
footer .en + .hi { display: inline; margin-left: 1mm } .contact { margin-top: 1mm }`;
