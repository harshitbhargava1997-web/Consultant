// School Growth 360°: the ready-made playbooks (eleven from the owner's decision of 7 December 2026, and the parent
// routine form added on 13 December 2026). Content only: the same for
// every school, kept in code so it can be improved without a migration. A school starts a playbook as a campaign; the
// campaign shows these steps as its checklist, these messages to copy (sent by staff from their own phone), and the
// counts listed in `metrics`. Nothing here reads or writes data, and no message is ever sent by the server.
//
// Ids and metric names mirror the storage proposal (migrations/proposed/school-growth-360.sql, PR 110): playbook
// check list and growth_campaign_tallies.metric; parent_routine is added by school-growth-360-parent-routine.sql.
// Keep them in step if either changes.
//
// Placeholders use {key}, as in crm-templates.js. School facts the playbook cannot know ({school}, {date}, {link}...)
// are filled from the campaign or typed by staff; a message with a missing placeholder is never offered as ready.

export const PLAYBOOK_IDS=['door_to_door','referral_drive','open_day','public_speaking','society_stall','warm_calling',
 'google_reviews','online_ads','feeder_partners','print_outdoor','renewal_meetings','parent_routine'];

export const METRICS={
 homes_visited:'Homes visited',families_met:'Families met',calls_made:'Calls made',calls_connected:'Calls answered',
 invited:'Invited',registered:'Registered',attended:'Attended',people_reached:'People reached',clicks:'Clicks',
 forms:'Forms filled',placements:'Placements',copies:'Copies printed',partners_met:'Partners met',
 partners_agreed:'Partners agreed',reviews_asked:'Reviews asked',reviews_received:'Reviews received',
 families_listed:'Families listed',meetings_held:'Meetings held',community_invites:'Community invites sent',
 community_members:'Community members',spend_inr:'Spend (₹)'};

// Every playbook also counts what Growth 360° already knows from enquiries: new enquiries, visits, admissions and,
// where spend is recorded, cost per enquiry and per admission. `metrics` lists only the extra counts for the campaign.
const s=(title,detail)=>({title,detail});
const m=(id,title,en,hi)=>({id,title,en,hi});

