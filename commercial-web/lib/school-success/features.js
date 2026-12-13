// Per-school feature switches (owner decision, 13 December 2026): new features are off for every school until
// Super Admin switches them on for that school, as School Growth 360° is. Stored in success_config as
// 'feature:<id>:<school>' = {enabled, at, by, consent?}. Nothing else changes when a switch is off: data already saved stays.
export const FEATURES={
 scorecard:{label:'Teacher scorecard',help:'Principal and coordinator: More → Teachers. School management: School and Teachers tabs. Team: Overview → Teacher scorecards.'},
 // Stores parents' names and mobile numbers: switching it on needs Super Admin to confirm the school has parents' consent.
 parentConnect:{label:'Parent connect',help:'Teachers: More → Parents (parents’ numbers, Call and WhatsApp, call log, follow-ups). Principal, coordinator and management: More → Parent connect.',
  consent:'The school has parents’ consent to store their names and mobile numbers for teachers to contact them.'}
};
export const FEATURE_IDS=Object.keys(FEATURES);
export const FEATURE_PREFIX='feature:';
export const featureKey=(id,school)=>FEATURE_PREFIX+id+':'+school;
export const featureOff=id=>'403:'+FEATURES[id].label+' is not switched on for this school. Ask School Success to switch it on.';

// Rows from configStore.list(FEATURE_PREFIX) → {school: {id: {enabled, at, by}}}. Unknown feature ids are ignored.
export function featureTable(rows){
 const out={};
 for(const r of rows||[]){
  const id=FEATURE_IDS.find(f=>r.key.startsWith(FEATURE_PREFIX+f+':'));if(!id)continue;
  const school=r.key.slice((FEATURE_PREFIX+id+':').length);if(!school)continue;
  (out[school]||={})[id]={enabled:Boolean(r.value?.enabled),at:r.value?.at||null,by:r.value?.by||null};
 }
 return out;
}
// {id: true|false} for one school; every feature is false unless switched on.
export const flagsOf=(table,school)=>Object.fromEntries(FEATURE_IDS.map(id=>[id,Boolean(table[school]?.[id]?.enabled)]));

export async function isOn(store,id,school){return Boolean((await store.get(featureKey(id,school)))?.value?.enabled);}
// Flags for the given schools (a school leader's own school or schools). A failed read leaves everything off.
export async function schoolFeatures(store,schools){
 try{const table=featureTable(await store.list(FEATURE_PREFIX));return Object.fromEntries((schools||[]).map(s=>[s,flagsOf(table,s)]));}
 catch{return Object.fromEntries((schools||[]).map(s=>[s,flagsOf({},s)]));}
}
