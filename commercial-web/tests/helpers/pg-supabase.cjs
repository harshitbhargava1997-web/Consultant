// Test helper: the small part of the supabase-js query builder that growth-store.js and parent-connect-store.js use, run on a local PostgreSQL
// through the `pg` package. Lets the store be tested against the real proposed SQL (constraints, triggers) without
// Supabase. Not used by the app. Returns {data,error} like supabase-js; errors carry the Postgres code.
function adapter(pool){
 const {types}=require('pg');
 types.setTypeParser(1082,v=>v);                                   // date → 'YYYY-MM-DD'
 types.setTypeParser(1184,v=>new Date(v).toISOString());           // timestamptz → ISO text
 types.setTypeParser(20,v=>Number(v));types.setTypeParser(1700,v=>Number(v));
 const id=n=>'"'+String(n).replace(/"/g,'')+'"';
 const cols=c=>!c||c==='*'?'*':c.split(',').map(x=>id(x.trim())).join(',');
 class Q{
  constructor(t){this.t=t;this.op='select';this.c='*';this.w=[];this.args=[];this.o=[];this.n=null;this.one=false;this.ret=null;}
  arg(v){this.args.push(v);return '$'+this.args.length;}
  select(c,opts){if(this.op==='select'){this.c=c||'*';this.count=Boolean(opts?.count);}else this.ret=c||'*';return this;}
  eq(c,v){this.w.push(id(c)+' = '+this.arg(v));return this;}
  is(c,v){this.w.push(id(c)+(v===null?' is null':' is not null'));return this;}
  not(c,op,v){if(op!=='is'||v!==null)throw Error('not: only not(column,\'is\',null) is supported');this.w.push(id(c)+' is not null');return this;}
  in(c,v){this.w.push(id(c)+' = any('+this.arg(v)+')');return this;}
  gte(c,v){this.w.push(id(c)+' >= '+this.arg(v));return this;}
  lte(c,v){this.w.push(id(c)+' <= '+this.arg(v));return this;}
  lt(c,v){this.w.push(id(c)+' < '+this.arg(v));return this;}
  like(c,v){this.w.push(id(c)+' like '+this.arg(v));return this;}
  order(c,{ascending=true}={}){this.o.push(id(c)+(ascending?' asc':' desc'));return this;}
  limit(n){this.n=n;return this;}
  maybeSingle(){this.one=true;return this;}
  insert(rows){this.op='insert';this.rows=[].concat(rows);return this;}
  upsert(rows,{onConflict,ignoreDuplicates}={}){this.op='upsert';this.rows=[].concat(rows);this.conflict=onConflict;this.ignore=ignoreDuplicates;return this;}
  update(row){this.op='update';this.row=row;return this;}
  delete(){this.op='delete';return this;}
  sql(){
   const where=this.w.length?' where '+this.w.join(' and '):'',ret=this.ret?' returning '+cols(this.ret):'';
   if(this.op==='select'&&this.count)return 'select count(*)::int as n from '+id(this.t)+where;
   if(this.op==='select')return 'select '+cols(this.c)+' from '+id(this.t)+where+(this.o.length?' order by '+this.o.join(','):'')+(this.n?' limit '+Number(this.n):'');
   if(this.op==='update'){const set=Object.entries(this.row).map(([k,v])=>id(k)+' = '+this.arg(v)).join(',');return 'update '+id(this.t)+' set '+set+where+ret;}
   if(this.op==='delete')return 'delete from '+id(this.t)+where+ret;
   const keys=[...new Set(this.rows.flatMap(Object.keys))];
   const values=this.rows.map(r=>'('+keys.map(k=>k in r?this.arg(r[k]):'default').join(',')+')').join(',');
   let s='insert into '+id(this.t)+'('+keys.map(id).join(',')+') values '+values;
   if(this.op==='upsert'){const target=this.conflict.split(',').map(id).join(',');s+=' on conflict ('+target+') '+(this.ignore?'do nothing':'do update set '+keys.map(k=>id(k)+' = excluded.'+id(k)).join(','));}
   return s+ret;
  }
  async exec(){
   try{const r=await pool.query(this.sql(),this.args);const rows=r.rows;if(this.count)return {count:rows[0].n,error:null};return {data:this.one?rows[0]||null:this.op==='select'||this.ret?rows:null,error:null};}
   catch(e){return {data:null,error:{code:e.code,message:e.message}};}
  }
  then(ok,bad){return this.exec().then(ok,bad);}
 }
 return {from:t=>new Q(t)};
}
module.exports={adapter};
