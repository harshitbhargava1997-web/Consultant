// Academic planner (owner decision, 7 December 2026). The school year a principal, coordinator or owner plans for
// their school (the School Success team can plan on the school's behalf): activities, exams, holidays, events and
// working Saturdays, each for the whole school, one NEP stage or chosen grades. A draft is edited freely; teachers
// see only what was last published, in their app under More → School calendar. Indian context: April–March
// session by default, NEP stages, CBSE-style exam names, Indian national holidays, festivals and observance days
// suggested when a session is started (every suggested date is marked so the school checks it).
// Pure: storage is academic-planner-store.js, the API is app/api/school-success/academic-planner.
import {z} from 'zod';

export const PLANNER_GRADES=['Nursery','LKG','UKG','Grade 1','Grade 2','Grade 3','Grade 4','Grade 5','Grade 6','Grade 7','Grade 8'];
// NEP 2020 stages, as far as School Success classes go.
export const STAGES={found:{name:'Foundational',hi:'आधारभूत',grades:['Nursery','LKG','UKG','Grade 1','Grade 2'],span:'Nursery to Grade 2'},
 prep:{name:'Preparatory',hi:'प्रारंभिक',grades:['Grade 3','Grade 4','Grade 5'],span:'Grade 3 to 5'},
 mid:{name:'Middle',hi:'मध्य',grades:['Grade 6','Grade 7','Grade 8'],span:'Grade 6 to 8'}};
export const KINDS={activity:['Activity','गतिविधि'],exam:['Exam','परीक्षा'],holiday:['Holiday','अवकाश'],event:['Event','कार्यक्रम'],working:['Working Saturday','कार्य दिवस (शनिवार)']};
export const ACTIVITY_TYPES=['Special day','Festival celebration','Assembly','Competition','Sports and games','Art and craft','Music and dance','Field trip','Club activity','Workshop or guest talk','Health and safety','Parent activity','Assessment week','Other'];
export const EXAM_TYPES=['Unit test','Periodic test','Term exam','Half-yearly','Annual','Other'];
export const HOLIDAY_TYPES=['National holiday','Festival','Summer vacation','Winter vacation','Autumn break','Additional holiday'];
export const EVENT_TYPES=['Parent-teacher meeting','Annual day','Sports day','Orientation','Teacher training','Result day','Admissions','Other'];
export const TYPES={activity:ACTIVITY_TYPES,exam:EXAM_TYPES,holiday:HOLIDAY_TYPES,event:EVENT_TYPES,working:['Working Saturday']};
export const LIMITS={items:400,name:120,note:300,days:92,sessionDays:400};