export const PLAYBOOKS=[
 {id:'door_to_door',name:'Door to door with teachers',
  summary:'Teacher pairs visit homes near the school, give the brochure, take the number of families who agree, and invite them to the school’s WhatsApp community.',
  bestFor:'Areas near the school with young families',when:'Weekends over four to six weeks; about 2 hours a round',
  team:'Principal, teacher pairs, admissions counsellor, community admin',growthButton:true,
  metrics:['homes_visited','families_met','community_invites','community_members'],
  steps:[
   s('Plan','Choose two or three areas with young families, get the society’s permission in writing, pair the teachers and plan routes.'),
   s('Prepare','Print the brochure with the campaign QR, set up the WhatsApp community (only the school posts), prepare each teacher’s kit.'),
   s('Train the team','45 minutes: the two-minute talk, role play, the Growth button, safety and conduct. Sign off each teacher.'),
   s('Visit','Stay at the door, introduce yourself and the school, give the brochure. Never promise discounts, seats or results.'),
   s('Record with consent','Read the consent line; record a family only after a yes. Mark Keen, Maybe or Just looking. +1 for every home.'),
   s('Invite to the community','Send the invite with the community link from your phone while at the door, then tap Invite sent.'),
   s('Warm up','Two posts a week for six weeks: class activities, children’s work (with consent), the open day invitation.'),
   s('Follow up','The counsellor calls Keen and Maybe families within a day and books a visit or the open day.'),
   s('Review','A 10-minute debrief after each round; numbers by pair and area every week; change one thing each round.')],
  messages:[
   m('consent','Consent line (read aloud)','We’ll keep your name and number only for {school}’s admission information. You can tell us to stop at any time and we won’t contact you again. Is that all right?','हम आपका नाम और नंबर सिर्फ़ {school} की एडमिशन जानकारी के लिए रखेंगे। आप कभी भी मना कर सकते हैं, फिर हम संपर्क नहीं करेंगे। क्या यह ठीक है?'),
   m('invite','Community invite','Hello {parent}, it was good to meet you today. This is {school}’s WhatsApp group. Only the school posts there: events, children’s work and admission news. You can leave at any time. {link}','नमस्ते {parent} जी, आज मिलकर अच्छा लगा। यह {school} का WhatsApp ग्रुप है। इसमें सिर्फ़ स्कूल पोस्ट करता है: इवेंट, बच्चों का काम और एडमिशन की जानकारी। आप कभी भी छोड़ सकते हैं। {link}')],
  rules:['Always in pairs, in daylight, at the door; never enter a home.','Record a family only after they agree; never use bought or forwarded lists.','No promises about fees, seats or results.','Paper forms are entered the same day and destroyed.']},

 {id:'referral_drive',name:'Parent referral drive',
  summary:'Happy current families share a personal link with friends looking for a school, and are thanked when a friend enquires and again when the friend’s child joins.',
  bestFor:'Schools with satisfied current families',when:'Three to four weeks, after a good moment such as a parent meeting',
  team:'Principal, admissions counsellor, class teachers',growthButton:false,
  metrics:['families_listed','invited'],
  steps:[
   s('Decide the thank-you','A certificate, a letter or a book; any fee benefit is decided by the owner in writing and given only after the friend’s child joins. Never cash per name.'),
   s('Choose who to ask','Class teachers suggest happy families. Leave out families with an open complaint or fee dispute.'),
   s('Add referrers','Add each family to the referrers list; each gets a personal referral link.'),
   s('Ask in person, then send the link','The class teacher or principal asks, then sends the message with the link.'),
   s('Call friends within a day','The counsellor calls every friend who enquires and says who referred them.'),
   s('Thank twice','A thank-you when the friend enquires, and the agreed thank-you when the friend’s child joins. Record both.'),
   s('Review','After four weeks: which classes and families brought enquiries; thank everyone who took part.')],
  messages:[
   m('ask','Message to the referring family','Hello {parent}, thank you for being part of {school} with {child}. If you know a family looking for a school for {season}, please share this link with them: {link}. We’ll call them within a day. Thank you!','नमस्ते {parent} जी, {child} के साथ {school} में आपका साथ हमारे लिए बहुत मायने रखता है। अगर आपके किसी जानने वाले परिवार को {season} के लिए स्कूल चाहिए, तो यह लिंक भेज दें: {link}। हम उन्हें एक दिन के अंदर फ़ोन करेंगे। धन्यवाद!'),
   m('thanks','Thank-you when a friend enquires','Thank you, {parent}. {friend} has been in touch with us. We’ll take good care of them.','धन्यवाद {parent} जी। {friend} ने हमसे संपर्क किया है। हम उनका पूरा ध्यान रखेंगे।')],
  rules:['Families refer only people who want to hear from the school; never ask for contact lists.','No cash per name; no thank-you promised before the friend’s child joins.','A referrer never sees fees or the friend’s details.']},

 {id:'open_day',name:'Open day / demo class',
  summary:'Parents watch a short real class, see the lesson plan behind it and a sample progress report, walk the school and meet the admissions desk.',
  bestFor:'Turning Keen and Maybe families into visits and applications',when:'A weekend morning, about 3 hours; book the date four weeks ahead',
  team:'Principal, counsellor, two or three teachers, a front-desk volunteer',growthButton:true,
  metrics:['invited','registered','attended','meetings_held'],
  steps:[
   s('Fix the date and plan','Choose the classes, teachers and rooms; each demo class about 20 minutes, repeated so families can choose.'),
   s('Invite','Three weeks before: Keen and Maybe enquiries, prospects and the community. Call Keen families personally.'),
   s('Prepare the demo classes','Teachers plan them in the teacher app as usual, so parents see the real plan.'),
   s('Prepare the walk','Welcome desk, a route through the school, children’s work on display, a sample progress report.'),
   s('Remind','One reminder two days before, with the address and map.'),
   s('Run the day','Check families in, principal’s welcome, demo class and questions, school walk, admissions desk.'),
   s('Follow up within a day','Thank-you to every family; the counsellor calls those who did not book an admission meeting.'),
   s('Review the same week','Booked, attended and meetings booked; which questions came up most.')],
  messages:[
   m('invite','Invitation','Hello {parent}, {school} invites you to our open day on {date}. Watch a real class, meet the teachers, and see how we report a child’s progress. Choose a time: {link}','नमस्ते {parent} जी, {school} आपको {date} को ओपन डे पर बुलाता है। आप असली क्लास देख सकते हैं, टीचर्स से मिल सकते हैं और देख सकते हैं कि हम बच्चे की प्रगति कैसे बताते हैं। समय चुनें: {link}'),
   m('reminder','Reminder','See you on {date} at {time}, {parent}. Address and map: {link}. Reply if you need to change the time.','{parent} जी, {date} को {time} बजे मिलते हैं। पता और मैप: {link}। समय बदलना हो तो जवाब दें।'),
   m('thanks','Thank-you','Thank you for visiting {school} today, {parent}. If you have any questions, reply here. {counsellor} will call you about next steps.','{parent} जी, आज {school} आने के लिए धन्यवाद। कोई सवाल हो तो यहीं पूछें। {counsellor} आपको आगे की जानकारी के लिए फ़ोन करेंगे।')],
  rules:['Show real teaching and real samples; no staged results or invented testimonials.','Current students in photos only with written parental consent.','Fees are answered only at the admissions desk, from the approved fee sheet.']},

 {id:'public_speaking',name:'Public speaking event',
  summary:'A storytelling, recitation or elocution event open to children from the neighbourhood; families come for their child and see the school at its best.',
  bestFor:'Meeting families who have never heard of the school',when:'A weekend morning; announce four weeks ahead',
  team:'Principal, a coordinator, three or four teachers, the counsellor at registration',growthButton:true,
  metrics:['registered','attended','community_invites','community_members'],
  steps:[
   s('Choose the event and age groups','For example storytelling for 4–6, recitation for 7–9, a short speech for 10–12; 1–2 minutes each.'),
   s('Decide the rules','Language of the child’s choice, time limit, how children are judged, a certificate for every child.'),
   s('Open registration','The campaign QR opens the registration form with consent to be contacted.'),
   s('Announce','The community, a poster at the gate, play schools and societies nearby with permission.'),
   s('Help children prepare','Send a tips sheet; optionally a free practice session the week before.'),
   s('Run the day','Registration desk, welcome, groups in turn, certificates for all, prizes at the end; the counsellor meets parents.'),
   s('Follow up','Within two days: thank-you, certificate and community link; the counsellor calls families who asked about admission.'),
   s('Review','Registrations from outside the school, attendance, community joins and enquiries.')],
  messages:[
   m('announce','Announcement','{school} presents {event}: storytelling and recitation for children aged 4 to 12, from any school. {date}, {time}, at {place}. A certificate for every child. Register: {link}','{school} प्रस्तुत करता है: {event}। 4 से 12 साल के सभी बच्चों के लिए खुला, किसी भी स्कूल से। {date}, {time}, {place}। हर बच्चे को सर्टिफिकेट। रजिस्टर करें: {link}'),
   m('after','After the event','Thank you for coming, {parent}. {child} spoke beautifully. Their certificate is attached. To see more of what we do, join our WhatsApp group: {link}','आने के लिए धन्यवाद {parent} जी। {child} ने बहुत अच्छा बोला। सर्टिफिकेट साथ में है। हमारे बारे में और देखने के लिए हमारे WhatsApp ग्रुप से जुड़ें: {link}')],
  rules:['Judging is the same for current and outside children.','Photos of children only with written consent; no full names in posts.','No admission pitch from the stage.']},

 {id:'society_stall',name:'Society stall',
  summary:'A weekend stall in a residential society with an activity corner for children; teachers talk to parents while children play.',
  bestFor:'Large societies with many young families',when:'Saturday evening or Sunday morning, 3 to 4 hours; one society per weekend',
  team:'Two or three teachers, the counsellor or a coordinator',growthButton:true,
  metrics:['families_met','community_invites','spend_inr'],
  steps:[
   s('Choose societies','Within travel distance or on a bus route; ask current families who live there for the best day and spot.'),
   s('Get permission in writing','From the committee or management office: date, time, place and any fee.'),
   s('Prepare the stall','Banner, QR standee, brochures, an activity corner that shows how the school teaches young children.'),
   s('Run the stall','One teacher runs the activity; the others talk to parents and record families only after consent.'),
   s('Debrief','Ten minutes before leaving: brochures left, questions asked; leave the space clean.'),
   s('Follow up','The counsellor calls Keen and Maybe families within a day; invite the society’s families to the open day.')],
  messages:[
   m('notice','Society notice','{school} will be at {place} on {date} from {time}. A free drawing and story corner for children aged 3 to 10. Teachers will be there to answer questions about admissions for {season}.','{school} {date} को {time} बजे {place} पर होगा। 3 से 10 साल के बच्चों के लिए मुफ़्त ड्रॉइंग और कहानी कॉर्नर। टीचर्स {season} के एडमिशन से जुड़े सवालों के जवाब देंगे।')],
  rules:['Only with the society’s written permission, in the agreed place.','Children take part only with a parent present; no photos of other families’ children.','Consent before recording any family.']},

 {id:'warm_calling',name:'Warm calling',
  summary:'The counsellor calls families who already agreed to hear from the school, with a clear reason to call. Never cold calling from bought lists.',
  bestFor:'Waking up past enquiries and prospects before an open day or deadline',when:'Two to three weeks before an event or date; 10 am to 7 pm',
  team:'Admissions counsellor; the principal approves the list and script',growthButton:false,
  metrics:['calls_made','calls_connected'],
  steps:[
   s('Build the list','Open enquiries, prospects, referred families and event attendees; opted-out numbers are removed automatically. The principal approves it.'),
   s('Agree the reason to call','An open day, a demo class, admissions opening for a grade. “Just checking in” is not a reason.'),
   s('Prepare','The script, the approved fee sheet and seat availability.'),
   s('Call and log','From the school’s number; log every call’s result before the next one.'),
   s('If no answer','One WhatsApp message, one more call two days later, then stop.'),
   s('Book and confirm','Confirmation message and a reminder the day before.'),
   s('Review weekly','Reached, booked and attended, by list and by reason.')],
  messages:[
   m('script','Call opening','Hello, this is {counsellor} from {school}. You were in touch with us {when}. Do you have two minutes? We’re holding an open day on {date} where you can watch a real class and meet the teachers. Would {time} suit you?','नमस्ते, मैं {counsellor}, {school} से बोल रही हूँ। आपने {when} हमसे बात की थी। क्या दो मिनट बात कर सकते हैं? हम {date} को ओपन डे कर रहे हैं, जहाँ आप असली क्लास देख सकते हैं और टीचर्स से मिल सकते हैं। क्या आपके लिए {time} ठीक रहेगा?'),
   m('noanswer','No answer','Hello {parent}, this is {counsellor} from {school}. I tried calling about our open day on {date}. Book a time here: {link}, or reply STOP and we won’t contact you again.','नमस्ते {parent} जी, मैं {school} से {counsellor}। मैंने {date} के ओपन डे के बारे में फ़ोन किया था। समय यहाँ बुक करें: {link}, या STOP लिखें, फिर हम संपर्क नहीं करेंगे।')],
  rules:['Only families who agreed to be contacted; never bought, forwarded or scraped numbers.','At most three attempts, 10 am to 7 pm, from the school’s number.','“Stop” means stop, in every campaign.']},

 {id:'google_reviews',name:'Google reviews and profile',
  summary:'A complete Google Business Profile and honest, recent reviews from real families, asked for in the same way from every family.',
  bestFor:'Every school, before playbooks that send parents to search the school’s name',when:'Profile once; reviews after good moments, all year',
  team:'Principal or coordinator (profile, replies), class teachers (ask families)',growthButton:false,
  metrics:['reviews_asked','reviews_received'],
  steps:[
   s('Claim and complete the profile','Verified with the school’s own account; name, category, address, phone, hours, description, photos, common questions.'),
   s('Ask every family the same way','After natural moments; never only the families you expect to be happy.'),
   s('Ask in person, then send the link','Log each request so no family is asked more than once a term.'),
   s('Reply to every review within two days','Thank by first name; never mention a child, a fee or a complaint’s details in public.'),
   s('Record weekly','The review count and rating, so the report shows the trend.')],
  messages:[
   m('ask','Review request','Hello {parent}, your experience of {school} can help other parents choosing a school. If you’d like to, please share your honest opinion on Google: {link}. Thank you!','नमस्ते {parent} जी, {school} के साथ आपका अनुभव दूसरे माता-पिता के काम आ सकता है। अगर आप चाहें, तो Google पर अपनी सच्ची राय लिख सकते हैं: {link}। धन्यवाद!')],
  rules:['Never offer anything for a review.','Ask all families, not only happy ones; never ask for a review to be changed or removed.','No reviews by staff, owners or relatives; no paid or fake reviews.']},

 {id:'online_ads',name:'Social media and Google ads',
  summary:'Paid ads on Facebook, Instagram and Google reach parents near the school; each platform has its own form link and the cost per enquiry is checked weekly.',
  bestFor:'Reaching parents beyond the school’s network; promoting an open day',when:'Four to six weeks around the admission season',
  team:'Principal (budget), a coordinator or agency (ads), counsellor (calls)',growthButton:false,
  metrics:['people_reached','clicks','spend_inr'],
  steps:[
   s('Set up accounts in the school’s name','The school owns the ad accounts and keeps full access, even if an agency runs them.'),
   s('Set the budget and form links','Budget fixed before starting; a separate form link for each platform.'),
   s('One clear offer per ad','Book a visit, the open day, or a free event: one message, one action.'),
   s('Make the ads','Real photos (with consent), a headline a parent understands in two seconds, the area named.'),
   s('Target by place','A radius around the school or bus routes; for Google, searches for schools and admissions in the area.'),
   s('Launch small, adjust weekly','Keep what brings enquiries, pause what doesn’t, move the money.'),
   s('Answer fast','Call every ad enquiry within a day, ideally within the hour in office time.'),
   s('Enter the numbers weekly','Spend, reach and clicks, so cost per enquiry and per admission show beside other playbooks.')],
  messages:[
   m('ad','Ad text','Admissions open for {season} in {area}. Every lesson planned, every child’s progress reported. Come and watch a class.','{area} में {season} के एडमिशन शुरू। हर क्लास की पहले से योजना, हर बच्चे की प्रगति रिपोर्ट। क्लास देखने आएँ।'),
   m('reply','First reply to an ad enquiry','Hello {parent}, thank you for your enquiry to {school}. I’m {counsellor}. When would be a good time to call you today?','नमस्ते {parent} जी, {school} में रुचि के लिए धन्यवाद। मैं {counsellor} हूँ। आज आपको फ़ोन करने का सही समय क्या रहेगा?')],
  rules:['No budget increase without the principal’s approval.','Only claims the school can show; no ranking or results claims without proof.','Children’s photos only with written consent; follow each platform’s ad policies.']},

 {id:'feeder_partners',name:'Feeder play schools',
  summary:'A partnership with nearby play schools: the school offers something useful, and becomes the school they recommend for Nursery to Grade 1.',
  bestFor:'Filling Nursery, KG and Grade 1',when:'Start two to three months before admissions; keep the partnership all year',
  team:'Principal (owners), early-years coordinator (activities), counsellor',growthButton:false,
  metrics:['partners_met','partners_agreed','attended','spend_inr'],
  steps:[
   s('List the play schools','Within a sensible distance or on bus routes; ask current Nursery families where they came from.'),
   s('Meet the owners','In person, with a letter; listen first. Never ask for parents’ numbers.'),
   s('Offer something useful','A teacher workshop on early literacy, a parent talk, a school-readiness morning, or the school’s hall for their event.'),
   s('Agree in writing','What each side does this season; any referral benefit decided by the owner, paid to the organisation, never per child to a person.'),
   s('Give each partner its own link','So enquiries show which partner sent them.'),
   s('Run the activities','Families are recorded only if they agree.'),
   s('Follow up','Call enquiries within a day; invite partner families to the open day together.'),
   s('Thank and keep in touch','A thank-you at the end of the season.')],
  messages:[
   m('talk','Parent talk invite (for the play school to send)','Dear parents, {partner} and {school} invite you to a short talk, “Getting your child ready for big school”. {date}, {time}, at {place}.','प्रिय अभिभावक, {partner} और {school} मिलकर “बच्चे को बड़े स्कूल के लिए तैयार करना” पर एक छोटी बातचीत रख रहे हैं। {date}, {time}, {place}।')],
  rules:['Never ask a play school for its parents’ numbers.','No payment per child to any person; any benefit to the organisation is in writing.','The talk is useful to parents whichever school they choose.']},

 {id:'print_outdoor',name:'Print and outdoor',
  summary:'Newspaper inserts, banners, hoardings, auto backs and posters, each with its own QR code, so only placements that bring enquiries are renewed.',
  bestFor:'Making the school’s name familiar; announcing admissions and the open day',when:'Four to six weeks before and during the admission season',
  team:'Principal (budget, design), a coordinator (placements), counsellor',growthButton:false,
  metrics:['placements','copies','spend_inr'],
  steps:[
   s('Choose placements','Where parents of young children pass: school routes, markets, clinics, activity centres, a weekend newspaper insert.'),
   s('Add each placement','Each gets its own QR code and form link.'),
   s('Design once, adapt per size','One message, two or three reasons, the QR large enough to scan, a real photo.'),
   s('Check before printing','Phone number, dates, and each placement’s own QR scanned from a test print.'),
   s('Place and photograph','Note the date each went up.'),
   s('Answer every enquiry within a day','Ask callers where they saw the school.'),
   s('Review weekly','Renew only placements that brought families; take down the rest.')],
  messages:[
   m('banner','Banner or poster','{school} · Admissions open, {season}. Every lesson planned · Every child’s progress reported. Scan to book a visit · {phone}','{school} · एडमिशन शुरू, {season}। हर क्लास की योजना · हर बच्चे की प्रगति रिपोर्ट। विज़िट बुक करने के लिए स्कैन करें · {phone}')],
  rules:['Every placement has the owner’s permission.','Only claims the school can show.','Take placements down when the campaign ends.']},

 {id:'renewal_meetings',name:'Renewal meetings',
  summary:'Before re-admission, every current student is marked confirmed, undecided or leaving, and every undecided family meets the class teacher about the child’s progress and next year.',
  bestFor:'Every school, every year',when:'Starts eight weeks before the re-admission or fee date',
  team:'Principal, class teachers, front office, accounts',growthButton:false,
  metrics:['meetings_held'],
  steps:[
   s('Set the target and date','The season’s renewal target and the re-admission date.'),
   s('Mark every student','Class teachers mark confirmed, undecided or leaving, with flags for the reason. If unsure, undecided.'),
   s('Principal’s review','Class by class with each teacher; fee and transport concerns go to the right person first.'),
   s('Invite undecided families','A personal message from the class teacher offering a 15-minute meeting.'),
   s('Hold the meeting','Start with the child’s progress and work, ask and listen, share next year; never pressure.'),
   s('Update the same day','Confirmed, still undecided with a next date, or leaving with the reason.'),
   s('Families who are leaving','A kind exit conversation if they agree; records and certificates handed over on time.'),
   s('Review weekly','Renewals against the target, undecided remaining, reasons as counts.')],
  messages:[
   m('invite','Meeting invite','Hello {parent}, I’m {teacher}, {child}’s class teacher. I’d like to spend 15 minutes with you on {child}’s progress this year and plans for next year. Would {time} suit you?','नमस्ते {parent} जी, मैं {child} की क्लास टीचर {teacher} हूँ। मैं आपके साथ {child} की इस साल की प्रगति और अगले साल के बारे में 15 मिनट बात करना चाहती हूँ। क्या {time} आपके लिए ठीक रहेगा?'),
   m('reminder','Reminder to confirmed families','Re-admission for {child} for {season} closes on {date}. Details: {link}. Thank you for staying with us.','{child} का {season} के लिए री-एडमिशन {date} को बंद होगा। जानकारी: {link}। हमारे साथ बने रहने के लिए धन्यवाद।')],
  rules:['Status and reasons are seen only by the school’s staff; reports outside show counts, never names.','No pressure, threats about seats, or deadlines that aren’t real.','A family that leaves gets records and certificates on time.']},

 {id:'parent_routine',name:'Parent routine form',
  summary:'A two-page sheet sent home with every child: a day in hourly blocks for holistic development (सर्वांगीण विकास) and a month of small family activities. Keeps current families close to the school.',
  bestFor:'Current families, before parent meetings and renewals',when:'One month at a time; new activities each month',
  team:'Principal, class teachers, front office (printing)',growthButton:false,
  metrics:['copies','forms'],
  steps:[
   s('Set up the form','Choose the age groups, pick the week 3 and 4 activities (or leave them for class teachers), the colour and the QR link. Print one test copy.'),
   s('Check the Hindi','A Hindi-speaking teacher reads the test copy once before printing for every class.'),
   s('Brief the class teachers','Ten minutes: why the form matters, how to explain it, appreciate and never grade, no photos of children in groups.'),
   s('Tell parents first','The class teacher sends the introduction message (text or a one-minute voice note) a day before the sheet goes home.'),
   s('Send it home','One sheet per child in the bag or diary. Add the number printed to “Copies printed”.'),
   s('Weekly nudge','Each Monday, the class teacher sends that week’s activity to the class group.'),
   s('Collect and appreciate','When sheets come back: a stamp or sticker, a word of thanks and the teacher’s note. Add the number returned to “Forms filled”.'),
   s('Review','At the month’s end: sheets returned per class and what parents said. Use it in parent meetings and renewal meetings.')],
  messages:[
   m('intro','Introduction to parents','Dear parents, tomorrow your child will bring home a two-page sheet from {school}: “My child’s day” and this month’s family activities. It helps us work together on your child’s all-round development. It is not a test and there are no marks. Please fill page 1 for one normal day, and try the small activity each week.','प्रिय अभिभावक, कल आपका बच्चा {school} से दो पेज का एक पत्रक घर लाएगा: “मेरे बच्चे का दिन” और इस महीने की पारिवारिक गतिविधियाँ। इससे हम मिलकर आपके बच्चे के सर्वांगीण विकास पर काम कर सकेंगे। यह कोई परीक्षा नहीं है और इसमें कोई अंक नहीं हैं। कृपया पहला पेज किसी एक सामान्य दिन के लिए भरें, और हर हफ़्ते की छोटी गतिविधि करके देखें।'),
   m('weekly','Weekly reminder','This week’s family activity from {school}: {activity}. Tick each day you do it on the sheet. Thank you for joining in!','{school} की इस हफ़्ते की पारिवारिक गतिविधि: {activity}। जिस दिन करें, पत्रक पर ✓ लगाएँ। साथ देने के लिए धन्यवाद!'),
   m('thanks','Thank you','Thank you for filling in the routine sheet. We enjoyed reading what your family noticed. If you like, share one line about your month in the class group.','रूटीन पत्रक भरने के लिए धन्यवाद। आपके परिवार ने जो देखा, उसे पढ़कर अच्छा लगा। चाहें तो इस महीने के बारे में एक पंक्ति कक्षा के ग्रुप में साझा करें।')],
  rules:['Never grade, rank or compare families; thank every family that sends the sheet back.','Nothing about a child is entered in the portal; the sheet stays with the family or the class teacher.','In class groups, share words or drawings; no photos of children without the parent’s consent.','Keep the health advice as printed: morning daylight outdoors, never looking at the sun.']}
];

