// People › Principals and coordinators (step 6c; owner decisions, 14 December 2026). Pure rules: who may add, edit,
// reset or remove the school's leader and admissions counsellor sign-ins, and the list shown on screen.
// Accounts and grants: leader-accounts.js (the same sign-ins Super Admin creates in Schools & teachers).
//
// Rules (checked on the server):
//  * School management manages every role: School management, Principal, Coordinator, Admissions counsellor.
//  * A principal manages principals, coordinators and admissions counsellors (not School management).
//  * A coordinator sees the list and edits only their own name. Consultants see the list only.
//  * Everyone may fix their own name. Nobody removes themselves, resets their own password or changes their own role.
//  * The school always keeps at least one Principal or School management sign-in.
//  * A person who is a leader in another school too is changed only by School Success (their name and password are
//    shared between schools). Removing them from this school is allowed.
//  * Removed sign-ins are archived for the school (never deleted); Super Admin restores them.
//  * The audit log holds the action and the grant key only: never a name or a mobile number.
import {z} from 'zod';

export const LEADER_TITLES=['School management','Principal','Coordinator','Admissions counsellor'];
export const TOP_TITLES=['School management','Principal'];
export const STARTING_PASSWORD='123456';
const userId=z.string().uuid();
const name=z.string().trim().min(2,'Write the full name (at least 2 letters).').max(160);
const title=z.enum(LEADER_TITLES,{errorMap:()=>({message:'Choose a role.'})});
const password=z.string().min(6,'The starting password needs at least 6 characters.').max(128);
export const leaderActions=[
 z.object({action:z.literal('leaders')}).strict(),
 z.object({action:z.literal('leader-add'),name,title,mobile:z.string().trim().min(10,'Enter a 10-digit mobile number.').max(20),password}).strict(),
 z.object({action:z.literal('leader-edit'),userId,name:name.optional(),title:title.optional()}).strict(),
 z.object({action:z.literal('leader-reset'),userId,password}).strict(),
 z.object({action:z.literal('leader-remove'),userId}).strict()
];

// Which roles this person may add, change and remove. Super Admin and School management: all; Principal: all but
// School management; everyone else: none.
export function managedTitles(a){
 if(a?.isSuperAdmin||a?.leader&&a.title==='School management')return LEADER_TITLES;
 if(a?.leader&&a.title==='Principal')return LEADER_TITLES.filter(t=>t!=='School management');
 return [];
}
export const canManage=(a,t)=>managedTitles(a).includes(t);

const isTop=t=>TOP_TITLES.includes(t);
// leaders: this school's active list [{userId,title,schools}]. Throws a message the person can act on.
export function checkLeaderChange(a,input,leaders){
 const self=Boolean(a?.userId)&&input.userId===a.userId;
 if(input.action==='leader-add'){
  if(!canManage(a,input.title))throw Error('403:'+(managedTitles(a).length?'Only School management can add School management.':'Only School management and the principal can add leaders.'));
  return;
 }
 const target=leaders.find(l=>l.userId===input.userId);
 if(!target)throw Error('404:This person is not a leader of this school. Refresh and try again.');
 const shared=!a?.isSuperAdmin&&target.schools.length>1;
 if(input.action==='leader-edit'){
  const renaming=input.name!==undefined,retitling=input.title!==undefined&&input.title!==target.title;
  if(!renaming&&!retitling)return;
  if(retitling&&self)throw Error('403:You cannot change your own role. Ask '+(a.title==='School management'?'School Success':'School management')+'.');
  if(!self&&!canManage(a,target.title))throw Error('403:You cannot change this person’s details.');
  if(retitling&&!canManage(a,input.title))throw Error('403:Only School management can make someone School management.');
  if(shared)throw Error('403:This person is also a leader at another school. Ask School Success to change their details.');
  if(retitling&&isTop(target.title)&&!isTop(input.title))keepOne(leaders,target);
  return;
 }
 if(self)throw Error('403:'+(input.action==='leader-remove'?'You cannot remove yourself. Ask '+(a.title==='School management'?'School Success':'School management')+'.':'Use Change password on your own profile.'));
 if(!canManage(a,target.title))throw Error('403:You cannot '+(input.action==='leader-remove'?'remove':'reset the password of')+' this person.');
 if(input.action==='leader-reset'){
  if(shared)throw Error('403:This person is also a leader at another school. Ask School Success to reset their password.');
  return;
 }
 if(input.action==='leader-remove'){if(isTop(target.title))keepOne(leaders,target);return;}
 throw Error('Invalid request');
}
function keepOne(leaders,target){
 if(!leaders.some(l=>l.userId!==target.userId&&isTop(l.title)))throw Error('409:The school needs at least one Principal or School management sign-in. Add another one first.');
}

// Removed sign-ins of one school, for Super Admin to restore: [{userId,title,at}]. No names.
export const leaderArchiveKey=school=>'leaderArchive:'+JSON.stringify([school]);
export function readLeaderArchive(value){
 try{const v=typeof value==='string'?JSON.parse(value):value;return Array.isArray(v?.items)?v.items.filter(i=>userId.safeParse(i?.userId).success&&LEADER_TITLES.includes(i.title)):[];}catch{return [];}
}
export function applyLeaderArchive(value,{op,userId:id,title:t,at}){
 const items=readLeaderArchive(value).filter(i=>i.userId!==id);
 if(op==='archive')items.push({userId:id,title:t,at});
 return {items};
}

// The rows on screen: masked mobile, status, and what this person may do with each row.
const ORDER=Object.fromEntries(LEADER_TITLES.map((t,i)=>[t,i]));
export function leaderRows(a,leaders){
 return leaders.map(l=>{
  const self=l.userId===a?.userId,manage=!self&&canManage(a,l.title),shared=!a?.isSuperAdmin&&(l.schools?.length||0)>1;
  const {schools,...row}=l;
  return {...row,self,shared,canEdit:(self||manage)&&!shared,canChangeTitle:manage&&!shared,canReset:manage&&!shared&&Boolean(l.managed),canRemove:manage};
 }).sort((x,y)=>ORDER[x.title]-ORDER[y.title]||String(x.name).localeCompare(String(y.name)));
}