const day=z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(d=>!Number.isNaN(Date.parse(d+'T00:00:00Z')),'Choose a valid date.');
const text=max=>z.string().trim().max(max);
export const days=(a,b)=>Math.round((Date.parse(b+'T00:00:00Z')-Date.parse(a+'T00:00:00Z'))/86400000);
export const addDays=(d,n)=>new Date(Date.parse(d+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
export const plannerItem=z.object({
 id:z.string().regex(/^[\w-]{1,40}$/),
 kind:z.enum(Object.keys(KINDS)),
 type:text(40),
 name:text(LIMITS.name).min(1,'Give each entry a name.'),
 from:day,to:day,
 tentative:z.boolean().default(false),
 scope:z.enum(['all','found','prep','mid','grades']),
 grades:z.array(z.enum(PLANNER_GRADES)).max(PLANNER_GRADES.length).default([]),
 note:text(LIMITS.note).default(''),
 suggested:z.boolean().default(false),
}).strict().superRefine((v,ctx)=>{
 if(v.to<v.from)ctx.addIssue({code:'custom',message:'"'+v.name+'" ends before it starts.'});
 if(days(v.from,v.to)>LIMITS.days)ctx.addIssue({code:'custom',message:'"'+v.name+'" is longer than '+LIMITS.days+' days.'});
 if(!TYPES[v.kind].includes(v.type))ctx.addIssue({code:'custom',message:'Choose what kind of '+KINDS[v.kind][0].toLowerCase()+' "'+v.name+'" is.'});
 if(v.scope==='grades'&&!v.grades.length)ctx.addIssue({code:'custom',message:'Choose the grades for "'+v.name+'".'});
 if(v.kind!=='exam'&&v.tentative)ctx.addIssue({code:'custom',message:'Only exams can be tentative.'});
});
export const session=z.object({start:day,end:day}).strict().refine(s=>s.end>s.start&&days(s.start,s.end)<=LIMITS.sessionDays,'The session must end after it starts and last at most 13 months.');
const school=z.string().trim().min(1).max(200);
export const plannerRequest=z.discriminatedUnion('action',[
 z.object({action:z.literal('read'),school,start:day.optional()}).strict(),
 z.object({action:z.literal('create'),school,session,suggestions:z.boolean().default(true)}).strict(),
 z.object({action:z.literal('save'),school,start:day,revision:z.string().min(1).max(100),session,items:z.array(plannerItem).max(LIMITS.items)}).strict(),
 z.object({action:z.literal('publish'),school,start:day,revision:z.string().min(1).max(100)}).strict(),
 z.object({action:z.literal('calendar')}).strict(),
 z.object({action:z.literal('overview')}).strict(),
]);

export const plannerKey=(school,start)=>'academicPlanner:'+JSON.stringify([school,start]);
export const plannerIndexKey=school=>'academicPlanners:'+JSON.stringify([school]);
// Part 2 (owner decision, 7 December 2026): a small summary per school, written on every publish, so reports can
// leave out the school's planner holidays and the team can see every school's planner at a glance.
export const SUMMARY_PREFIX='academicPlannerSummary:';
export const plannerSummaryKey=school=>SUMMARY_PREFIX+JSON.stringify([school]);
export const sessionName=s=>s.start.slice(0,4)+'–'+String(Number(s.start.slice(0,4))+1).slice(2);
// The session a date falls in, or else the latest one that started before it, or else the first.
export function currentSession(sessions,today){
 const list=[...sessions].sort((a,b)=>a.start.localeCompare(b.start));
 return list.find(s=>today>=s.start&&today<=s.end)||list.filter(s=>s.start<=today).pop()||list[0]||null;
}
// The usual Indian school year: 1 April to 31 March.
export function defaultSession(today){const y=Number(today.slice(0,4))-(today.slice(5)<'04-01'?1:0);return {start:y+'-04-01',end:(y+1)+'-03-31'};}

// ---- Suggested dates for a new session --------------------------------------------------------------------------
// Fixed dates every year. Festival dates move: those below come from the Central Government holiday lists for 2026
// and 2027 (published by DoPT; Islamic festivals depend on the moon). Years not listed get only the fixed dates,
// and the school adds its festivals. Every suggestion is marked so the school checks it before publishing.
const FIXED_HOLIDAYS=[['01-26','Republic Day'],['08-15','Independence Day'],['10-02','Gandhi Jayanti'],['12-25','Christmas']];
const SPECIAL_DAYS=[['01-12','National Youth Day (Swami Vivekananda Jayanti)'],['01-23','Parakram Diwas (Netaji Subhas Chandra Bose Jayanti)'],['02-28','National Science Day'],['06-21','International Yoga Day'],['09-05','Teachers’ Day'],['09-14','Hindi Diwas'],['10-31','Rashtriya Ekta Diwas'],['11-14','Children’s Day'],['12-22','National Mathematics Day']];
export const FESTIVALS={
 2026:[['2026-03-04','Holi'],['2026-04-03','Good Friday'],['2026-05-27','Id-ul-Zuha (Bakrid)'],['2026-06-26','Muharram'],['2026-10-20','Dussehra'],['2026-11-08','Diwali (Deepavali)'],['2026-11-24','Guru Nanak Jayanti']],
 2027:[['2027-01-14','Makar Sankranti / Pongal'],['2027-03-10','Id-ul-Fitr'],['2027-03-23','Holi'],['2027-03-26','Good Friday'],['2027-05-17','Id-ul-Zuha (Bakrid)'],['2027-06-16','Muharram'],['2027-10-29','Diwali (Deepavali)'],['2027-11-14','Guru Nanak Jayanti']],
};
export function suggestions({start,end}){
 const out=[],y0=Number(start.slice(0,4)),y1=Number(end.slice(0,4)),inside=d=>d>=start&&d<=end;
 let n=0;const add=(kind,type,name,from,to=from)=>{if(inside(from))out.push({id:'s'+(++n),kind,type,name,from,to:to>end?end:to,tentative:false,scope:'all',grades:[],note:'',suggested:true});};
 for(let y=y0;y<=y1;y++){
  for(const [md,name] of FIXED_HOLIDAYS)add('holiday','National holiday',name,y+'-'+md);
  for(const [d,name] of FESTIVALS[y]||[])add('holiday','Festival',name,d);
  for(const [md,name] of SPECIAL_DAYS)add('activity','Special day',name,y+'-'+md);
  add('holiday','Summer vacation','Summer vacation',y+'-05-15',y+'-06-30');
  add('holiday','Winter vacation','Winter vacation',y+'-12-26',(y+1)+'-01-05');
 }
 return out.sort((a,b)=>a.from.localeCompare(b.from)||a.id.localeCompare(b.id));
}
export const festivalYearsMissing=({start,end})=>{const m=[];for(let y=Number(start.slice(0,4));y<=Number(end.slice(0,4));y++)if(!FESTIVALS[y])m.push(y);return m;};

// ---- Who sees what ------------------------------------------------------------------------------------------------
export const appliesTo=(item,grades)=>item.scope==='all'||!grades?.length||(item.scope==='grades'?item.grades.some(g=>grades.includes(g)):grades.some(g=>STAGES[item.scope].grades.includes(g)));
export const inStage=(item,stage)=>stage==='all'||item.scope==='all'||item.scope===stage||(item.scope==='grades'&&item.grades.some(g=>STAGES[stage].grades.includes(g)));
export function forWho(item,language='en'){
 const hi=language==='hi';
 if(item.scope==='all')return hi?'पूरा विद्यालय':'Whole school';
 if(item.scope==='grades')return item.grades.length>3?item.grades[0]+' – '+item.grades[item.grades.length-1]:item.grades.join(', ');
 return hi?STAGES[item.scope].hi+' चरण':STAGES[item.scope].name+' stage';
}
export const onDay=(items,iso)=>items.filter(i=>iso>=i.from&&iso<=i.to);
export const sorted=items=>[...items].sort((a,b)=>a.from.localeCompare(b.from)||a.to.localeCompare(b.to)||a.name.localeCompare(b.name));
export function upcoming(items,today,daysAhead=30){const until=addDays(today,daysAhead);return sorted(items.filter(i=>i.to>=today&&i.from<=until));}
// The teacher's Home line: entries for their classes from today to two days ahead (owner decision, 7 December 2026).
export const soonFor=(items,grades,today,daysAhead=2)=>items&&today?upcoming(items.filter(i=>appliesTo(i,grades)),today,daysAhead):[];

// ---- Draft, publish and what changed ------------------------------------------------------------------------------
const MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
export const shortDate=d=>Number(d.slice(8))+' '+MON[Number(d.slice(5,7))-1];
export const dates=i=>i.from===i.to?shortDate(i.from):shortDate(i.from)+' – '+shortDate(i.to);
const same=(a,b)=>['kind','type','name','from','to','tentative','scope','note'].every(k=>a[k]===b[k])&&a.grades.join()===b.grades.join();
// What changed for teachers since the last publish, in plain words: "Added: Spell bee (16 Dec)".
export function changes(before,after){
 const old=new Map((before||[]).map(i=>[i.id,i])),now=new Map(after.map(i=>[i.id,i])),out=[];
 for(const i of sorted(after)){const o=old.get(i.id);
  if(!o)out.push('Added: '+i.name+' ('+dates(i)+')');
  else if(o.from!==i.from||o.to!==i.to)out.push('Moved: '+i.name+' to '+dates(i)+' (was '+dates(o)+')');
  else if(!same(o,i))out.push('Changed: '+i.name+' ('+dates(i)+')');}
 for(const o of sorted(before||[]))if(!now.has(o.id))out.push('Removed: '+o.name+' ('+dates(o)+')');
 return out;
}
export function newPlanner({school,session:s,by,at,suggest=true}){
 return {school,session:s,draft:{items:suggest?suggestions(s):[],at,by:{name:by}},published:null,history:[]};
}
export function saveDraft(record,{session:s,items,by,at}){
 const ids=new Set();for(const i of items){if(ids.has(i.id))throw Error('Two entries share one id. Refresh and try again.');ids.add(i.id);}
 return {...record,session:s,draft:{items:sorted(items),at,by:{name:by}}};
}
export function publish(record,{by,at}){
 const before=record.published?.items||null,list=changes(before,record.draft.items);
 if(record.published&&!list.length)throw Error('Nothing has changed since the last publish.');
 const version=(record.published?.version||0)+1;
 const history=record.published?[{version:record.published.version,at:record.published.at,by:record.published.by,items:record.published.items},...(record.history||[])].slice(0,10):[];
 return {...record,published:{items:record.draft.items,at,by:{name:by},version,changes:before?list:['Published for the first time']},history};
}
export const unpublished=record=>record?.published?changes(record.published.items,record.draft.items):record?['Not published yet']:[];
// What each person is shown. Teachers get only the published calendar; editors also get the draft.
export function shownPlanner(record,{editor}){
 if(!record)return null;
 const pub=record.published&&{items:editor?record.published.items:record.published.items.map(({suggested,...i})=>i),at:record.published.at,by:record.published.by,version:record.published.version,changes:record.published.changes};
 return editor?{school:record.school,session:record.session,draft:record.draft,published:pub,pending:unpublished(record),versions:(record.history||[]).length}:{school:record.school,session:record.session,published:pub};
}

// ---- WhatsApp message --------------------------------------------------------------------------------------------
export function plannerMessage({school,session:s,items,today,changes:list=[],stage='all'}){
 const next=upcoming(items.filter(i=>inStage(i,stage)),today,30).slice(0,8);
 return ['*School calendar · '+school+'*',
  'Session '+sessionName(s)+(stage==='all'?'':' · '+STAGES[stage].name+' stage'),'',
  ...(list.length&&list[0]!=='Published for the first time'?['*What changed*',...list.slice(0,6).map(c=>'• '+c),'']:[]),
  '*Coming up*',...(next.length?next.map(i=>'• '+dates(i)+' · '+i.name+(i.tentative?' (tentative)':'')+(i.scope==='all'?'':' · '+forWho(i))):['• Nothing in the next 30 days']),'',
  'The full planner is in the attached PDF. Teachers also see it in the app: More → School calendar.'].join('\n');
}
// Plain file name, like the other School Success downloads.
export const plannerFileName=(school,s,stage='all')=>('Academic planner '+sessionName(s).replace('–','-')+' - '+school+(stage==='all'?'':' - '+STAGES[stage].name+' stage')).replace(/[^\p{L}\p{N} .,()&'-]+/gu,' ').replace(/\s+/g,' ').trim()+'.pdf';

// ---- Part 2: reports and the team's overview -------------------------------------------------------------------
// Days off for the whole school: published holidays for the whole school, day by day. Stage or grade holidays are
// left out: a teacher may teach other classes that day.
export function holidayDates(items){
 const out=new Set();
 for(const i of items||[])if(i.kind==='holiday'&&i.scope==='all')for(let d=i.from;d<=i.to;d=addDays(d,1))out.add(d);
 return [...out].sort();
}
export function summaryAfterPublish(previous,record){
 const pub=record.published,s=record.session;
 const sessions={...(previous?.sessions||{}),[s.start]:{start:s.start,end:s.end,holidays:holidayDates(pub.items),version:pub.version,publishedAt:pub.at,by:pub.by?.name||'',entries:pub.items.length,exams:pub.items.filter(i=>i.kind==='exam').length}};
 const kept=Object.keys(sessions).sort().slice(-20);
 return {school:record.school,sessions:Object.fromEntries(kept.map(k=>[k,sessions[k]]))};
}
// rows: [{key,value}] from the summary settings → {school: [holiday dates]} for report working days.
export function plannerCalendars(rows){
 const out={};
 for(const r of rows||[]){const school=r.value?.school;if(!school)continue;
  out[school]=[...new Set([...(out[school]||[]),...Object.values(r.value.sessions||{}).flatMap(x=>x.holidays||[])])].sort();}
 return out;
}
// The team's overview row for one school: the session today falls in, else the latest.
export function overviewRow(school,summary,today){
 const list=Object.values(summary?.sessions||{});
 const cur=currentSession(list,today);
 return cur?{school,session:{start:cur.start,end:cur.end},version:cur.version,publishedAt:cur.publishedAt,by:cur.by,entries:cur.entries,exams:cur.exams,holidays:cur.holidays.length}:{school,session:null};
}
// Holidays and exams on a day for a teacher's classes: the lesson-plan form's note.
export const plannerNotesFor=(items,grades,from,to=from)=>sorted((items||[]).filter(i=>(i.kind==='holiday'||i.kind==='exam')&&i.to>=from&&i.from<=to&&appliesTo(i,grades)));
// "26 Dec – 5 Jan" style ranges for a list of dates (report PDF).
export function dateRanges(list){
 const d=[...new Set(list)].sort(),out=[];
 for(let i=0;i<d.length;){let j=i;while(j+1<d.length&&d[j+1]===addDays(d[j],1))j++;out.push(i===j?shortDate(d[i])+' '+d[i].slice(0,4):shortDate(d[i])+(d[i].slice(0,4)===d[j].slice(0,4)?'':' '+d[i].slice(0,4))+' – '+shortDate(d[j])+' '+d[j].slice(0,4));i=j+1;}
 return out;
}
