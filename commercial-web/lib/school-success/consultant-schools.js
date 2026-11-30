// Consultant user management (owner decision, 30 November 2026). A consultant works on the schools Super Admin
// allocated plus the schools they add or import themselves. A school that is already in the School Success
// directory can only be allocated by Super Admin: a consultant never claims it, whoever (if anyone) has it.
import {importHeader} from './usage-import.js';

const clean=v=>String(v??'').trim();
// The school a usage row belongs to (the same column the reports use: centre, else institution).
export function importRowSchool(original){
 if(!original||typeof original!=='object'||Array.isArray(original))return '';
 const r={};for(const [k,v] of Object.entries(original))r[importHeader(k)]=v;
 return clean(r.Center)||clean(r.Institution);
}
// Splits one import batch for a consultant. allowed: their schools; known: every directory school.
// → {keep: rows to import, newSchools: names that will be added to their schools, rejected: [{file,row,reason}]}
export function classifyImportRows(rows,{allowed,known,canAddSchools}){
 const mine=new Set(allowed),dir=new Set(known),keep=[],newSchools=new Set(),rejected=[];
 rows.forEach((row,i)=>{
  const school=importRowSchool(row);
  // Rows without a school go on: the import rejects them with its usual message.
  if(!school||mine.has(school)){keep.push(row);return;}
  if(!dir.has(school)&&canAddSchools){keep.push(row);newSchools.add(school);return;}
  rejected.push({file:clean(row?._source_file).slice(0,250)||'Workbook',row:Number(row?._excel_row)||i+2,
   reason:dir.has(school)?`"${school}" is already in School Success but is not one of your schools. Ask Super Admin to allocate it.`:`"${school}" is not one of your schools. Ask Super Admin to add it.`});
 });
 return {keep,newSchools:[...newSchools],rejected};
}
// Adds schools to a consultant's own list (append-only in practice: Super Admin removes them). store: {read(key),
// write(key,value,{action,record})}. Returns the schools that were new to the grant.
export function withAddedSchools(grant,schools,via,at){
 const have=new Set([...(grant.schools||[]),...(grant.added||[]).map(a=>a.school)]),fresh=[];
 for(const s of schools){const name=clean(s);if(!name||have.has(name))continue;have.add(name);fresh.push({school:name,via,at});}
 return {grant:{...grant,added:[...(grant.added||[]),...fresh]},fresh};
}
