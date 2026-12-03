// Connect targets (owner decision, 30 November 2026). Super Admin sets the least each school needs: one minimum of
// connected calls per school per week, and special schools with their own minimum (optionally until a date).
// Consultants can plan more calls for a school in a week ("My call plan"), never fewer than the minimum. A school's
// target for the week is the higher of its minimum and the largest plan any of its consultants made.
// Stored as School Success settings: connectTargets, and callPlan:<Monday>:<userId> for each consultant's week.
import {z} from 'zod';

export const DEFAULT_MINIMUM=2; // the earlier fixed rule: two connected calls per school per week
export const MAX_CALLS=10;
// "Tried enough" (owner decision, 3 December 2026): unanswered attempts at a school in a week after which it shows as
// "Tried, not reached" instead of below target, and leaves the To connect list. Set by Super Admin.
export const DEFAULT_TRIES=3;
export const SETTINGS_KEY='connectTargets';
export const planKey=(week,userId)=>'callPlan:'+week+':'+userId;
export const planPrefix=week=>'callPlan:'+week+':';

const day=z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(s=>Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s,'Invalid date');
const calls=z.number().int().min(0).max(MAX_CALLS);
export const targetSettingsSchema=z.object({
 minimum:calls,
 tries:z.number().int().min(1).max(MAX_CALLS).default(DEFAULT_TRIES),
 special:z.array(z.object({school:z.string().trim().min(1).max(1000),minimum:calls,until:z.union([day,z.literal('')]).default('')}).strict()).max(300).default([])
}).strict().superRefine((v,ctx)=>{
 const seen=new Set();
 v.special.forEach((s,i)=>{if(seen.has(s.school))ctx.addIssue({code:'custom',path:['special',i,'school'],message:s.school+' is listed twice'});seen.add(s.school);});
});
export const planInputSchema=z.object({week:day,schools:z.record(z.string().trim().min(1).max(1000),calls)}).strict()
 .refine(v=>Object.keys(v.schools).length<=500,'Too many schools');

export function readSettings(value){
 try{const v=typeof value==='string'?JSON.parse(value):value;if(!v)return {minimum:DEFAULT_MINIMUM,tries:DEFAULT_TRIES,special:[]};const {minimum,tries,special}=targetSettingsSchema.parse({minimum:v.minimum,tries:v.tries??DEFAULT_TRIES,special:v.special||[]});return {minimum,tries,special};}
 catch{return {minimum:DEFAULT_MINIMUM,tries:DEFAULT_TRIES,special:[]};}
}
// A special school's minimum applies until (and including) its end date; after that the default applies again.
export function minimumFor(school,settings,today){
 const s=(settings?.special||[]).find(x=>x.school===school&&(!x.until||x.until>=today));
 return s?s.minimum:settings?settings.minimum:DEFAULT_MINIMUM;
}
export const specialFor=(school,settings,today)=>(settings?.special||[]).find(x=>x.school===school&&(!x.until||x.until>=today))||null;
// plans: [{userId,schools:{school:n}}] for one week.
export function plannedFor(school,plans){return Math.max(0,...(plans||[]).map(p=>Number(p.schools?.[school])||0));}
export function targetFor(school,settings,plans,today){return Math.max(minimumFor(school,settings,today),plannedFor(school,plans));}
// The function also carries .tries, so every view that gets the targets gets the "tried enough" number with them.
export const targetFunction=(settings,plans,today)=>Object.assign(school=>targetFor(school,settings,plans,today),{tries:settings?.tries||DEFAULT_TRIES});

// A consultant's plan for the week: only their schools, never below a school's minimum. Returns the plan to store
// (schools planned above the minimum only) or throws a message for the consultant.
export function checkPlan(input,{allowed,settings,today,week}){
 const plan=planInputSchema.parse(input);
 if(plan.week!==week)throw Error('You can plan calls for this week only');
 const own=new Set(allowed),out={};
 for(const [school,n] of Object.entries(plan.schools)){
  if(!own.has(school))throw Error('403:'+school+' is not one of your schools');
  const min=minimumFor(school,settings,today);
  if(n<min)throw Error(school+' needs at least '+min+' connected '+(min===1?'call':'calls')+' this week');
  if(n>min)out[school]=n;
 }
 return {week,schools:out};
}
// "Plan 6 · minimum 4" for one consultant's schools.
export function planSummary(schools,settings,plan,today){
 let minimum=0,planned=0;
 for(const s of schools){const m=minimumFor(s,settings,today);minimum+=m;planned+=Math.max(m,Number(plan?.schools?.[s])||0);}
 return {minimum,planned};
}
