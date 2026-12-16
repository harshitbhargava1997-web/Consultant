// Week overview: the whole plan on hover, and the review beside the grid for the School Success team too
// (owner request, 16 December 2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const rs=readFileSync(new URL('../app/school-success/ui/review-screens.jsx',import.meta.url),'utf8');
const portal=readFileSync(new URL('../app/school-success/ui/portal.jsx',import.meta.url),'utf8');
const css=readFileSync(new URL('../app/school-success/ui/lesson-records.css',import.meta.url),'utf8');

test('the School Success team pages open a lesson or weekly review beside the grid, like school leaders',()=>{
 assert.match(portal,/<ReviewScreens key=\{school \+ from \+ to\} sidePanel data=\{shown\}/);
 assert.match(css,/\.success-app \.shell>main:has\(\.rs-panel\)\{padding-right:clamp\(420px,40vw,600px\)\}/,'wide screens keep the grid visible');
});

test('resting on a lesson shows the whole plan from the day-wise week read, loaded once per teacher and week',()=>{
 assert.match(rs,/weeklyApi\(\{action:'week',school,teacher,week\}\)/);
 assert.match(rs,/const key=teacher\+'\|'\+week;if\(cache\.current\.has\(key\)\)return;/,'one load per teacher and week');
 assert.match(rs,/useEffect\(\(\)=>\{cache\.current=new Map\(\);setPeek\(null\);\},\[school,week,reloadKey\]\);/,'a reload (e.g. after a save) refreshes the plans');
 assert.match(rs,/lesson\.plan\.fields\.map\(f=><div key=\{f\.key\}><b>\{f\.label\}<\/b><p>\{f\.text\}<\/p><\/div>\)/,'every plan heading and its text');
 assert.match(rs,/\(hover: hover\) and \(pointer: fine\)/,'laptops and mice only; a tap opens the review');
 assert.match(rs,/onMouseEnter=\{e=>peekCard\.show\(e,r\.name,x,subjectOf\(g\)\)\} onMouseLeave=\{peekCard\.hide\}/);
 assert.match(rs,/onClick=\{\(\)=>\{peekCard\.close\(\);openDay\(r\.name,d\);\}\}/,'clicking still opens the review');
 assert.doesNotMatch(rs,/Not reviewed yet — click to review/,'the old one-line tooltip is replaced by the card');
});

test('the card sits beside the lesson and stays on screen',async()=>{
 const src=rs.slice(rs.indexOf('export function peekPosition'),rs.indexOf('function PlanPeek'));
 const peekPosition=new Function(src.replace('export ','')+';return peekPosition;')();
 const vp={width:1440,height:900},card={width:380,height:500};
 assert.deepEqual(peekPosition({left:400,right:480,top:200},card,vp),{left:490,top:200},'to the right when it fits');
 assert.deepEqual(peekPosition({left:1200,right:1280,top:200},card,vp),{left:810,top:200},'to the left near the right edge');
 assert.deepEqual(peekPosition({left:400,right:480,top:800},card,vp),{left:490,top:392},'moved up near the bottom');
});
