import test from 'node:test';
import assert from 'node:assert/strict';
import {buildMutation,keyValues,mutateRecord,readRecord,createOrderWithTests,updateOrderStatus,specs} from './crud.mjs';
import {mapDatabaseError} from './errors.mjs';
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
test('createOrderWithTests commits order and contains rows or rolls back on failure',async()=>{
  const calls=[];let released=false;
  const okClient={query:async(sql)=>{calls.push(sql);if(sql.startsWith('INSERT INTO public.lab_order'))return {rows:[{order_id:999}]};if(sql.startsWith('INSERT INTO public.contains'))return {rows:[{order_id:999,test_id:1}]};return {rows:[]};},release:()=>{released=true;}};
  const res=await createOrderWithTests({connect:async()=>okClient},{order_id:999,ordered_at:'2026-12-01T10:00:00',priority:2,order_status:'pending',requested_department:null,patient_id:1,technician_id:1},[1,2]);
  assert.equal(res.order.order_id,999);assert.equal(res.contains.length,2);assert.equal(calls.at(-1),'COMMIT');assert.ok(released);

  const failCalls=[];let failReleased=false;
  const failClient={query:async(sql)=>{failCalls.push(sql);if(sql.startsWith('INSERT INTO public.contains'))throw new Error('FK');if(sql.startsWith('INSERT INTO public.lab_order'))return {rows:[{order_id:999}]};return {rows:[]};},release:()=>{failReleased=true;}};
  await assert.rejects(createOrderWithTests({connect:async()=>failClient},{order_id:999,ordered_at:'2026-12-01T10:00:00',priority:2,order_status:'pending',requested_department:null,patient_id:1,technician_id:1},[99999]),/FK/);
  assert.equal(failCalls.at(-1),'ROLLBACK');assert.ok(failReleased);
});
test('mapDatabaseError maps P0001 trigger errors and known constraints to 4xx instead of 503',()=>{
  const p1=mapDatabaseError({code:'P0001',message:'staff_type cannot be changed'});
  assert.deepEqual(p1,{status:400,error:'staff_type cannot be changed'});
  const p2=mapDatabaseError({code:'P0001',message:'internal sql details leaked'});
  assert.equal(p2.status,400);assert.equal(p2.error,'Database business rule rejected this operation');
  const chk=mapDatabaseError({code:'23514',constraint:'chk_lab_test_nonnegative_price_b'});
  assert.equal(chk.status,400);assert.match(chk.error,/negative/i);
});

test('status-only order update changes no unrelated columns and binds the key',async()=>{
  const calls=[];
  const pool={query:async(sql,params)=>{calls.push({sql,params});return {rows:[{order_id:12,order_status:'completed',priority:1}]};}};
  const result=await updateOrderStatus(pool,12,'completed');
  assert.equal(result.priority,1);
  assert.equal(calls.length,1);
  assert.match(calls[0].sql,/^UPDATE public\.lab_order SET order_status = \$1 WHERE order_id = \$2 RETURNING /);
  assert.deepEqual(calls[0].params,['completed',12]);
});
test('status-only order update rejects invalid values and reports missing rows',async()=>{
  let calls=0;
  const pool={query:async()=>{calls++;return {rows:[]};}};
  await assert.rejects(updateOrderStatus(pool,'1 OR 1=1','pending'),e=>e.status===400);
  await assert.rejects(updateOrderStatus(pool,1,'unknown'),e=>e.status===400);
  assert.equal(calls,0);
  await assert.rejects(updateOrderStatus(pool,1,'pending'),e=>e.status===404);
  assert.equal(calls,1);
});
