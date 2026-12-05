import { readFileSync } from 'node:fs';
import { InputError } from './crud.mjs';
export const definitions = JSON.parse(readFileSync(new URL('../shared/operating-tables.json', import.meta.url), 'utf8'));
const sources = {
  patient: { from:'public.patient p', id:'p.patient_id', label:"p.first_name || ' ' || p.last_name" },
  medical_staff:{from:'public.medical_staff p',id:'p.staff_id',label:"p.first_name || ' ' || p.last_name"},
  surgeon:{from:'public.surgeon s JOIN public.medical_staff p USING(staff_id)',id:'s.staff_id',label:"p.first_name || ' ' || p.last_name"},
  operating_room:{from:'public.operating_room r',id:'r.room_id',label:"'Room ' || r.room_number::text"},
  equipment:{from:'public.equipment e',id:'e.equipment_id',label:"e.equipment_name || ' / ' || e.serial_number"},
  surgery:{from:'public.surgery s JOIN public.patient p USING(patient_id)',id:'s.surgery_id',label:"s.procedure_name || ' / ' || p.first_name || ' ' || p.last_name || ' / ' || s.scheduled_date::text"},
  lab_patient:{from:'public.patient p',id:'p.patient_id',label:'p.full_name'},
};
const from = table => table==='identity'?'public.patient_identity_link':'public.'+table;
function definition(table) {
  if (!Object.hasOwn(definitions,table)) throw new InputError('Unknown table',404);
  return definitions[table];
}
function value(field,v) {
  if(v===null&&field.nullable)return null;
  const invalid=()=>{throw new InputError('Invalid value: '+field.name);};
  switch(field.kind) {
    case 'int': if(!Number.isInteger(v)||v< -2147483648||v>2147483647)invalid(); break;
    case 'bool': if(typeof v!=='boolean')invalid();break;
    case 'decimal': if(typeof v!=='number'||!Number.isFinite(v)||Math.abs(v)>=10**(field.precision-field.scale)||Math.abs(v*10**field.scale-Math.round(v*10**field.scale))>0.00001)invalid();break;
    case 'date': if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v)||!Number.isFinite(Date.parse(v))||new Date(v).toISOString().slice(0,10)!==v||v.startsWith('0000'))invalid();break;
    case 'time': if(typeof v!=='string'||!/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,6})?)?$/.test(v))invalid();break;
    case 'choice': if(!field.choices.some(([key])=>key===v))invalid();break;
    case 'text': if(typeof v!=='string'||!v.trim()||(field.max&&v.length>field.max))invalid();return v.trim();
    default: invalid();
  }
  return v;
}
function vals(input,fields) {
  if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).length!==fields.length||fields.some(f=>!Object.hasOwn(input,f.name)))throw new InputError('Incorrect fields');
  return fields.map(f=>value(f,input[f.name]));
}
const keysOf=d=>d.keys.map(k=>d.fields.find(f=>f.name===k));
const where=(d,start=1)=>d.keys.map((k,i)=>k+' = $'+(i+start)).join(' AND ');
const projection=(d,alias='')=>d.fields.map(f=>alias+f.name+(['date','time'].includes(f.kind)?'::text AS '+f.name:'')).join(', ');
export function command(table,op,key,values) {
  const d=definition(table), fields=d.fields, names=fields.map(f=>f.name), changed=fields.filter(f=>!d.keys.includes(f.name));
  const target=from(table), returning=projection(d);
  if(op==='create')return {sql:'INSERT INTO '+target+' ('+names.join(', ')+') VALUES ('+names.map((_,i)=>'$'+(i+1)).join(', ')+') RETURNING '+returning,params:vals(values,fields)};
  const k=vals(key,keysOf(d));
  if(op==='update')return {sql:'UPDATE '+target+' SET '+changed.map((f,i)=>f.name+' = $'+(i+1)).join(', ')+(table==='identity'?', verified_at=now()':'')+' WHERE '+where(d,changed.length+1)+' RETURNING '+returning,params:[...vals(values,changed),...k]};
  if(op==='delete')return {sql:'DELETE FROM '+target+' WHERE '+where(d)+' RETURNING '+returning,params:k};
  throw new InputError('Unknown operation');
}
export async function record(pool,table,key) {
  const d=definition(table),r=await pool.query('SELECT '+projection(d)+' FROM '+from(table)+' WHERE '+where(d),vals(key,keysOf(d)));
  if(!r.rows.length)throw new InputError('Record not found',404);
  return r.rows[0];
}
function sourceFor(ref) {
  if(!Object.hasOwn(sources,ref))throw new InputError('Unknown reference',404);
  return sources[ref];
}
// Reference searches are bounded and parameterized. IDs are retained only for selection.
export async function options(pool,ref,q='') {
  const s=sourceFor(ref);
  if(typeof q!=='string'||q.length>120)throw new InputError('Invalid search');
  const sql='SELECT '+s.id+' AS id, '+s.label+' AS label FROM '+s.from+' WHERE strpos(lower('+s.label+'),lower($1))>0 OR '+s.id+'::text=$1 ORDER BY '+s.id+' LIMIT 50';
  return (await pool.query(sql,[q])).rows;
}
export async function referenceLabel(pool,ref,id) {
  const s=sourceFor(ref);
  if(!Number.isInteger(id)||id< -2147483648||id>2147483647)throw new InputError('Invalid reference ID');
  return (await pool.query('SELECT '+s.label+' AS label FROM '+s.from+' WHERE '+s.id+'=$1',[id])).rows[0]?.label??null;
}
export function pageSql(table) {
  const d=definition(table);
  const joins=[],labels=[];
  // Join each reference through a derived label relation. Bridge labels use the FDW for remote patients.
  for(const f of d.fields.filter(f=>f.reference)){
    const s=sourceFor(f.reference);
    const a='r'+joins.length;
    const source=table==='identity'&&f.reference==='patient'?s.from.replace('public.patient','operating_fdw.patient'):s.from;
    joins.push('LEFT JOIN (SELECT '+s.id+' AS id, '+s.label+' AS label FROM '+source+') '+a+' ON '+a+'.id=b.'+f.name);
    labels.push(a+'.label AS '+f.name+'_label');
  }
  return 'SELECT '+[projection(d,'b.'),...labels,...(table==='identity'?['b.verified_at::text AS verified_at']:[])].join(', ')+' FROM '+from(table)+' b '+joins.join(' ')+' ORDER BY '+d.keys.map(k=>'b.'+k).join(', ')+' LIMIT $1 OFFSET $2';
}
export async function page(pool,table,limit,offset) {
  const sql=pageSql(table);
  const client=await pool.connect();
  try{
    await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
    const count=await client.query('SELECT count(*)::int AS total FROM '+from(table));
    const data=await client.query(sql,[limit,offset]);
    await client.query('COMMIT');
    return {rows:data.rows,total:count.rows[0].total,limit,offset};
  }catch(e){try{await client.query('ROLLBACK');}catch{}throw e;}finally{client.release();}
}
async function tx(pool,work) {
  const client=await pool.connect();
  try {await client.query('BEGIN READ WRITE');const result=await work(client);await client.query('COMMIT');return result;}
  catch(e){try{await client.query('ROLLBACK');}catch{}throw e;}finally{client.release();}
}
async function execute(client,c) {
  const r=await client.query(c.sql,c.params);
  if(!r.rows.length)throw new InputError('Record not found',404);
  return r.rows[0];
}
// Serialize application-level bridge writes and remote identity changes on the lab DB.
// This is not a distributed transaction; direct external writes remain outside the guard.
export async function mutate(lab,operating,table,op,key,values) {
  const c=command(table,op,key,values);
  if(table==='identity')return tx(lab,async client=>{
    await client.query('SELECT pg_advisory_xact_lock(24004)');
    return execute(client,c); // existing stage-C trigger verifies remote identity
  });
  if(table==='patient'&&op!=='create')return tx(lab,async guard=>{
    await guard.query('SELECT pg_advisory_xact_lock(24004)');
    return tx(operating,async client=>{
      const id=key.patient_id;
      const old=(await client.query('SELECT first_name,last_name,date_of_birth::text AS date_of_birth FROM public.patient WHERE patient_id=$1 FOR UPDATE',[id])).rows[0];
      if(!old)throw new InputError('Record not found',404);
      if(op==='delete'||old.first_name!==values.first_name.trim()||old.last_name!==values.last_name.trim()||old.date_of_birth!==values.date_of_birth){
        if((await guard.query('SELECT 1 FROM public.patient_identity_link WHERE operating_patient_id=$1',[id])).rows.length)throw new InputError('Remove or reverify the identity link before changing or deleting the linked patient',409);
      }
      return execute(client,c);
    });
  });
  return tx(operating,client=>execute(client,c));
}
