// Grades 6–8 across School Success (owner decision, 6 December 2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import {teacherGrades,subjectsFor,middleSubjects,primarySubjects,prePrimarySubjects,teacherSubjects} from '../lib/school-success/teacher-flow.js';
import {GRADES,parseClass} from '../lib/school-success/students.js';

test('lesson plans, students and Library books offer Nursery to Grade 8',()=>{
 for(const list of [teacherGrades,GRADES])assert.deepEqual(list.slice(-4),['Grade 5','Grade 6','Grade 7','Grade 8']);
 assert.equal(teacherGrades[0],'Nursery');
});

test('Grades 6–8 show the middle-school subjects; other classes are unchanged',()=>{
 for(const g of ['Grade 6','Grade 7','Grade 8'])assert.deepEqual(subjectsFor(g),middleSubjects);
 assert.ok(middleSubjects.includes('Sanskrit')&&!middleSubjects.includes('Environmental Studies (EVS)')&&!middleSubjects.includes('Phonics / Literacy'));
 assert.deepEqual(subjectsFor('Grade 5'),primarySubjects);assert.deepEqual(subjectsFor('LKG'),prePrimarySubjects);
 assert.ok(teacherSubjects.includes('Sanskrit'),'filters list every subject');
});

test('the student roster import accepts Grades 6–8',()=>{
 assert.deepEqual(parseClass('Grade 8 B'),{grade:'Grade 8',section:'B'});
 assert.deepEqual(parseClass('class 6'),{grade:'Grade 6',section:''});
 assert.equal(parseClass('Grade 9 A'),null);
});
