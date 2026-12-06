import { readFileSync } from 'node:fs';
import { InputError } from './crud.mjs';

const catalog=JSON.parse(readFileSync(new URL('./stage-b-catalog.json',import.meta.url),'utf8'));
const MAX_ROWS=500;
const queryMap=new Map(catalog.selects.map(q=>[q.id,q]));
const demoMap=new Map(catalog.dml.map(q=>[q.id,q]));
export function queryCatalog(){
  return {selects:catalog.selects.map(q=>({id:q.id,label:q.label,variants:q.variants.length})),dml:catalog.dml.map(q=>({id:q.id,label:q.label}))};
}
async function transaction(pool,work,{readOnly=false,rollback=false}={}){
  const client=await pool.connect();
  let discard;
  try{
    await client.query(readOnly?'BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY':'BEGIN');
    // Fixed schema resolution for the original unqualified Stage B statements.
    await client.query('SET LOCAL search_path TO pg_catalog, public');
    const result=await work(client);
    await client.query(rollback?'ROLLBACK':'COMMIT');
    return result;
  }catch(error){
    try{await client.query('ROLLBACK');}catch(e){discard=e;}
    throw error;
  }finally{client.release(discard);}
}
function limited(rows){return {rows:rows.slice(0,MAX_ROWS),truncated:rows.length>MAX_ROWS};}
export async function selectReport(pool,id,variant=0){
  const q=queryMap.get(id);
  if(!q)throw new InputError('Unknown query',404);
  if(!Number.isInteger(variant)||variant<0||variant>=q.variants.length)throw new InputError('Invalid query variant');
  return transaction(pool,async c=>{
    const r=await c.query(q.variants[variant]+'\nLIMIT '+(MAX_ROWS+1));
    return {id,variant,label:q.label,...limited(r.rows)};
  },{readOnly:true});
}
export async function demoReport(pool,id){
  const q=demoMap.get(id);
  if(!q)throw new InputError('Unknown demonstration',404);
  return transaction(pool,async c=>{
    const results=[];
    for(const sql of q.statements){
      const r=await c.query(sql);
      results.push({command:r.command,rowCount:r.rowCount,...limited(r.rows)});
    }
    const start=q.id==='D3'?1:0;
    return {id,label:q.label,before:results[start],change:results[start+1],after:results[start+2],rolledBack:true};
  },{rollback:true});
}
const validDate=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&!v.startsWith('0000')&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
export function dateRange(body){
  const from=body?.from,to=body?.to,onlyActionable=body?.onlyActionable??false;
  if(!validDate(from)||!validDate(to)||from>to)throw new InputError('Invalid date interval');
  if(typeof onlyActionable!=='boolean')throw new InputError('Invalid actionable filter');
  return [from,to,onlyActionable];
}
export function patientId(body){
  const v=body?.patientId;
  if(!Number.isInteger(v)||v< -2147483648||v>2147483647)throw new InputError('Invalid patient ID');
  return v;
}
async function surgeryFunction(c,from,to,onlyActionable){
  await c.query("SELECT public.get_surgery_review($1::date,$2::date,'stage_e_review'::refcursor,$3::boolean)",[from,to,onlyActionable]);
  const fetched=await c.query('FETCH FORWARD 501 FROM stage_e_review');
  await c.query('CLOSE stage_e_review');
  const output=limited(fetched.rows);
  const ids=output.rows.map(r=>r.surgery_id);
  const labIds=output.rows.filter(r=>r.lab_patient_id!==null).map(r=>r.lab_patient_id);
  const surgeryLabels=ids.length?(await c.query("SELECT s.surgery_id,s.procedure_name, p.first_name || ' ' || p.last_name AS operating_patient_name FROM operating_fdw.surgery s JOIN operating_fdw.patient p ON p.patient_id=s.patient_id WHERE s.surgery_id=ANY($1::int[])",[ids])).rows:[];
  const patientLabels=labIds.length?(await c.query('SELECT patient_id,full_name AS laboratory_patient_name FROM public.patient WHERE patient_id=ANY($1::int[])',[labIds])).rows:[];
  const sl=new Map(surgeryLabels.map(r=>[r.surgery_id,r]));
  const pl=new Map(patientLabels.map(r=>[r.patient_id,r.laboratory_patient_name]));
  output.rows=output.rows.map(r=>({...r,procedure_name:sl.get(r.surgery_id)?.procedure_name??null,operating_patient_name:sl.get(r.surgery_id)?.operating_patient_name??null,laboratory_patient_name:pl.get(r.lab_patient_id)??null}));
  return output;
}
const reviewFrom="FROM public.stage_d_surgery_review r LEFT JOIN public.patient p ON p.patient_id=r.lab_patient_id LEFT JOIN operating_fdw.surgery s ON s.surgery_id=r.surgery_id LEFT JOIN operating_fdw.patient op ON op.patient_id=s.patient_id";
const reviewProjection="r.*, p.full_name AS laboratory_patient_name, s.procedure_name, op.first_name || ' ' || op.last_name AS operating_patient_name";
const auditFrom="FROM public.stage_d_order_review_audit a LEFT JOIN public.lab_order o ON o.order_id=a.order_id LEFT JOIN public.patient p ON p.patient_id=o.patient_id";
const auditProjection="a.*,p.full_name AS patient_name";
async function reviewState(c,from,to){
  const where=' WHERE r.scheduled_date BETWEEN $1::date AND $2::date';
  const params=[from,to];
  const count=await c.query('SELECT count(*)::int AS total FROM public.stage_d_surgery_review r'+where,params);
  const r=await c.query('SELECT '+reviewProjection+' '+reviewFrom+where+' ORDER BY r.scheduled_date,r.surgery_id LIMIT 501',params);
  return {total:count.rows[0].total,...limited(r.rows)};
}
async function surgeryProcedure(c,from,to){
  // Match the procedure's existing lock so before/after snapshots cannot race another refresh.
  await c.query('LOCK TABLE public.stage_d_surgery_review IN SHARE ROW EXCLUSIVE MODE');
  const before=await reviewState(c,from,to);
  await c.query('CALL public.refresh_surgery_review($1::date,$2::date)',[from,to]);
  const after=await reviewState(c,from,to);
  return {before,after};
}
async function patientFunction(c,id){
  const r=await c.query('SELECT public.get_patient_lab_summary($1::integer) AS summary',[id]);
  const p=await c.query('SELECT full_name FROM public.patient WHERE patient_id=$1',[id]);
  return {...r.rows[0].summary,patient_name:p.rows[0]?.full_name??null};
}
async function orderStates(c,id){
  const count=await c.query('SELECT count(*)::int AS total FROM public.lab_order WHERE patient_id=$1',[id]);
  const r=await c.query('SELECT o.order_id,p.full_name AS patient_name,o.order_status,o.review_state,o.reviewed_at FROM public.lab_order o JOIN public.patient p USING(patient_id) WHERE o.patient_id=$1 ORDER BY o.order_id LIMIT 501',[id]);
  return {total:count.rows[0].total,...limited(r.rows)};
}
async function patientProcedure(c,id){
  await c.query('SELECT order_id FROM public.lab_order WHERE patient_id=$1 ORDER BY order_id FOR UPDATE',[id]);
  const before=await orderStates(c,id);
  const mark=(await c.query('SELECT coalesce(max(audit_id),0)::text AS mark FROM public.stage_d_order_review_audit')).rows[0].mark;
  await c.query('CALL public.review_patient_orders($1::integer)',[id]);
  const after=await orderStates(c,id);
  const audit=await c.query('SELECT '+auditProjection+' '+auditFrom+' WHERE o.patient_id=$1 AND a.audit_id>$2::bigint ORDER BY a.audit_id LIMIT 501',[id,mark]);
  return {before,after,audit:limited(audit.rows)};
}
export async function runProgram(pool,program,body){
  if(['F1','P1','main-surgery'].includes(program)){
    const [from,to,onlyActionable]=dateRange(body);
    if(program==='F1')return transaction(pool,async c=>({program,result:await surgeryFunction(c,from,to,onlyActionable)}),{readOnly:true});
    return transaction(pool,async c=>{
      const result=program==='main-surgery'?await surgeryFunction(c,from,to,onlyActionable):undefined;
      return {program,result,...await surgeryProcedure(c,from,to),committed:true};
    });
  }
  if(['F2','P2','main-patient'].includes(program)){
    const id=patientId(body);
    if(program==='F2')return transaction(pool,async c=>({program,summary:await patientFunction(c,id)}),{readOnly:true});
    return transaction(pool,async c=>{
      const summary=program==='main-patient'?await patientFunction(c,id):undefined;
      return {program,summary,...await patientProcedure(c,id),committed:true};
    });
  }
  throw new InputError('Unknown program',404);
}
export async function controlPage(pool,table,limit,offset){
  const review=table==='surgery-review';
  if(!review&&table!=='order-audit')throw new InputError('Unknown control table',404);
  const name=review?'public.stage_d_surgery_review':'public.stage_d_order_review_audit';
  const sql='SELECT '+(review?reviewProjection:auditProjection)+' '+(review?reviewFrom:auditFrom)+' ORDER BY '+(review?'r.scheduled_date,r.surgery_id':'a.audit_id DESC')+' LIMIT $1 OFFSET $2';
  return transaction(pool,async c=>{
    const count=await c.query('SELECT count(*)::int AS total FROM '+name);
    const r=await c.query(sql,[limit,offset]);
    return {rows:r.rows,total:count.rows[0].total,limit,offset};
  },{readOnly:true});
}
export async function surgeryDateBounds(pool){
  return transaction(pool,async c=>{
    const r=await c.query("SELECT min(scheduled_date)::text AS earliest,max(scheduled_date)::text AS latest,(max(scheduled_date)-6)::text AS suggested_from FROM operating_fdw.surgery WHERE status IN ('scheduled','in_progress')");
    return r.rows[0];
  },{readOnly:true});
}
