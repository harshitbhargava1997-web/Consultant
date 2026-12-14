// Super Admin and consultant workspace in six areas (owner decision, 14 December 2026, after the clickable mock-up):
// Today, Schools, Teaching, People and access, Content, Data, plus Settings behind the gear. Nothing is removed: every
// earlier menu item, User management tab and sidebar link is one card here, and each card opens the same screen as
// before. A card is one of:
//   'Page name'            a portal page (the earlier menu item)
//   'um:<tab>'             User management opened on that tab
//   'link:<path>'          a separate page (Module access, Database & backup)
// superOnly cards are shown to Super Admin only, exactly as before.

export const ADMIN_AREAS=[
 {key:'Today',ask:'What needs the team today?',cards:['Overview']},
 {key:'Schools',ask:'How is each school doing?',cards:['School CRM','School 360°','Academic planner','Growth 360°']},
 {key:'Teaching',ask:'Is teaching happening well?',cards:['Teacher 360°','Lesson reviews','Classroom visits','Student 360°','Teacher portal']},
 {key:'People and access',ask:'Who is in each school, and who can sign in?',cards:['um:directory','um:students','um:leaders','um:consultants','Teacher PINs','link:/school-success/access']},
 {key:'Content',ask:'What do teachers teach from?',cards:['Library','um:pilot']},
 {key:'Data',ask:'What came in, and what can be taken out?',cards:['Data & imports','link:/school-success/migration']},
 {key:'Settings',ask:'Changed once in a while',cards:['Media settings','um:video']}
];

// name, one-line purpose, where it was before (shown on the card so nothing feels lost), Super Admin only.
export const ADMIN_CARDS={
 'Overview':{name:'Overview',what:'My day, actions, school health and calls this week',was:'Menu: Overview'},
 'School CRM':{name:'School CRM',what:'Calls, tickets and follow-ups with each school',was:'Menu: School CRM'},
 'School 360°':{name:'School 360°',what:'Portfolio, numbers and teacher drill-down',was:'Menu: School 360°'},
 'Academic planner':{name:'Academic planner',what:'Terms, exams, holidays and events',was:'Menu: Academic planner'},
 'Growth 360°':{name:'Growth 360°',what:'Admission enquiries, campaigns and referrals',was:'Menu: Growth 360°'},
 'Teacher 360°':{name:'Teacher 360°',what:'One teacher’s lessons, evidence and reports',was:'Menu: Teacher 360°'},
 'Lesson reviews':{name:'Lesson reviews',what:'Day, week and subject reviews',was:'Menu: Lesson reviews'},
 'Classroom visits':{name:'Classroom visits',what:'Observation notes shared with teachers',was:'Menu: Classroom visits'},
 'Student 360°':{name:'Student 360°',what:'Each child’s progress',was:'Menu: Student 360°'},
 'Teacher portal':{name:'Teacher portal',what:'The teacher app, as teachers see it',was:'Menu: Teacher portal'},
 'um:directory':{name:'Schools & teachers',what:'Add schools and teachers, mobiles, archive',was:'User management tab'},
 'um:students':{name:'Students and parents',what:'Children by class with parents’ numbers',was:'User management tab'},
 'um:leaders':{name:'School leaders',what:'Principals, coordinators, school management, counsellors',was:'User management tab',superOnly:true},
 'um:consultants':{name:'Consultants',what:'Who looks after which school',was:'User management tab',superOnly:true},
 'Teacher PINs':{name:'Teacher PINs',what:'Starting PIN and resets for each school',was:'Top of School 360°'},
 'link:/school-success/access':{name:'Module access',what:'Who can open School Success',was:'Menu link',superOnly:true},
 'Library':{name:'Library',what:'Lessons, books and pictures',was:'Menu: Library'},
 'um:pilot':{name:'Library pilot',what:'Which schools try new library content',was:'User management tab',superOnly:true},
 'Data & imports':{name:'Data & imports',what:'Upload usage and teacher sheets',was:'Menu: Data & imports'},
 'link:/school-success/migration':{name:'Database & backup',what:'Database checks and backups',was:'Menu link',superOnly:true},
 'Media settings':{name:'Media settings',what:'Where photos and audio are stored',was:'Menu: Media settings',superOnly:true},
 'um:video':{name:'Teacher video',what:'The onboarding video teachers watch first',was:'User management tab',superOnly:true}
};

export const visibleCards=(area,isSuper)=>area.cards.filter(c=>isSuper||!ADMIN_CARDS[c]?.superOnly);
export const visibleAreas=isSuper=>ADMIN_AREAS.filter(a=>visibleCards(a,isSuper).length);
// The area a page (or a User management tab) belongs to; '' for pages outside the areas (lesson documentation).
export function areaOf(page,userTab=''){
 if(page.startsWith('area:'))return page.slice(5);
 const card=page==='User management'?'um:'+userTab:page;
 return ADMIN_AREAS.find(a=>a.cards.includes(card))?.key||'';
}
