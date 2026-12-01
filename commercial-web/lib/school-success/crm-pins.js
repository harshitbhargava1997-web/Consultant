// Pinned schools (owner decision, 1 December 2026). Each staff member pins the schools they work with most; pinned
// schools come first in the School CRM school list and in the School filter at the top of every page. Pins belong
// to the person (saved with their account, so they follow them across phone and laptop), not to the school.
// Stored as the School Success setting crmPins:<sha256(email)> → {schools:[…], updatedAt}. No school data is copied.
export const MAX_PINS=50;
export function readPins(value){
 const list=Array.isArray(value?.schools)?value.schools:[];
 return [...new Set(list.filter(s=>typeof s==='string'&&s.trim()&&s.length<=1000))].slice(0,MAX_PINS);
}
// Pin (added at the end, in the order pinned) or unpin one school.
export function applyPin(value,school,pinned){
 if(typeof school!=='string'||!school.trim()||school.length>1000)throw Error('Choose a school');
 if(typeof pinned!=='boolean')throw Error('Say whether to pin or unpin the school');
 const list=readPins(value).filter(s=>s!==school);
 if(pinned){if(list.length>=MAX_PINS)throw Error('You can pin up to '+MAX_PINS+' schools. Unpin one first.');list.push(school);}
 return list;
}
// The schools in display order: pinned first (in pin order), then the rest as given.
export function pinnedFirst(schools,pins){
 const pinned=(pins||[]).filter(s=>schools.includes(s)),set=new Set(pinned);
 return {pinned,others:schools.filter(s=>!set.has(s))};
}
