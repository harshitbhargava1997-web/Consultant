// School Growth 360°, "Promote" kit (owner's answers, 9 December 2026). For the School Success team, the school's
// leaders and the admissions counsellor. The school fills a facts card once; for each kind of material (brochure,
// poster, WhatsApp, ads, video script...) the portal builds instructions to paste into the team's own AI chat. The
// reply is pasted back and kept as a draft, which a person reads and edits before anything is printed or posted.
// The portal never calls an AI and never names one to schools ("Copy for your AI chat").
//
// What goes into a prompt: the facts card (what the school already publishes), the chosen campaign (playbook, dates,
// area) and the season's classes. Never a family's or student's name, phone number or photo. Missing facts become
// [placeholders] the team fills in; the instructions forbid invented numbers, results, ranks, fees or testimonials.
// Pure functions: no network or database access here.
import {z} from 'zod';
import {playbook} from './growth-playbooks.js';

// ---------------------------------------------------------------------------------------------------- the facts card
const line=max=>z.string().trim().max(max).default('');
const list=(n,max)=>z.array(z.string().trim().min(1).max(max)).max(n).default([]);
export const TONES={warm:'Warm and caring',premium:'Calm and premium',community:'Friendly, local and community-minded',playful:'Bright and playful (for young children)'};
export const LANGS={en:'English',hi:'Hindi',both:'English and Hindi'};
export const factsSchema=z.object({
 name:line(160),tagline:line(160),board:line(80),classes:line(120),medium:line(80),established:z.string().trim().regex(/^(|1[89]\d\d|20\d\d)$/,'Year looks like 2004').default(''),
 address:line(300),area:line(120),city:line(80),landmark:line(160),
 admissionsPhone:line(40),whatsapp:line(40),email:line(120),website:line(160),officeHours:line(120),
 instagram:line(80),facebook:line(120),youtube:line(120),
 highlights:list(8,140),facilities:list(10,90),proofPoints:list(6,200),
 transport:line(200),feeNote:line(200),principalName:line(120),principalMessage:line(600),
 audience:line(240),brandColours:line(100),tone:z.enum(Object.keys(TONES)).default('warm'),language:z.enum(Object.keys(LANGS)).default('both')
}).strict();
export const emptyFacts=school=>factsSchema.parse({name:school||''});
// Saved cards from an older version keep working: unknown keys are dropped, missing keys take their defaults.
// A value that does not fit (too long, a wrong year) falls back to its default on its own; the rest of the card stays.
export function readFacts(saved,school){
 const out=emptyFacts(school);
 for(const [k,v] of Object.entries(saved||{})){if(!(k in factsSchema.shape))continue;const r=factsSchema.shape[k].safeParse(v);if(r.success)out[k]=r.data;}
 if(!String(out.name||'').trim())out.name=String(school||'').slice(0,160);
 return out;
}
// The longest text each field takes (for the form's maxLength).
export const FACT_MAX=Object.fromEntries(Object.entries(factsSchema.shape).map(([k,t])=>{const inner=t._def.innerType;const el=inner?._def?.type||inner;return [k,el?._def?.checks?.find(c=>c.kind==='max')?.value||null];}));
FACT_MAX.established=4;
export const FACT_LABELS={name:'School name',tagline:'Tagline',board:'Board',classes:'Classes',medium:'Medium of teaching',established:'Year founded',
 address:'Address',area:'Area / locality',city:'City',landmark:'Landmark',admissionsPhone:'Admissions phone',whatsapp:'WhatsApp number',
 email:'Email',website:'Website',officeHours:'Admissions office hours',instagram:'Instagram',facebook:'Facebook page',youtube:'YouTube',
 highlights:'What makes the school different',facilities:'Facilities',proofPoints:'Results or awards you can prove',transport:'Transport',
 feeNote:'What to say about fees',principalName:'Principal’s name',principalMessage:'Principal’s message',audience:'Families we want to reach',
 brandColours:'School colours',tone:'Tone',language:'Language'};

