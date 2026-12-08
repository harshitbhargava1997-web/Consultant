// School Growth 360° monthly report (stage 2, 8 December 2026). Pure: the route reads the rows, this works out the
// numbers. Counts only: no parent, child, student or teacher names leave this module. A number that cannot be worked
// out (nothing recorded) is null and shown as "–", never guessed.
import {istMonth,renewalSummary,referralResults,STAGE_LABELS,CHANNEL_KINDS,EXIT_REASONS,RENEWAL_LABELS} from './growth.js';
import {playbook} from './growth-playbooks.js';

export function monthBounds(month){
 const [y,m]=month.split('-').map(Number),last=new Date(Date.UTC(y,m,0)).getUTCDate();
 return {from:month+'-01',to:month+'-'+String(last).padStart(2,'0')};
}
export function monthLabel(month){
 const [y,m]=month.split('-').map(Number);
 return new Date(Date.UTC(y,m-1,1)).toLocaleDateString('en-IN',{month:'long',year:'numeric',timeZone:'UTC'});
}
const SOURCES={public_form:'Form link or QR code',staff_recorded:'Recorded by the school',teacher_recorded:'Recorded by teachers'};
const median=list=>{if(!list.length)return null;const s=[...list].sort((a,b)=>a-b),h=s.length>>1;return s.length%2?s[h]:(s[h-1]+s[h])/2;};
const round1=n=>n==null?null:Math.round(n*10)/10;
const per=(a,b)=>a>0&&b>0?Math.round(a/b):null;
const norm=t=>String(t||'').trim().toLowerCase().replace(/\s+/g,' ');

export function monthlyReport({school,month,season,targets=[],enquiries=[],events=[],campaigns=[],tallies=[],channels=[],renewals=[],referrals=[],reviews=[]}){
 const {from,to}=monthBounds(month),inMonth=ts=>Boolean(ts)&&istMonth(ts)===month;
 const real=enquiries.filter(e=>e.stage!=='prospect');
 const fresh=real.filter(e=>inMonth(e.created_at));
 const chan=new Map(channels.map(c=>[c.id,c])),camp=new Map(campaigns.map(c=>[c.id,c]));

 // Where this month's enquiries came from: the channel (form link) when there is one, else who recorded it.
 const sources={};
 for(const e of fresh){
  const c=e.channel_id&&chan.get(e.channel_id);
  const key=c?c.kind==='referral'?'Referral links':c.name+' ('+(CHANNEL_KINDS[c.kind]||c.kind)+')':SOURCES[e.consent_source]||'Other';
  sources[key]=(sources[key]||0)+1;
 }
 const visitedIds=new Set(events.filter(v=>v.kind==='stage'&&v.to_stage==='visited'&&inMonth(v.created_at)).map(v=>v.enquiry_id));
 const admitted=real.filter(e=>e.stage==='admitted'&&inMonth(e.closed_at));
 const lost=real.filter(e=>e.stage==='lost'&&inMonth(e.closed_at)),lostReasons={};
 for(const e of lost)lostReasons[e.lost_reason]=(lostReasons[e.lost_reason]||0)+1;

 // First response: hours from the enquiry to the first call or stage change, against the season's target.
 const targetHours=season?.response_target_hours??24;
 const hours=fresh.filter(e=>e.first_contacted_at).map(e=>(Date.parse(e.first_contacted_at)-Date.parse(e.created_at))/3600000).filter(h=>h>=0);
 const response={contacted:hours.length,notYet:fresh.filter(e=>!e.first_contacted_at&&e.stage==='new').length,medianHours:round1(median(hours)),
  withinTarget:hours.filter(h=>h<=targetHours).length,targetHours};

 // Spend recorded this month (the spend count on campaigns), and what it bought this month.
 const monthTallies=tallies.filter(t=>inMonth(t.recorded_at));
 const spendBy={};for(const t of monthTallies)if(t.metric==='spend_inr')spendBy[t.campaign_id]=(spendBy[t.campaign_id]||0)+t.delta;
 const spend=Math.max(0,Object.values(spendBy).reduce((a,b)=>a+b,0));

 const campaignRows=campaigns.filter(c=>c.starts_on<=to&&c.ends_on>=from).map(c=>{
  const counts={};for(const t of monthTallies)if(t.campaign_id===c.id&&t.metric!=='spend_inr')counts[t.metric]=(counts[t.metric]||0)+t.delta;
  for(const k of Object.keys(counts))if(counts[k]<0)counts[k]=0;
  const enq=fresh.filter(e=>e.campaign_id===c.id).length,joined=real.filter(e=>e.campaign_id===c.id&&e.stage==='admitted').length,sp=Math.max(0,spendBy[c.id]||0);
  return {name:c.name,playbook:playbook(c.playbook)?.name||c.playbook,startsOn:c.starts_on,endsOn:c.ends_on,enquiries:enq,admittedSeason:joined,spend:sp,costPerEnquiry:per(sp,enq),counts};
 });

 // Seats: admitted this season against each class's target (class names matched as typed, ignoring case).
 const seats=targets.map(t=>{const n=real.filter(e=>e.stage==='admitted'&&norm(e.child_grade)===norm(t.grade)).length;return {grade:t.grade,target:t.seats_target,admitted:n,open:Math.max(0,t.seats_target-n)};});
 const seatTotals=seats.reduce((a,s)=>({target:a.target+s.target,admitted:a.admitted+s.admitted}),{target:0,admitted:0});

 const referralRows=referrals.map(r=>({...referralResults(r,enquiries),thanked:Boolean(r.thanked_at),rewarded:Boolean(r.rewarded_at)}));
 const referral={referrers:referrals.length,active:referralRows.filter(r=>r.enquiries>0).length,
  enquiriesMonth:fresh.filter(e=>e.referral_id).length,admittedSeason:referralRows.reduce((a,r)=>a+r.admitted,0),
  thanked:referralRows.filter(r=>r.thanked).length,rewarded:referralRows.filter(r=>r.rewarded).length};

 // Google reviews: the last count recorded by the end of the month against the last one before the month began.
 const sorted=[...reviews].sort((a,b)=>a.recorded_on.localeCompare(b.recorded_on));
 const end=[...sorted].reverse().find(r=>r.recorded_on<=to)||null,start=[...sorted].reverse().find(r=>r.recorded_on<from)||sorted.find(r=>r.recorded_on>=from&&r.recorded_on<=to)||null;
 const review=end?{count:end.review_count,rating:end.rating==null?null:Number(end.rating),recordedOn:end.recorded_on,
  added:start&&start!==end?end.review_count-start.review_count:null,since:start&&start!==end?start.recorded_on:null}:null;

 return {school,month,label:monthLabel(month),from,to,season:season?{label:season.label,startsOn:season.starts_on,endsOn:season.ends_on}:null,
  enquiries:{month:fresh.length,season:real.length,visits:visitedIds.size,admitted:admitted.length,lost:lost.length,open:real.filter(e=>!['admitted','lost'].includes(e.stage)).length,
   admittedSeason:real.filter(e=>e.stage==='admitted').length,sources,lostReasons},
  response,spend:{month:spend,costPerEnquiry:per(spend,fresh.length),costPerAdmission:per(spend,admitted.length)},
  campaigns:campaignRows,seats,seatTotals,renewals:renewalSummary(renewals,season?.renewal_target_pct),referral,review};
}

