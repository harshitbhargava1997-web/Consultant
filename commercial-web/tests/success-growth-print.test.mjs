// Growth 360° printable templates (lib/school-success/growth-print-pdf.js): suggested lines, checks, and the PDFs.
import test from 'node:test';
import assert from 'node:assert/strict';
import {suggestedLines,printContent,createPrintPdf,unprintable,printFileName,TEMPLATES,THEMES,LIMITS} from '../lib/school-success/growth-print-pdf.js';

const facts={name:'Sunrise Public School',board:'CBSE',classes:'Nursery to Grade 8',address:'12 Park Road',landmark:'near the post office',city:'Jaipur',
 admissionsPhone:'0141 400 0000',officeHours:'Mon–Sat, 9 am to 1 pm',website:'https://sunrise.example.in',highlights:['Phonics from Nursery','Small classes','A','B','C']};
const url='https://schoolsuccess.in/school-success/enquire/AbCdEfGhIjKlMnOpQrStUvWx';

test('suggested lines come from the season, campaign and facts card only',()=>{
 const l=suggestedLines({facts,season:{label:'2027-28'}});
 assert.equal(l.headline,'Admissions open 2027-28');assert.equal(l.subline,'Nursery to Grade 8 · CBSE');
 assert.equal(l.points.length,LIMITS.points);assert.equal(l.cta,'Scan to enquire');
 const o=suggestedLines({facts,campaign:{playbook:'open_day',startsOn:'2027-01-05',endsOn:'2027-01-25'}});
 assert.equal(o.headline,'Open day: come and see us');assert.equal(o.cta,'Visit us 5 Jan – 25 Jan');
 const bare=suggestedLines({facts:{name:'X'},grades:['Nursery','LKG']});
 assert.equal(bare.headline,'Admissions open');assert.equal(bare.subline,'Nursery · LKG');assert.deepEqual(bare.points,[]);
});

test('checks: headline, form link, school name and phone are needed; limits; Hindi is refused for now',()=>{
 const lines=suggestedLines({facts});
 const ok=printContent({facts,lines,url});assert.ok(ok.content,JSON.stringify(ok.problems));
 assert.equal(ok.content.contact.address,'12 Park Road, Near the post office, Jaipur');
 assert.equal(ok.content.contact.website,'sunrise.example.in');
 const bad=printContent({facts:{name:''},lines:{headline:''},url:'https://evil.example/x'});
 assert.deepEqual(bad.problems,['Write a headline.','Choose a form link for the QR code.','Add the school name to the facts card.','Add the admissions phone to the facts card.']);
 assert.match(printContent({facts,lines:{...lines,headline:'x'.repeat(61)},url}).problems[0],/under 60/);
 assert.match(printContent({facts,lines:{...lines,points:['a','b','c','d','e']},url}).problems[0],/up to 4/);
 assert.match(printContent({facts,lines:{...lines,headline:'प्रवेश प्रारंभ'},url}).problems[0],/Hindi text/);
 assert.equal(unprintable('Admissions ₹ – “open”'),false);assert.equal(unprintable('🎉'),true);
 assert.ok(printContent({facts,lines,url:'http://localhost:3100/school-success/enquire/AbCdEfGhIjKlMnOpQrSt'}).content,'local test links work');
});

test('every template and theme makes a PDF of the right size',async()=>{
 const {content}=printContent({facts,lines:suggestedLines({facts}),url});
 const size=d=>[Math.round(d.internal.pageSize.getWidth()),Math.round(d.internal.pageSize.getHeight()),d.getNumberOfPages()];
 assert.deepEqual(size((await createPrintPdf({template:'poster',content})).doc),[210,297,1]);
 assert.deepEqual(size((await createPrintPdf({template:'flyer',content,theme:'blue'})).doc),[148,210,1]);
 assert.deepEqual(size((await createPrintPdf({template:'flyer',twoUp:true,content,theme:'maroon'})).doc),[297,210,1]);
 assert.deepEqual(size((await createPrintPdf({template:'cards',content,theme:'navy'})).doc),[210,297,1]);
 for(const theme of Object.keys(THEMES))assert.ok((await createPrintPdf({template:'poster',content,theme})).doc);
 await assert.rejects(createPrintPdf({template:'banner',content}),/Choose a template/);
 assert.equal(printFileName('poster',content),'Poster (A4) - Sunrise Public School.pdf');
 assert.deepEqual(Object.keys(TEMPLATES),['poster','flyer','cards']);
});