// ---------------------------------------------------------------------------------------------------- the materials
// need: facts that must be on this material; a missing one is shown to the user before copying.
const CONTACT=['name','admissionsPhone','address'];
export const KINDS=[
 {id:'brochure',group:'Print',label:'Brochure (tri-fold)',need:[...CONTACT,'classes','highlights'],
  ask:`Write the text for a tri-fold A4 brochure (six panels).
Give each panel a heading "PANEL 1 — Front cover", "PANEL 2 — Inside flap", "PANELS 3–5 — Inside spread", "PANEL 6 — Back".
Front cover: school name, a short headline (under 8 words), one line underneath, and [PHOTO: …] describing the cover picture.
Inside: who we are (3–4 sentences), what makes us different (the highlights as short points), a day at school, facilities, classes and admissions.
Back: how to apply in 3 steps, contact block, map line, [QR: enquiry form].
Keep every panel under 90 words.`},
 {id:'flyer',group:'Print',label:'Pamphlet / flyer (A5)',need:[...CONTACT,'classes'],
  ask:`Write a one-page A5 pamphlet (front only) to hand out in the area.
Give: HEADLINE (under 8 words), SUB-LINE (under 15 words), 4 SHORT POINTS (under 10 words each), OFFER / EVENT line (only if the campaign has one, else leave it out), CALL TO ACTION, CONTACT BLOCK, [QR: enquiry form].
Under 110 words in all. Suggest one [PHOTO: …].`},
 {id:'poster',group:'Print',label:'Poster (A3)',need:[...CONTACT],
  ask:`Write the text for an A3 poster that people read from 2 metres away.
Give: HEADLINE (under 7 words), SUB-LINE (under 12 words), 3 POINTS (under 6 words each), CALL TO ACTION, CONTACT LINE, [QR: enquiry form], and a [PHOTO: …] or [ILLUSTRATION: …] idea.
Then give 3 other headline options.`},
 {id:'hoarding',group:'Print',label:'Hoarding / banner',need:['name','admissionsPhone'],
  ask:`Write the text for an outdoor hoarding or gate banner seen from a moving vehicle.
Give 3 options. Each: HEADLINE (5 words or fewer), ONE LINE (8 words or fewer), PHONE in large type, and where it fits, the area name.
Nothing else on the banner. Add one line on the picture for each option.`},
 {id:'admissions_open',group:'Print',label:'"Admissions open" announcement',need:[...CONTACT,'classes'],
  ask:`Write an "Admissions open" announcement that can be a poster, a social post and a WhatsApp image.
Give: TOP LINE ("Admissions open" with the season), CLASSES, 3 REASONS TO VISIT (under 10 words each), HOW TO APPLY (3 steps), OFFICE HOURS, CONTACT BLOCK, [QR: enquiry form].
Use the classes exactly as given. Do not say seats are limited or filling fast unless the facts say so.`},
 {id:'open_day_invite',group:'Print',label:'Open day invitation',need:[...CONTACT],
  ask:`Write an invitation card for the school's open day / demo class.
Give: TITLE, WHO IT IS FOR, DATE and TIME (use the campaign dates or [date] and [time]), WHAT FAMILIES WILL DO (3–4 points: watch a real class, meet the teachers, see children's work, ask questions), PLEASE REGISTER line with [QR: registration form], ADDRESS with landmark, CONTACT.
Also write a 2-line reminder message for two days before.`},
 {id:'social',group:'Online',label:'Social media posts',need:['name'],
  ask:`Write 5 posts for Instagram and Facebook for this campaign: 1 carousel (5 slides) and 4 single posts.
For each post give: IDEA, the TEXT ON THE IMAGE (under 12 words per slide), the CAPTION (under 80 words, ending with a call to action) and up to 6 hashtags (the area and city, not generic spam).
Mark every picture as [PHOTO: …] or [ILLUSTRATION: …].`},
 {id:'whatsapp',group:'Online',label:'WhatsApp messages',need:['name','admissionsPhone'],
  ask:`Write WhatsApp messages the team sends from the school's own phone to families who asked to hear from the school:
1. A first message to a new enquiry (under 60 words).
2. A broadcast for the campaign (under 80 words).
3. A WhatsApp Status line (under 20 words).
4. A follow-up for families who did not reply (under 40 words, polite, no pressure).
Use {parent} where the family's name goes; the team fills it in. Add "Reply STOP if you do not want messages" at the end of the broadcast.`},
 {id:'google_ads',group:'Online',label:'Google search ad',need:['name','area'],
  ask:`Write a Google responsive search ad.
Give 12 HEADLINES of 30 characters or fewer and 4 DESCRIPTIONS of 90 characters or fewer, each with its character count in brackets.
Then give 10 search keywords families nearby would type (include the area and city) and 8 negative keywords (for example jobs, vacancy, salary).
No claims of "best" or "No. 1".`},
 {id:'meta_ads',group:'Online',label:'Facebook / Instagram ad',need:['name','area'],
  ask:`Write 3 versions of a Facebook / Instagram ad.
Each: PRIMARY TEXT (under 125 characters before "See more", then up to 2 more short lines), HEADLINE (under 40 characters), DESCRIPTION (under 30 characters), BUTTON (Learn more, Send WhatsApp message, or Sign up), and the [PHOTO: …] or [ILLUSTRATION: …].
Suggest the audience in plain words: area radius around the school, parents of young children. Do not target by religion, caste or income.`},
 {id:'review_request',group:'Online',label:'Google review request',need:['name'],
  ask:`Write 3 short messages asking current parents to leave an honest Google review of the school (under 50 words each): one for after a parent–teacher meeting, one after an event, one general.
Use {parent} and {review link}. Ask for an honest review; never offer gifts, discounts or anything in return, and never suggest what rating to give.`},
 {id:'video_30',group:'Video',label:'Video script (30 seconds)',need:['name','admissionsPhone'],
  ask:`Write a 30-second video script for Reels / Shorts / WhatsApp Status, vertical 9:16.
As a table with columns TIME (for example 0–3 s), SHOT (what we see), ON-SCREEN TEXT (under 6 words) and VOICE-OVER.
The first 3 seconds must make a parent stop scrolling. End with the school name, phone and "Visit us".
The voice-over must fit in 30 seconds: about 65 English words, or the same time in Hindi.`},
 {id:'video_60',group:'Video',label:'Video script (60 seconds)',need:['name','admissionsPhone'],
  ask:`Write a 60-second video for YouTube / Facebook and the school's website.
As a table with columns TIME, SHOT, ON-SCREEN TEXT and VOICE-OVER.
Structure: a parent's question (0–5 s), a day at the school (5–35 s), what makes us different (35–50 s), invitation to visit with contact (50–60 s).
The voice-over must fit in 60 seconds: about 130 English words, or the same time in Hindi. If the principal's message is given, use one line from it.`},
 {id:'storyboard',group:'Video',label:'Storyboard / shot list',need:['name'],
  ask:`Write a storyboard and shot list for filming the school video on a phone in one morning.
For 10 shots give: SHOT number, PLACE in the school, WHAT HAPPENS, CAMERA (close / wide / moving, phone held vertical), LENGTH in seconds, and WHO is in it.
Add a short list: what to tidy before filming, the best time of day for light, and a reminder that children appear only if their parents agreed in writing (otherwise film hands, backs, work and empty rooms).`},
 {id:'voice_over',group:'Video',label:'Voice-over (English and Hindi)',need:['name','admissionsPhone'],
  ask:`Write a voice-over script for a school video in two lengths: 30 seconds and 60 seconds.
For each length write the ENGLISH version and the HINDI version (Devanagari script; natural spoken Hindi, not a word-for-word translation).
Mark pauses with "/" and words to stress in CAPITALS. Under each script, write its reading time.
Say the phone number in groups, the way people say it on a call.`},
 {id:'image_prompts',group:'AI pictures and video',label:'Picture prompts',need:['name'],
  ask:`Write 6 prompts for an AI picture tool, for the brochure, poster and social posts.
For each: WHERE IT IS USED, the PROMPT (one paragraph: an Indian school setting, the scene, light, camera angle, style), and the SIZE (square 1:1, portrait 4:5, story 9:16 or A4 portrait).
Rules for every prompt: no words or letters in the picture (the text is added later), no logos, no real school's name or building, no real person's face or likeness. Children appear only as clearly illustrated or from behind, or as hands at work. Uniforms in the school colours if given.`},
 {id:'video_prompts',group:'AI pictures and video',label:'Video clip prompts',need:['name'],
  ask:`Write 6 prompts for an AI video tool, for short clips (5–8 seconds, vertical 9:16) to mix with the school's own footage.
For each: WHERE IT GOES in the 30-second video, the PROMPT (scene, movement, camera, light), and what the school's own footage should show next.
Same rules: no words in the clip, no logos, no real school or person, children only illustrated, from behind or as hands at work.`}
];
export const KIND_IDS=KINDS.map(k=>k.id);
export const kind=id=>KINDS.find(k=>k.id===id)||null;
export const KIND_GROUPS=[...new Set(KINDS.map(k=>k.group))];