const dash=n=>n==null?'–':String(n);
const inr=n=>n==null?'–':'₹'+Number(n).toLocaleString('en-IN');
// Plain text for Copy text and the WhatsApp message (counts only).
export function reportText(r){
 const out=[`School Growth 360° · ${r.school} · ${r.label}`,
  `Enquiries: ${r.enquiries.month} this month (${r.enquiries.season} this season) · Visits: ${r.enquiries.visits} · Admitted: ${r.enquiries.admitted} (${r.enquiries.admittedSeason} this season) · Lost: ${r.enquiries.lost}`,
  `First call: ${r.response.withinTarget} of ${r.response.contacted} within ${r.response.targetHours} hours${r.response.medianHours!=null?' · usually '+r.response.medianHours+' hours':''}${r.response.notYet?' · '+r.response.notYet+' not called yet':''}`];
 if(r.spend.month)out.push(`Spend: ${inr(r.spend.month)} · per enquiry (all enquiries) ${inr(r.spend.costPerEnquiry)} · per admission ${inr(r.spend.costPerAdmission)}`);
 if(r.seatTotals.target)out.push(`Seats: ${r.seatTotals.admitted} of ${r.seatTotals.target} filled`);
 if(r.renewals.total)out.push(`Renewals: ${r.renewals.byStatus.confirmed} of ${r.renewals.total} confirmed (${dash(r.renewals.confirmedPct)}%${r.renewals.targetPct!=null?', target '+r.renewals.targetPct+'%':''}) · ${r.renewals.byStatus.undecided} undecided · ${r.renewals.byStatus.leaving} leaving`);
 if(r.referral.referrers)out.push(`Referrals: ${r.referral.enquiriesMonth} ${r.referral.enquiriesMonth===1?'enquiry':'enquiries'} this month from ${r.referral.referrers} referring ${r.referral.referrers===1?'family':'families'} · ${r.referral.admittedSeason} joined this season`);
 if(r.review)out.push(`Google reviews: ${r.review.count}${r.review.rating!=null?' · rating '+r.review.rating:''}${r.review.added!=null?' · '+(r.review.added>=0?'+':'')+r.review.added+' since '+r.review.since:''}`);
 return out.join('\n');
}
export {STAGE_LABELS,EXIT_REASONS,RENEWAL_LABELS};
