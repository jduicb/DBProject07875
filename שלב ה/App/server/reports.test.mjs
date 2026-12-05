import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { queryCatalog, selectReport, demoReport, dateRange, patientId, runProgram, controlPage, surgeryDateBounds } from './reports.mjs';

function fake(handler){
  const calls=[];let released=0;
  const client={query:async(sql,params)=>{calls.push({sql,params});const output=await handler(sql,params);return {command:sql.split(/\s/)[0],rowCount:output?.length??0,rows:output??[]};},release:()=>{released++;}};
  return {pool:{connect:async()=>client},calls,released:()=>released};
}
test('catalog retains all original Stage B SELECTs and demo statements',()=>{
  const source=readFileSync(new URL('../../../שלב ב/Queries.sql',import.meta.url),'utf8');
  const stored=JSON.parse(readFileSync(new URL('./stage-b-catalog.json',import.meta.url),'utf8'));
  const meta=queryCatalog();
  assert.deepEqual(meta.selects.map(q=>q.id),Array.from({length:8},(_,i)=>'Q'+(i+1)));
  assert.deepEqual(meta.selects.map(q=>q.variants),[2,2,2,2,1,1,1,1]);
  assert.deepEqual(meta.dml.map(q=>q.id),['U1','U2','U3','D1','D2','D3']);
  for(const q of stored.selects)for(const sql of q.variants)assert.ok(source.includes(sql+'\nLIMIT 5;'),q.id);
  for(const d of stored.dml)for(const sql of d.statements)assert.ok(source.includes(sql+';'),d.id);
});
test('query results are read-only, bounded and reject arbitrary SQL',async()=>{
  const f=fake(sql=>sql.endsWith('LIMIT 501')?Array.from({length:501},(_,i)=>({i})):[]);
  const r=await selectReport(f.pool,'Q1',1);
  assert.equal(r.rows.length,500);assert.equal(r.truncated,true);
  assert.match(f.calls[0].sql,/READ ONLY/);assert.equal(f.calls.at(-1).sql,'COMMIT');assert.equal(f.released(),1);
  await assert.rejects(selectReport(f.pool,'DROP TABLE patient',0),e=>e.status===404);
  await assert.rejects(selectReport(f.pool,'Q5',1),e=>e.status===400);
});
test('all DML demonstrations roll back, including D3 seed',async()=>{
  for(const {id} of queryCatalog().dml){
    const f=fake(()=>[{value:1}]);const r=await demoReport(f.pool,id);
    assert.equal(r.rolledBack,true);assert.equal(f.calls.at(-1).sql,'ROLLBACK');
    assert.ok(!f.calls.some(c=>c.sql==='COMMIT'));assert.equal(f.released(),1);
    if(id==='D3')assert.match(f.calls[2].sql,/^INSERT INTO lab_order/);
  }
});
test('failed demo rolls back and releases',async()=>{
  const f=fake(sql=>{if(sql.startsWith('DELETE'))throw new Error('constraint');return [];});
  await assert.rejects(demoReport(f.pool,'D1'),/constraint/);
  assert.equal(f.calls.at(-1).sql,'ROLLBACK');assert.equal(f.released(),1);
});
test('validate dates, booleans, integer identifiers and program allowlist',async()=>{
  assert.deepEqual(dateRange({from:'2026-12-01',to:'2026-12-05'}),['2026-12-01','2026-12-05',false]);
  assert.throws(()=>dateRange({from:'2026-02-30',to:'2026-12-05'}));
  assert.throws(()=>dateRange({from:'2026-12-05',to:'2026-12-01'}));
  assert.throws(()=>dateRange({from:'2026-12-01',to:'2026-12-05',onlyActionable:'false'}));
  assert.throws(()=>patientId({patientId:'1'}));assert.throws(()=>patientId({patientId:2147483648}));
  await assert.rejects(runProgram(fake(()=>[]).pool,'unknown',{}),e=>e.status===404);
});
test('refcursor is opened, fetched and closed on the same transaction',async()=>{
  const f=fake(sql=>sql.startsWith('FETCH')?[{surgery_id:4,lab_patient_id:null}]:sql.includes('operating_fdw.surgery s JOIN')?[{surgery_id:4,procedure_name:'Demo',operating_patient_name:'Sample'}]:[]);
  const r=await runProgram(f.pool,'F1',{from:'2026-12-01',to:'2026-12-05',onlyActionable:true});
  assert.equal(r.result.rows[0].procedure_name,'Demo');
  const open=f.calls.findIndex(c=>c.sql.includes('get_surgery_review'));
  assert.deepEqual(f.calls[open].params,['2026-12-01','2026-12-05',true]);
  assert.equal(f.calls[open+1].sql,'FETCH FORWARD 501 FROM stage_e_review');
  assert.equal(f.calls[open+2].sql,'CLOSE stage_e_review');
  assert.equal(f.calls.at(-1).sql,'COMMIT');assert.equal(f.released(),1);
});
test('combined surgery main calls function then procedure and commits before/after results',async()=>{
  const f=fake(sql=>sql.startsWith('SELECT count')?[{total:2}]:[]);
  const r=await runProgram(f.pool,'main-surgery',{from:'2026-12-01',to:'2026-12-05'});
  const open=f.calls.findIndex(c=>c.sql.includes('get_surgery_review'));
  const call=f.calls.findIndex(c=>c.sql.startsWith('CALL public.refresh_surgery_review'));
  assert.ok(open>=0&&call>open);assert.equal(r.before.total,2);assert.equal(r.after.total,2);
  assert.equal(r.committed,true);assert.equal(f.calls.at(-1).sql,'COMMIT');
});
test('combined patient program captures summary and new audit rows',async()=>{
  const f=fake(sql=>sql.includes('get_patient_lab_summary')?[{summary:{orders:2}}]:sql.startsWith('SELECT full_name')?[{full_name:'Sample'}]:sql.startsWith('SELECT count')?[{total:2}]:sql.includes('coalesce(max(audit_id)')?[{mark:'8'}]:sql.includes('a.audit_id>$2')?[{audit_id:'9'}]:[]);
  const r=await runProgram(f.pool,'main-patient',{patientId:1});
  assert.equal(r.summary.patient_name,'Sample');assert.equal(r.audit.rows.length,1);
  const call=f.calls.find(c=>c.sql.startsWith('CALL public.review_patient_orders'));
  assert.deepEqual(call.params,[1]);
  assert.deepEqual(f.calls.find(c=>c.sql.includes('a.audit_id>$2')).params,[1,'8']);
  assert.equal(f.calls.at(-1).sql,'COMMIT');
});
test('failed stored procedure rolls back instead of reporting success',async()=>{
  const f=fake(sql=>{if(sql.startsWith('CALL'))throw new Error('P0002');if(sql.startsWith('SELECT count'))return [{total:0}];if(sql.includes('coalesce(max(audit_id)'))return [{mark:'0'}];return [];});
  await assert.rejects(runProgram(f.pool,'P2',{patientId:1}),/P0002/);
  assert.equal(f.calls.at(-1).sql,'ROLLBACK');assert.equal(f.released(),1);
});
test('control tables are read-only, paginated and joined to descriptive labels',async()=>{
  for(const table of ['surgery-review','order-audit']){
    const f=fake(sql=>sql.startsWith('SELECT count')?[{total:12}]:[]);
    const r=await controlPage(f.pool,table,5,10);
    assert.equal(r.total,12);
    assert.deepEqual(f.calls.find(c=>c.sql.endsWith('LIMIT $1 OFFSET $2')).params,[5,10]);
    assert.match(f.calls[0].sql,/READ ONLY/);
  }
  await assert.rejects(controlPage(fake(()=>[]).pool,'patient',5,0),e=>e.status===404);
  const f=fake(sql=>sql.includes('suggested_from')?[{earliest:'2026-01-01',latest:'2026-12-05',suggested_from:'2026-11-29'}]:[]);
  assert.equal((await surgeryDateBounds(f.pool)).suggested_from,'2026-11-29');
});