// ---------------------------------------------------------------------------------------------------- the prompt
const has=v=>Array.isArray(v)?v.length>0:Boolean(String(v??'').trim());
// The facts this material needs that the card does not have yet.
export function missingFacts(id,facts){const k=kind(id);return k?k.need.filter(f=>!has(facts?.[f])).map(f=>FACT_LABELS[f]):[];}
const nice=d=>{if(!d)return '';const [y,m,dd]=d.split('-').map(Number);return new Date(Date.UTC(y,m-1,dd)).toLocaleDateString('en-IN',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});};

function factsBlock(f){
 const out=[];
 for(const [key,label] of Object.entries(FACT_LABELS)){
  if(key==='tone'||key==='language')continue;
  const v=f[key];if(!has(v))continue;
  out.push(Array.isArray(v)?`${label}:\n${v.map(x=>'  - '+x).join('\n')}`:`${label}: ${v}`);
 }
 return out.join('\n');
}
function campaignBlock({campaign,season,grades}){
 const out=[];
 if(season?.label)out.push(`Admission season: ${season.label}`);
 if(grades?.length)out.push(`Classes with admissions open this season: ${grades.join(', ')}`);
 if(campaign){
  const p=playbook(campaign.playbook);
  out.push(`Campaign: ${campaign.name}${p?` (${p.name})`:''}`);
  if(campaign.startsOn)out.push(`Campaign dates: ${nice(campaign.startsOn)}${campaign.endsOn&&campaign.endsOn!==campaign.startsOn?' to '+nice(campaign.endsOn):''}`);
  if(campaign.area)out.push(`Where: ${campaign.area}`);
  if(p?.summary)out.push(`What the campaign is: ${p.summary}`);
 }
 return out.join('\n');
}
const LANGUAGE_RULE={
 en:'Write in English: simple, warm, the way an Indian school speaks to parents.',
 hi:'Write in Hindi (Devanagari script): natural spoken Hindi that parents use, not a word-for-word translation. Common English school words (admission, class, school bus) may stay in English.',
 both:'Write everything twice: first in English, then in Hindi (Devanagari script). The Hindi must be natural spoken Hindi, not a word-for-word translation; common English school words (admission, class) may stay in English.'};

