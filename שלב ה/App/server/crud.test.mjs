import test from 'node:test';
import assert from 'node:assert/strict';
import {buildMutation,keyValues,mutateRecord,readRecord,specs} from './crud.mjs';
const patient = {patient_id:21001,full_name:"O'Brien",birth_date:'2000-02-29',phone:null,insurance_provider:null};
test('create binds values, not SQL',()=> {
  const q=buildMutation('patients','create',null,patient);
  assert.match(q.sql,/INSERT INTO public.patient/);
  assert.ok(!q.sql.includes(patient.full_name));
  assert.equal(q.params[1],patient.full_name);
});
test('unknown tables, columns, invalid values and composite keys are rejected',()=>{
  assert.throws(()=>buildMutation('__proto__','create',null,patient));
  assert.throws(()=>buildMutation('patients','create',null,{...patient,other:1}));
  assert.throws(()=>buildMutation('patients','create',null,{...patient,birth_date:'2023-02-29'}));
  assert.throws(()=>keyValues('contains',{order_id:1}));
  assert.throws(()=>keyValues('orders',{order_id:'1 OR 1=1'}));
  assert.throws(()=>buildMutation('orders','update',{order_id:1},{ordered_at:'2026-01-01T00:00',priority:4,order_status:'pending',requested_department:null,patient_id:1,technician_id:1}));
});
test('update uses immutable composite key and parameter offsets',()=>{
  const q=buildMutation('contains','update',{order_id:1,test_id:2},{test_status:'in_progress',result_summary:'pending'});
  assert.match(q.sql,/WHERE order_id = \$3 AND test_id = \$4/);
  assert.deepEqual(q.params,['in_progress','pending',1,2]);
  assert.throws(()=>buildMutation('contains','update',{order_id:1,test_id:2},{order_id:3,test_status:'pending',result_summary:'x'}));
});
test('every table has create, read key, update and delete metadata',()=>{
  for(const [name,spec] of Object.entries(specs)){
    const key=Object.fromEntries(spec.keys.map(k=>[k,1]));
    assert.equal(keyValues(name,key).length,spec.keys.length);
    const q=buildMutation(name,'delete',key,null);
    assert.equal(q.params.length,spec.keys.length);
    assert.ok(q.sql.startsWith('DELETE FROM public.'));
  }
});
function fakePool(rows,fail=false){
  const calls=[];let released=false;
  const client={query:async(sql,params)=>{calls.push({sql,params});if(fail&&sql.startsWith('DELETE'))throw new Error('FK');return {rows:sql.startsWith('DELETE')?rows:[]};},release:()=>{released=true;}};
  return {pool:{connect:async()=>client},calls,released:()=>released};
}
test('mutation commits on success; missing row or failed SQL roll back',async()=>{
  const f=fakePool([{test_id:1}]);await mutateRecord(f.pool,'tests','delete',{test_id:1},null);
  assert.equal(f.calls.at(-1).sql,'COMMIT');assert.ok(f.released());
  for(const missing of [fakePool([]),fakePool([],true)]){
    await assert.rejects(mutateRecord(missing.pool,'tests','delete',{test_id:1},null));
    assert.equal(missing.calls.at(-1).sql,'ROLLBACK');assert.ok(missing.released());
  }
});
test('read record returns 404 when missing',async()=>{
  await assert.rejects(readRecord({query:async()=>({rows:[]})},'patients',{patient_id:1}),e=>e.status===404);
});