export const playbook=id=>PLAYBOOKS.find(p=>p.id===id)||null;
export const placeholders=text=>[...new Set((text.match(/\{[a-z]+\}/g)||[]).map(t=>t.slice(1,-1)))];
// Fill a message for one language. Missing values stay as {key} and are listed, so the screen can ask for them.
export function fillMessage(message,lang,values={}){
 const text=lang==='hi'?message.hi:message.en;
 const out=text.replace(/\{([a-z]+)\}/g,(t,k)=>typeof values[k]==='string'&&values[k].trim()?values[k].trim():t);
 return {text:out,missing:placeholders(out)};
}
// Checklist progress for a campaign: `done` holds the step numbers (1-based) marked done.
export function checklist(id,done=[]){
 const p=playbook(id);if(!p)return null;
 const set=new Set(done.filter(n=>Number.isInteger(n)&&n>=1&&n<=p.steps.length));
 return {steps:p.steps.map((st,i)=>({no:i+1,...st,done:set.has(i+1)})),done:set.size,total:p.steps.length};
}
// Teachers see the Growth button only for playbooks that record families in the field, while a campaign they are
// on is running (dates inclusive, in the school's local date). Being on the team is checked by the caller.
export function growthButtonShown(campaign,today){
 const p=playbook(campaign?.playbook);
 return !!(p&&p.growthButton&&!campaign.archived_at&&campaign.starts_on<=today&&today<=campaign.ends_on);
}
