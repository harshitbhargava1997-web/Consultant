// What the weekly principal report shows, shared by the app view and the PDF so both look the same.
import {percent} from './principal-report.js';

export const REPORT_COLORS={ink:'#20322e',muted:'#66756f',green:'#2b6d55',mint:'#e8f1ea',line:'#dfe7e1',amber:'#9a6400',amberbg:'#fff3d6',light:'#9fc0b2',late:'#c98a14',chipB:'#d7e6df'};
const C=REPORT_COLORS;
export const kpis=t=>[
 {value:String(t.lessons),label:'lessons planned'},
 {value:percent(t.ahead,t.lessons)+'%',label:'planned ahead'},
 {value:percent(t.reflections,t.lessons)+'%',label:'with a reflection'},
 {value:percent(t.evidence,t.lessons)+'%',label:'with classroom evidence'},
 {value:`${t.subjectsReviewed} of ${t.subjects}`,label:'subjects reviewed weekly'}
];
export const timingParts=t=>[
 {label:'Ahead',n:t.ahead,color:C.green},
 {label:'Same day',n:t.same,color:C.light},
 {label:'After the lesson',n:t.late,color:C.late}
];
export const reviewCount=t=>t.subjectsReviewed;
export const ratingParts=t=>[
 {name:'Planning',summary:`${t.planning.A} A · ${t.planning.B} B · ${t.planning.C} C`,parts:[{label:'A Strong',n:t.planning.A,color:C.green},{label:'B Developing',n:t.planning.B,color:C.light},{label:'C Needs support',n:t.planning.C,color:C.late}]},
 {name:'Execution',summary:`${t.execution.A} A · ${t.execution.B} B · ${t.execution.C} C`+(t.execution.none?` · ${t.execution.none} not enough evidence`:''),parts:[{label:'A Strong',n:t.execution.A,color:C.green},{label:'B Developing',n:t.execution.B,color:C.light},{label:'C Needs support',n:t.execution.C,color:C.late},{label:'Not enough evidence',n:t.execution.none,color:C.line}]}
];
