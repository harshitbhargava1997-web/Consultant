// Evidence opens inside the page (owner request, 16 December 2026), and the Week overview hover card shows the
// evidence the teacher shared.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');

test('the viewer shows photos, videos, voice notes and PDFs in the page, with a new-tab fallback', () => {
 const v=read('app/school-success/ui/evidence-viewer.jsx');
 assert.match(v,/kind==='Photo'\)return <img/);assert.match(v,/kind==='Video'\)return <video/);
 assert.match(v,/kind==='Audio'\)return <div className="ev-view-audio"><audio/);assert.match(v,/kind==='PDF'\)return <iframe/);
 assert.match(v,/role="dialog" aria-modal="true"/);assert.match(v,/createPortal\(/);
 assert.match(v,/addEventListener\('keydown',key,true\)/);assert.match(v,/e\.key==='Escape'\)\{e\.stopPropagation\(\)/);
 assert.match(v,/Open in new tab/);assert.match(v,/\/\^https\?:\\\/\\\/\/i/);
 assert.doesNotMatch(v,/console\./);
});

test('review files open in the viewer; modified clicks still open a new tab', () => {
 const ui=read('app/school-success/ui/review-screens.jsx');
 assert.match(ui,/function Files\(\{title,files\}\)\{const viewer=useEvidenceViewer\(\)/);
 assert.match(ui,/if\(e\.ctrlKey\|\|e\.metaKey\|\|e\.shiftKey\|\|e\.button\)return;e\.preventDefault\(\);viewer\.open\(files,i,title\)/);
});

test('the hover card lists the shared evidence and opens it in the viewer', () => {
 const ui=read('app/school-success/ui/review-screens.jsx');
 assert.match(ui,/\['Classroom activities',l\.activities\]/);
 assert.match(ui,/<PeekEvidence lesson=\{lesson\} onView=\{onView\}\/>/);
 assert.match(ui,/No evidence shared for this lesson yet/);
 assert.match(ui,/onView=\{\(files,i,title\)=>\{clearTimeout\(timer\.current\);setPeek\(null\);viewer\.open\(files,i,title\);\}\}/);
 assert.match(ui,/show:\(\.\.\.a\)=>\{if\(!viewer\.isOpen\)show\(\.\.\.a\);\}/);
});