export const RULES=`Rules (follow all of them, and do not mention them in your reply):
- Use ONLY the facts given below. If something the material needs is not given, write a placeholder in square brackets, such as [admissions phone] or [date], so the school fills it in. Never make one up.
- Never invent numbers, results, ranks, awards, toppers, percentages, years, fees, discounts, scholarships, teacher qualifications, parent quotes or testimonials. Use a result or award only if it is listed under "Results or awards you can prove", in the same words.
- No "best", "No. 1", "top", "leading" or comparisons with other schools, unless a proven result says exactly that.
- Never promise outcomes (marks, ranks, fluency in a set time, admission to a college).
- About fees, say only what "What to say about fees" says; if it is not given, write "[fees: shared at the admissions desk]".
- Never name or describe a real student. Mark every picture as [PHOTO: …] or [ILLUSTRATION: …]. A photo of a child is used only with written parent consent; say so once at the end as a note to the school.
- Do not create urgency that is not true ("only 3 seats left", "last day") unless the facts say so.
- Respect every family: no remarks about religion, caste, income, language or ability.`;

// The text the user copies. lang overrides the card's language for this one copy.
export function promptFor(id,{facts,campaign=null,season=null,grades=[],lang,note=''}={}){
 const k=kind(id);if(!k)throw Error('Choose what to make.');
 const f=readFacts(facts,facts?.name),l=LANGS[lang]?lang:f.language;
 const context=campaignBlock({campaign,season,grades});
 return [
  `You are an experienced copywriter helping an Indian school with admissions. The school will check and edit everything you write before it is printed, posted or sent.`,
  ``,
  `TASK: ${k.label}`,
  k.ask,
  ``,
  `Tone: ${TONES[f.tone]}. ${LANGUAGE_RULE[l]}`,
  ``,
  RULES,
  ``,
  `SCHOOL FACTS`,
  factsBlock(f)||'(No facts given yet: use placeholders for everything.)',
  ...(context?['','THIS CAMPAIGN',context]:[]),
  ...(note.trim()?['','EXTRA NOTE FROM THE SCHOOL',note.trim().slice(0,600)]:[]),
  ``,
  `Reply with the material only, ready to copy. At the very end, list every [placeholder] you used under "TO FILL IN".`
 ].join('\n');
}

// Placeholders left in a pasted reply, for the "still to fill in" warning on a draft.
export const openPlaceholders=text=>[...new Set((String(text||'').match(/\[[^\]\n]{2,60}\]/g)||[]).filter(t=>!/^\[(PHOTO|ILLUSTRATION|QR)\b/i.test(t)))];
export const draftTitle=(id,campaign)=>(kind(id)?.label||'Draft')+(campaign?.name?' · '+campaign.name:'');

// ---------------------------------------------------------------------------------------------------- requests
const school=z.string().trim().min(1).max(1000);
export const promoteRequests=[
 z.object({action:z.literal('promote'),school}),
 z.object({action:z.literal('facts-save'),school,version:z.number().int().min(0),facts:factsSchema}),
 z.object({action:z.literal('draft-save'),school,id:z.string().uuid().optional(),version:z.number().int().min(1).optional(),kind:z.enum(KIND_IDS),
  language:z.enum(Object.keys(LANGS)),title:z.string().trim().min(1).max(120),body:z.string().trim().min(1,'Paste the reply first').max(20000,'Keep a draft under 20,000 characters'),
  campaignId:z.string().uuid().nullable().optional()}),
 z.object({action:z.literal('draft-archive'),school,id:z.string().uuid()})
];
export const PROMOTE_ACTIONS=['promote','facts-save','draft-save','draft-archive'];
// The facts card is the school's public face: its leaders and the School Success team change it. The admissions
// counsellor uses it, copies prompts and keeps drafts.
export const FACTS_EDITORS_ONLY=['facts-save'];
