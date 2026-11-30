// Library pilot switch (owner decision, 30 November 2026). Super Admin turns the Library pilot on per school, for
// every teacher of the school or for chosen teachers only. Stored in School Success settings under one key; nothing
// is shown to teachers or schools that are not switched on. Pure functions: no database access here.
export const PILOT_KEY='libraryPilot';
export const PILOT_SCHOOL_LIMIT=500,PILOT_TEACHER_LIMIT=200;
const text=v=>typeof v==='string'?v.trim():'';

// A clean pilot record from whatever is stored: {schools:{[school]:{on,teachers:'all'|string[],updatedAt,updatedBy}}}.
export function readPilot(value){
 const v=typeof value==='string'?(()=>{try{return JSON.parse(value);}catch{return null;}})():value;
 const schools={};
 if(v&&typeof v.schools==='object'&&v.schools)for(const [school,s] of Object.entries(v.schools)){
  if(!text(school)||!s||typeof s!=='object')continue;
  const teachers=s.teachers==='all'?'all':Array.isArray(s.teachers)?[...new Set(s.teachers.map(text).filter(Boolean))]:'all';
  schools[school]={on:s.on===true,teachers,updatedAt:text(s.updatedAt),updatedBy:text(s.updatedBy)};
 }
 return {schools};
}
// Is the Library pilot open for this school (and, when given, this teacher)?
export function pilotOpen(pilot,school,teacher){
 const s=pilot?.schools?.[school];
 if(!s?.on)return false;
 if(teacher===undefined||s.teachers==='all')return true;
 return s.teachers.includes(teacher);
}
// Schools with the pilot on.
export const pilotSchools=pilot=>Object.entries(pilot?.schools||{}).filter(([,s])=>s.on).map(([school])=>school).sort();

// Applies one Super Admin change: {school, on, teachers:'all'|[names]}. known: schools in the directory;
// teachersOf: active teachers of that school. Throws a message for the user when the change is not allowed.
export function applyPilotChange(prev,input,{known,teachersOf,actor,now}){
 if(!actor?.isSuperAdmin)throw Error('403:Only Super Admin turns the Library pilot on or off');
 const pilot=readPilot(prev),school=text(input?.school);
 if(!school||school.length>1000)throw Error('Choose a school');
 if(!known.includes(school))throw Error(school+' is not in the School Success directory');
 if(typeof input.on!=='boolean')throw Error('Choose on or off');
 let teachers=input.teachers===undefined?(pilot.schools[school]?.teachers||'all'):input.teachers;
 if(teachers!=='all'){
  if(!Array.isArray(teachers))throw Error('Choose every teacher or a list of teachers');
  teachers=[...new Set(teachers.map(text).filter(Boolean))];
  if(teachers.length>PILOT_TEACHER_LIMIT)throw Error('Choose at most '+PILOT_TEACHER_LIMIT+' teachers');
  const unknown=teachers.find(t=>!teachersOf.includes(t));
  if(unknown)throw Error(unknown+' is not an active teacher of '+school);
  if(input.on&&!teachers.length)throw Error('Choose at least one teacher, or every teacher');
 }
 if(!pilot.schools[school]&&Object.keys(pilot.schools).length>=PILOT_SCHOOL_LIMIT)throw Error('Too many pilot schools');
 const before=pilot.schools[school],next={on:input.on,teachers,updatedAt:now,updatedBy:actor.email||''};
 const changed=!before||before.on!==next.on||JSON.stringify(before.teachers)!==JSON.stringify(next.teachers);
 return {pilot:{schools:{...pilot.schools,[school]:next}},changed,audit:input.on?(before?.on?'library-pilot-teachers':'library-pilot-on'):'library-pilot-off'};
}
