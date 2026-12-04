// Print book (owner decision, 4 December 2026): a Reading Book as printable A4 pages in the design of the owner's
// Nursery Phonics Book PDF: a cover, then for each letter a Learn page (big letter, "says /a/", action picture, four
// picture words) and a Find and Read page (find-it grid, action and read, class activity and game, teacher line).
// Only the parts the owner chose for print are used: sound and action, picture words, find and read. Experience,
// story and rhyme stay in the app. Pure functions returning HTML; the editor opens it in a window and prints it.
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const VOWELS=new Set(['a','e','i','o','u']);
const isVowel=lo=>VOWELS.has(String(lo||'')[0]);
const C={v:'#c8102e',vBg:'#fde8ea',c:'#1d4e89',cBg:'#e8f0fa',ink:'#1b2230'};
// The sound printed for parents: the IPA when it is plain letters (/k/), else the letter itself (/a/ for /æ/).
export const printSound=l=>{const s=String(l?.ipa||'').replace(/\//g,'');return '/'+(/^[a-z]{1,3}$/.test(s)?s:String(l?.lo||'').toLowerCase())+'/';};
// Letters that look alike, for the find-it grid (also used by the teacher view).
export const LOOK={a:'aodq',b:'bdpq',c:'coea',d:'dbpq',e:'eoca',f:'ftlk',g:'gqpy',h:'hnbk',i:'iljt',j:'jigy',k:'khxl',l:'lIit',m:'mnwu',n:'nmhu',o:'ocae',p:'pqbd',q:'qpgd',r:'rnvt',s:'szce',t:'tfli',u:'unvw',v:'vwyu',w:'wvmn',x:'xkzy',y:'yvgj',z:'zsxn'};
export function findGrid(l,i=0){const lo=l.lo,look=(LOOK[lo]||lo+'aeo').slice(1).split('');
 const raw=[l.letter,lo,...look,lo,l.letter,...look.map(c=>c.toUpperCase()),lo,l.letter].slice(0,12);
 return raw.map((c,j)=>[c,(j*7+i*3)%12]).sort((a,b)=>a[1]-b[1]).map(x=>x[0]);}
// A word with vowels red and consonants blue for taught letters, and a dot under each letter when every letter has
// been taught (ready for reading).
function word(w,taught,first){const lw=w.toLowerCase(),dots=[...lw].every(c=>taught.has(c));
 const ch=[...w].map((c,j)=>{const lc=c.toLowerCase(),col=(dots||j===0&&first)&&/[a-z]/.test(lc)?(VOWELS.has(lc)?C.v:taught.has(lc)?C.c:C.ink):C.ink;
  return `<span class="ch" style="color:${col}">${esc(c)}${dots?'<i class="dot"></i>':''}</span>`;}).join('');
 return `<span class="w">${ch}</span>`;}
const pic=(src,alt)=>src?`<img src="${esc(src)}" alt="${esc(alt)}">`:`<span class="nopic">${esc(alt)}</span>`;
const head=(l,kind,n,g,p)=>`<div class="ph"><span class="pill" style="background:${p.bg};color:${p.fg}">Reading Book · Group ${l.group} · ${kind} · ${esc(l.letter)} ${esc(l.lo)}</span><span class="pn">Page ${n}</span></div>`;
const split=a=>{const t=String(a||''),i=t.indexOf(':');return i>0?[t.slice(0,i).trim(),t.slice(i+1).trim()]:[t,''];};

function learnPage(book,l,n,taught){
 const v=isVowel(l.lo),p={bg:v?C.vBg:C.cBg,fg:v?C.v:C.c},s=printSound(l),[title,how]=split(l.action),src=k=>book.pics?.[k]||'';
 return `<section class="pg">${head(l,'Learn',n,l.group,p)}
 <div class="top"><div class="lc" style="background:${p.bg}"><div class="big" style="color:${p.fg}">${esc(l.letter)} <span class="it">${esc(l.lo)}</span></div><span class="says">says ${esc(s)}</span></div>
 <div class="ac" style="border-color:${p.bg}">${pic(src(l.pictures?.action),'action')}<b>${esc(title)}</b><small>${esc(how||('say '+s+' '+s+' '+s))}</small></div></div>
 <h3>Words that start with ${esc(s)}</h3>
 <div class="wg">${(l.words||[]).slice(0,4).map(w=>`<div class="wc">${pic(src(l.pictures?.words?.[w]),w)}${word(w,taught,true)}</div>`).join('')}</div>
 <div class="rw"><span class="qr">QR</span><span><b>Read with your child:</b> point to the letter, do the action, say ${esc(s)}. Then name each picture together. Portal code G${l.group}-${esc(l.letter)}-R</span></div></section>`;
}
function findPage(book,l,n,i,taught,prev,mix=false){
 const v=isVowel(l.lo),p={bg:v?C.vBg:C.cBg,fg:v?C.v:C.c},s=printSound(l),grid=findGrid(l,i),hits=grid.filter(c=>c.toLowerCase()===l.lo).length;
 const col=c=>isVowel(c.toLowerCase())?C.v:C.c;
 const src=k=>book.pics?.[k]||'',all=book.letters||[];
 // Listen and circle: up to 3 of this letter's picture words and 3 from other letters (earlier ones first).
 const mine=(l.words||[]).slice(0,3).map(w=>({w,k:l.pictures?.words?.[w],yes:true}));
 const others=[...prev.slice().reverse(),...all.slice(i+1)].flatMap(x=>(x.words||[]).slice(0,2).map(w=>({w,k:x.pictures?.words?.[w],yes:false}))).slice(0,6-mine.length);
 const cards=[];mine.forEach((m,j)=>{cards.push(m);if(others[j])cards.push(others[j]);});others.slice(mine.length).forEach(o=>cards.push(o));
 // Sounds I know: every letter taught so far, the new one most often.
 const known=[...prev.map(x=>x.lo),l.lo];const seq=Array.from({length:10},(_,j)=>j%3===0||known.length===1?l.lo:known[(j*7)%known.length]);
 return `<section class="pg">${head(l,'Find and Read',n,l.group,p)}
 <div class="ft"><span class="fl" style="background:${p.bg};color:${p.fg}">${esc(l.letter)} <i>${esc(l.lo)}</i></span><div><h2>Find and Read ${esc(l.letter)} ${esc(l.lo)}</h2><small>Find ${esc(l.letter)} and ${esc(l.lo)}, then read with the actions.</small></div></div>
 <h4><span class="nb">1</span>Find it: circle every ${esc(l.letter)} and ${esc(l.lo)}.</h4>
 <div class="grid">${grid.map(c=>`<span>${esc(c)}</span>`).join('')}</div>
 <div class="two"><div class="ca"><b>Class activity:</b> ${esc(l.activity||'find '+l.letter+' and '+l.lo+' cards around the room and do the action.')}</div><div class="gm"><b>Game:</b> ${esc(l.game||'say '+s+'; children jump onto the '+l.letter+' or '+l.lo+' card.')}</div></div>
 <h4><span class="nb">2</span>Listen and circle: say each picture. Circle the ones that start with ${esc(s)}.</h4>
 <div class="lis">${cards.map(c=>`<div class="lc2">${pic(src(c.k),c.w)}<small>${esc(c.w)}</small></div>`).join('')}</div>
 <h4><span class="nb">3</span>Sounds I know: say the sound of each letter.</h4>
 <div class="know">${seq.map(c=>`<span style="color:${col(c)}">${esc(c)}</span>`).join('')}</div>
 <div class="tl"><b>Teacher:</b> each activity works three ways: on the worksheet, as a class activity, or as a game. Answers: ${hits} letters to circle; pictures that start with ${esc(s)}: ${cards.filter(c=>c.yes).map(c=>esc(c.w)).join(', ')}. Portal code G${l.group}-${esc(l.letter)}-F</div></section>`;
}
function cover(book,letters){
 const groups=[];letters.forEach(l=>{let g=groups.find(x=>x.n===l.group);if(!g){g={n:l.group,ls:[]};groups.push(g);}g.ls.push(l.lo);});
 return `<section class="pg cover"><div class="kick">${esc(book.grade||'')} · PHONICS</div><h1>${esc(book.title||'My Reading Book')}</h1>
 <p class="gl">${groups.map(g=>'Group '+g.n+': '+g.ls.map(esc).join(' ')).join(' · ')}</p>
 <div class="cg">${letters.slice(0,4).map(l=>`<div><span class="big" style="color:${isVowel(l.lo)?C.v:C.c}">${esc(l.letter)} <i>${esc(l.lo)}</i></span><b>${esc(split(l.action)[0].toLowerCase())}</b></div>`).join('')}</div>
 <div class="tags"><span>See it</span><span>Do it</span><span>Say it</span><span>Mix it</span></div>
 <div class="own">This book belongs to <i></i></div><div class="key"><span style="background:${C.v}"></span>Red = vowel <span style="background:${C.c}"></span>Blue = consonant</div></section>`;
}
const CSS=`@page{size:A4;margin:0}*{box-sizing:border-box}body{margin:0;font-family:"Baloo 2","Andika","Nunito","Trebuchet MS","DejaVu Sans",sans-serif;color:${C.ink};-webkit-print-color-adjust:exact;print-color-adjust:exact}
.pg{width:210mm;height:297mm;padding:12mm 13mm;page-break-after:always;display:flex;flex-direction:column;gap:5mm;overflow:hidden;background:#fff}
.ph{display:flex;justify-content:space-between;align-items:center}.pill{border-radius:99px;padding:2mm 4mm;font-weight:700;font-size:11pt}.pn{color:#666;font-weight:700}
.top{display:grid;grid-template-columns:1fr 1fr;gap:5mm;height:78mm}.lc{border-radius:6mm;display:flex;flex-direction:column;align-items:center;justify-content:center}
.big{font-size:96pt;font-weight:800;line-height:1}.it{font-style:italic}.says{background:#fff;border-radius:99px;padding:1.5mm 5mm;font-weight:700;font-size:16pt;margin-top:3mm}
.ac{border:2px solid;border-radius:6mm;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2mm;padding:4mm;text-align:center}.ac img{max-height:40mm;max-width:80%}.ac b{font-size:17pt}.ac small{font-size:12pt}
h3{margin:2mm 0 0;font-size:17pt}.wg{display:grid;grid-template-columns:1fr 1fr;gap:4mm;flex:1}
.wc{border:1.5px solid #dfe3ea;border-radius:5mm;background:#f6f7fb;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2mm}.wc img{max-height:34mm;max-width:75%}
.w{font-size:30pt;font-weight:800;display:inline-flex}.ch{display:inline-flex;flex-direction:column;align-items:center}.dot{width:2.6mm;height:2.6mm;border-radius:50%;background:${C.ink};margin-top:.6mm}
.nopic{width:34mm;height:28mm;border:2px dashed #c9c3b3;border-radius:4mm;display:flex;align-items:center;justify-content:center;color:#9a9282;font-size:10pt}
.rw{border:1.5px solid #dfe3ea;border-radius:4mm;padding:3mm;display:flex;gap:3mm;align-items:center;font-size:10.5pt}.qr{width:13mm;height:13mm;border:1.5px dashed #888;border-radius:2mm;display:flex;align-items:center;justify-content:center;font-size:8pt;color:#666;flex:none}
.ft{display:flex;gap:4mm;align-items:center}.fl{font-size:24pt;font-weight:800;border-radius:4mm;padding:3mm 4mm}.ft h2{margin:0;font-size:24pt}.ft small{color:#555;font-size:11pt}
h4{margin:1mm 0 0;font-size:14pt;display:flex;gap:3mm;align-items:center}.nb{background:#f5c542;border-radius:50%;width:8mm;height:8mm;display:inline-flex;align-items:center;justify-content:center;font-size:11pt}
.grid{display:grid;grid-template-columns:repeat(6,1fr);gap:2.5mm}.grid span{border:1.5px solid #cfd6e0;border-radius:4mm;height:22mm;display:flex;align-items:center;justify-content:center;font-size:30pt;font-weight:700}
.two{display:grid;grid-template-columns:1fr 1fr;gap:3mm;font-size:10pt}.ca{background:#e9f1fb;border-radius:3mm;padding:2.5mm 3mm}.gm{background:#e8f4ec;border-radius:3mm;padding:2.5mm 3mm}
.rd{background:#fdf5d8;border-radius:6mm;padding:5mm 6mm;flex:1;display:flex;flex-direction:column;justify-content:center}.rd hr{border:0;border-top:1.5px solid #ead9a0;width:100%}
.lbl{color:#555;font-size:11pt;font-weight:700}.row{display:flex;justify-content:space-around;align-items:baseline;font-size:54pt;font-weight:800;flex-wrap:wrap}.row.many{row-gap:6mm}.row.bl .w{font-size:44pt}
.tl{border:1.5px solid #dfe3ea;border-radius:4mm;padding:3mm;font-size:10pt}
.cover{background:#fdf4d7;gap:6mm}.kick{color:#555;font-weight:700;letter-spacing:.06em}.cover h1{font-size:54pt;margin:0;line-height:1}.gl{font-size:15pt;margin:0}
.cg{display:grid;grid-template-columns:1fr 1fr;gap:5mm}.cg div{background:#fff;border-radius:6mm;height:52mm;display:flex;flex-direction:column;align-items:center;justify-content:center}.cg .big{font-size:58pt}.cg b{font-size:14pt}
.tags{display:flex;gap:3mm}.tags span{background:${C.ink};color:#fff;border-radius:99px;padding:2.5mm 5mm;font-weight:700}
.own{font-weight:700;font-size:14pt;display:flex;gap:3mm;margin-top:auto}.own i{flex:1;border-bottom:1.5px solid ${C.ink}}.key{font-size:10pt;display:flex;gap:2mm;align-items:center}.key span{width:4mm;height:4mm;border-radius:1mm;display:inline-block;margin-left:3mm}
@media screen{body{background:#e9e6de}.pg{margin:8mm auto;box-shadow:0 2px 10px #0002}}
.mix .sky{position:relative;border-radius:6mm;background:linear-gradient(#cfeaff,#eef8ff);padding:6mm 7mm 6mm 34mm;min-height:30mm;overflow:hidden}.mix .sky h2{margin:0;font-size:26pt}.mix .sky small{font-size:12pt;color:#41536b}
.sun{position:absolute;left:7mm;top:5mm;width:20mm;height:20mm;border-radius:50%;background:#ffd23f;box-shadow:0 0 0 3mm #ffe98a}
.cloud{position:absolute;background:#fff;border-radius:99px;height:7mm}.cloud:before{content:"";position:absolute;background:#fff;border-radius:50%;width:9mm;height:9mm;left:4mm;top:-4mm}.c1{width:24mm;right:10mm;top:6mm}.c2{width:16mm;right:4mm;bottom:5mm}
.mcs{display:grid;grid-template-columns:1fr 1fr;gap:5mm}.mc{border:2.5px solid;border-radius:6mm;padding:5mm 4mm 7mm;display:flex;flex-direction:column;align-items:center;gap:2mm}.mc small{font-size:11pt;color:#555}
.mt{color:#fff;font-weight:800;border-radius:99px;padding:1mm 5mm;font-size:13pt}
.sl{display:flex;flex-direction:column;align-items:center;width:100%;margin-top:2mm}.balls{display:flex;align-items:center;gap:3mm}.plus{font-size:20pt;font-weight:800;color:#f5a623}
.ball{width:17mm;height:17mm;border-radius:50%;color:#fff;font-size:28pt;font-weight:800;display:flex;align-items:center;justify-content:center;box-shadow:inset 0 -2mm 0 rgba(0,0,0,.18)}
.arw{width:60%;height:7mm}.mw .w{font-size:38pt}
.train{display:flex;align-items:flex-end;gap:2mm;justify-content:center;flex-wrap:wrap;margin-top:2mm}.eng,.wag{position:relative;border-radius:4mm;padding:3mm 4mm 6mm;display:flex;align-items:center;justify-content:center;min-width:32mm;height:32mm}
.eng{background:#f5c542;min-width:36mm;height:36mm;border-radius:4mm 10mm 4mm 4mm}.eng b{font-size:20pt}.chim{position:absolute;top:-7mm;left:5mm;width:6mm;height:8mm;background:#444;border-radius:1mm}
.wag{background:#fff;border:2.5px solid #7bc67e}.wag:nth-child(odd){border-color:#f39c6b}.wag .w{font-size:34pt}
.wh{position:absolute;bottom:-4mm;width:7mm;height:7mm;border-radius:50%;background:#444;border:1.5mm solid #999}.wh:nth-last-of-type(2){left:3mm}.wh:last-of-type{right:3mm}
.track{height:2mm;background:repeating-linear-gradient(90deg,#8b5e3c 0 6mm,transparent 6mm 9mm);border-top:1mm solid #666;margin:2mm 6mm 0}
.lis{display:grid;grid-template-columns:repeat(6,1fr);gap:2.5mm}.lc2{border:2px solid #dfe3ea;border-radius:4mm;height:44mm;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1mm;padding:1.5mm}.lc2 img{max-height:32mm;max-width:90%}.lc2 .nopic{width:90%;height:32mm}.lc2 small{font-size:8pt;color:#888}
.know{display:flex;justify-content:space-around;background:#fdf5d8;border-radius:5mm;padding:6mm 3mm;font-size:44pt;font-weight:800}
.try{border:3px dashed #f5a623;border-radius:6mm;background:#fff9ec;padding:3mm 4mm}.tryh{font-weight:800;font-size:16pt;color:#a15c00}.tryh small{font-weight:400;font-size:10pt;color:#555;margin-left:2mm}.tryw{display:flex;justify-content:space-around;margin-top:2mm}.tw{display:flex;align-items:center;gap:3mm}.tw img{max-height:20mm}.tw .nopic{width:24mm;height:20mm}
.wp{background:#fffdf5}.wph{display:flex;gap:4mm;align-items:center;background:linear-gradient(90deg,#ffe07a,#fff3c4);border-radius:6mm;padding:5mm 6mm}.wstar{font-size:40pt}.wph h2{margin:0;font-size:32pt}.wph small{font-size:12pt;color:#5a4a20}
.wpg{display:grid;grid-template-columns:1fr 1fr;gap:5mm;flex:1}.wpc{border:2.5px solid #f2d27a;border-radius:6mm;background:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3mm}.wpc img{max-height:38mm;max-width:80%}.wpc .nopic{width:44mm;height:34mm}.wpc .w{font-size:40pt}
.stars{font-size:12pt;text-align:center}.stars span{font-size:22pt;color:#f5a623;margin:0 1mm}`;
// book: {title, grade, kind:'reading', letters, pics}. only: a letter's lo to print just that letter (no cover).
// Blends (two or more letters) go on a third page, Mix and Read (owner, 4 December 2026).
const mixBlends=l=>(l.blends||[]).filter(b=>b.length>1);
// The Mix and Read page: VC blends (vowel first, "at") and CV blends (consonant first, "ta"), shown as letter balls
// that slide together along an arrow, then all the blends as a train to read. Bright and simple for 3-4 year olds.
function mixPage(book,l,n,i,taught,prev){
 const v=isVowel(l.lo),p={bg:v?C.vBg:C.cBg,fg:v?C.v:C.c};
 const all=mixBlends(l).slice(0,8),vc=all.filter(b=>isVowel(b[0].toLowerCase())),cv=all.filter(b=>!isVowel(b[0].toLowerCase()));
 const ball=c=>`<span class="ball" style="background:${isVowel(c.toLowerCase())?C.v:C.c}">${esc(c)}</span>`;
 const slide=b=>`<div class="sl"><div class="balls">${[...b].map(ball).join('<span class="plus">+</span>')}</div>
  <svg class="arw" viewBox="0 0 200 26" preserveAspectRatio="none"><path d="M8 6 Q100 30 186 8" fill="none" stroke="#f5a623" stroke-width="3" stroke-dasharray="6 5"/><path d="M178 2 L192 8 L180 16" fill="none" stroke="#f5a623" stroke-width="3" stroke-linecap="round"/></svg>
  <div class="mw">${word(b,taught,false)}</div></div>`;
 const card=(list,title,sub,col,bg)=>list.length?`<div class="mc" style="border-color:${col};background:${bg}"><div class="mt" style="background:${col}">${title}</div><small>${sub}</small>${list.slice(0,listOf(l,'try_it').length?1:2).map(slide).join('')}</div>`:'';
 const train=`<div class="train"><span class="eng"><i class="chim"></i><b>${esc(l.letter)}${esc(l.lo)}</b><i class="wh"></i><i class="wh"></i></span>${all.map(b=>`<span class="wag">${word(b,taught,false)}<i class="wh"></i><i class="wh"></i></span>`).join('')}</div><div class="track"></div>`;
 return `<section class="pg mix">${head(l,'Mix and Read',n,l.group,p)}
 <div class="sky"><i class="sun"></i><i class="cloud c1"></i><i class="cloud c2"></i><div><h2>Mix and Read <span style="color:${p.fg}">${esc(l.letter)} ${esc(l.lo)}</span></h2><small>Do the actions, slide the sounds together, and read!</small></div></div>
 <h4><span class="nb">1</span>Slide the sounds together.</h4>
 <div class="mcs">${card(vc,'Vowel first','a vowel, then a consonant',C.v,'#fff4f5')}${card(cv,'Consonant first','a consonant, then a vowel',C.c,'#f2f7fd')}</div>
 <h4><span class="nb">2</span>All aboard! Touch each dot and read the train.</h4>
 ${train}
 <div class="two"><div class="ca"><b>Class activity:</b> two children hold letter cards, walk towards each other doing the actions, and read the blend when they meet.</div><div class="gm"><b>Game:</b> Train reading. Read the wagons slowly, then fast like a train: choo-choo!</div></div>
 ${tryIt(book,l,taught)}
 <div class="tl"><b>Teacher:</b> VC (vowel first) and CV (consonant first) blends use only letters taught so far. Say each sound with its action, slide, then say the blend. Portal code G${l.group}-${esc(l.letter)}-M</div></section>`;
}
const listOf=(l,id)=>(l.extra?.[id]||[]).filter(Boolean);
function tryIt(book,l,taught){const ws=listOf(l,'try_it').slice(0,3);if(!ws.length)return '';
 return `<div class="try"><div class="tryh">⭐ Try it! <small>Read together: touch each dot, then point to the picture.</small></div><div class="tryw">${ws.map(w=>`<div class="tw">${pic(book.pics?.[l.pictures?.words?.[w]]||'',w)}${word(w,taught,false)}</div>`).join('')}</div></div>`;}
// The word page closes a group: 5 or 6 CVC words with pictures, a celebration ("I can read!").
function wordPage(book,l,n,taught){const ws=listOf(l,'word_page').slice(0,6);
 const p={bg:'#fff3c4',fg:'#a15c00'};
 return `<section class="pg wp">${head(l,'Word page',n,l.group,p).replace(/ · Word page · [^<]*/,' · Word page')}
 <div class="wph"><span class="wstar">⭐</span><div><h2>I can read!</h2><small>Group ${l.group} words. Touch each dot, say the sounds, then read the word.</small></div></div>
 <div class="wpg">${ws.map(w=>`<div class="wpc">${pic(book.pics?.[l.pictures?.words?.[w]]||'',w)}${word(w,taught,false)}</div>`).join('')}</div>
 <div class="stars"><b>I can read these words!</b> Colour a star for each word: ${ws.map(()=>'<span>☆</span>').join('')}</div>
 <div class="tl"><b>Teacher:</b> read together first; children who are not blending yet can name the picture. Only letters taught so far. Portal code G${l.group}-W</div></section>`;}
export function printBookHtml(book,{only=null,auto=false}={}){
 const letters=book?.letters||[],out=[];let n=2;
 letters.forEach((l,i)=>{const taught=new Set(letters.slice(0,i+1).flatMap(x=>[...String(x.lo||'').toLowerCase()]));
  if(!only||only===l.lo)out.push(learnPage(book,l,n,taught),findPage(book,l,n+1,i,taught,letters.slice(0,i)),...(mixBlends(l).length?[mixPage(book,l,n+2,i,taught,letters.slice(0,i))]:[]),...(listOf(l,'word_page').length?[wordPage(book,l,n+(mixBlends(l).length?3:2),taught)]:[]));n+=(mixBlends(l).length?3:2)+(listOf(l,'word_page').length?1:0);});
 return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(book?.title||'Book')}</title><style>${CSS}</style></head><body>${only?'':cover(book,letters)}${out.join('')}${auto?'<script>window.onload=()=>setTimeout(()=>print(),300)</script>':''}</body></html>`;
}
