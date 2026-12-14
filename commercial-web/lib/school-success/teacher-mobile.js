// Teacher sign-in with mobile number + PIN on schoolsuccess.in (owner decision, 14 December 2026; "Option 1").
// An optional extra next to the school link: the link keeps working and nothing about it changes.
//
// Rules:
//  * Works only for a teacher whose mobile the school saved in People › Teachers, and who has already set their own
//    PIN on the school link. A teacher still on the school's starting PIN signs in on the link first (otherwise anyone
//    who knew a teacher's mobile could sign in with the starting PIN and choose a PIN for them).
//  * The answer never says whether a number exists: a wrong mobile, a wrong PIN, a locked PIN and a teacher who has
//    no own PIN yet all get the same message. An unknown number still costs one PIN check, so timing does not tell.
//  * The PIN lockout is the school link's own (5 wrong tries lock that teacher for 15 minutes).
//  * Archived teachers and archived schools are refused (the school link refuses them too).
//  * One mobile belongs to one teacher within a school (People refuses a second). The same number in two schools is
//    the same teacher; they choose the school after their PIN is checked.
//  * The session is the school link's own session, so the teacher lands on their school link, signed in.
export const MOBILE_SIGNIN_FAILED='401:Mobile number or PIN is not right. Mobile sign-in works once your school has saved your mobile number and you have set your own PIN on your school link. After 5 wrong tries, wait 15 minutes.';

const CONTACTS_PREFIX='teacherContacts:';
// rows: [{key:'teacherContacts:["School"]', value:{teachers:{Name:{mobile}}}}] → [{school, teacher}] with this mobile.
export function teachersWithMobile(rows,mobile){
 if(!/^[6-9][0-9]{9}$/.test(String(mobile||'')))return [];
 const out=[];
 for(const r of rows||[]){
  if(!String(r?.key||'').startsWith(CONTACTS_PREFIX))continue;
  let school='';try{school=JSON.parse(r.key.slice(CONTACTS_PREFIX.length))[0];}catch{continue;}
  if(typeof school!=='string'||!school)continue;
  const teachers=r.value?.teachers&&typeof r.value.teachers==='object'?r.value.teachers:{};
  for(const [teacher,c] of Object.entries(teachers))if(c?.mobile===mobile)out.push({school,teacher});
 }
 return out.sort((a,b)=>a.school.localeCompare(b.school)||a.teacher.localeCompare(b.teacher)).slice(0,10);
}
// People: the other teacher of this school who already has this mobile, or ''.
export function mobileTakenBy(contacts,teacher,mobile){
 if(!mobile)return '';
 const teachers=contacts?.teachers&&typeof contacts.teachers==='object'?contacts.teachers:{};
 return Object.entries(teachers).find(([name,c])=>name!==teacher&&c?.mobile===mobile)?.[0]||'';
}
