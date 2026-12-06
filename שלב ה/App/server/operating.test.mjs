import test from 'node:test';
import assert from 'node:assert/strict';
import { command, definitions, pageSql, record, options, page, mutate } from './operating.mjs';

const sample = f => f.kind==='int'?1:f.kind==='bool'?true:f.kind==='decimal'?12.34:f.kind==='date'?'2026-12-05':f.kind==='time'?'12:30:00':f.kind==='choice'?f.choices[0][0]:'sample'.slice(0, f.max ?? 6);
test('all nine operating tables plus identity support CRUD and immutable keys',()=>{
  assert.deepEqual(Object.keys(definitions).sort(),['patient','operating_room','equipment','equipment_service','medical_staff','surgeon','nurse','surgery','surgery_team','identity'].sort());
  for(const [table,d] of Object.entries(definitions)){
    const values=Object.fromEntries(d.fields.map(f=>[f.name,sample(f)]));
    const keys=Object.fromEntries(d.keys.map(k=>[k,values[k]]));
    const changes=Object.fromEntries(Object.entries(values).filter(([k])=>!d.keys.includes(k)));
    for(const [op,k,v] of [['create',null,values],['update',keys,changes],['delete',keys,null]]){
      const q=command(table,op,k,v);
      assert.ok(q.sql.includes('public.'));
      assert.equal(q.params.length,op==='create'?d.fields.length:op==='update'?d.fields.length:d.keys.length);
      assert.ok(!q.sql.includes('sample'));
    }
    assert.throws(()=>command(table,'update',keys,values));
  }
});
test('composite keys, nullable fields, booleans, times and invalid input',()=>{
  const k={equipment_id:1,service_seq:2},v={service_date:'2026-12-05',service_type:'repair',cost:12.34,technician_name:"O'Brien",description:null};
  const q=command('equipment_service','update',k,v);
  assert.match(q.sql,/WHERE equipment_id = \$6 AND service_seq = \$7/);
  assert.deepEqual(q.params,['2026-12-05','repair',12.34,"O'Brien",null,1,2]);
  assert.throws(()=>command('equipment_service','update',{equipment_id:1},v));
  assert.throws(()=>command('equipment_service','update',k,{...v,cost:1.234}));
  assert.throws(()=>command('equipment_service','update',k,{...v,service_date:'2026-02-30'}));
  assert.throws(()=>command('nurse','create',null,{staff_id:1,certification_level:'x',is_scrub_capable:'true'}));
  assert.throws(()=>command('surgery','delete',{surgery_id:'1 OR 1=1'}));
  assert.throws(()=>command('__proto__','delete',{}));
});
test('joined display labels and direct vs foreign schema routing',()=>{
  assert.match(pageSql('surgery'),/patient_id_label/);
  assert.match(pageSql('surgery'),/lead_surgeon_id_label/);
  assert.match(pageSql('surgery'),/public\.medical_staff/);
  assert.match(pageSql('identity'),/operating_fdw\.patient/);
  assert.match(pageSql('identity'),/verified_at/);
  assert.match(pageSql('surgery_team'),/ORDER BY b\.surgery_id, b\.staff_id LIMIT \$1 OFFSET \$2/);
});
test('reference search binds query and is bounded',async()=>{
  let seen;
  const pool={query:async(sql,params)=>{seen={sql,params};return {rows:[]};}};
  await options(pool,'patient',"' OR 1=1");
  assert.deepEqual(seen.params,["' OR 1=1"]);
  assert.match(seen.sql,/LIMIT 50$/);
  await assert.rejects(options(pool,'__proto__',''));
});
function fake(handler){
  const calls=[];let released=0;
  const query=async(sql,params)=>{calls.push({sql,params});return {rows:await handler(sql,params)};};
  return {calls,released:()=>released,pool:{query,connect:async()=>({query,release:()=>released++})}};
}
test('page and record use bound keys; no missing record success',async()=>{
  const f=fake(sql=>sql.startsWith('SELECT count')?[{total:1}]:sql.includes('LIMIT $1')?[{room_id:1}]:[]);
  assert.equal((await page(f.pool,'operating_room',50,0)).total,1);
  assert.deepEqual(f.calls[2].params,[50,0]);assert.equal(f.released(),1);
  await assert.rejects(record(f.pool,'operating_room',{room_id:9}),e=>e.status===404);
});
test('linked remote patient deletion rolls back both transactions',async()=>{
  const lab=fake(sql=>sql.includes('FROM public.patient_identity_link')?[{linked:1}]:[]);
  const op=fake(sql=>sql.includes('FOR UPDATE')?[{first_name:'A',last_name:'B',date_of_birth:'2000-01-01'}]:[]);
  await assert.rejects(mutate(lab.pool,op.pool,'patient','delete',{patient_id:1},null),e=>e.status===409);
  assert.ok(lab.calls.some(c=>c.sql.includes('pg_advisory_xact_lock')));
  assert.ok(!op.calls.some(c=>c.sql.startsWith('DELETE')));
  assert.equal(lab.calls.at(-1).sql,'ROLLBACK');assert.equal(op.calls.at(-1).sql,'ROLLBACK');
  assert.equal(lab.released(),1);assert.equal(op.released(),1);
});
test('identity writes go only to lab, refresh timestamp, and rollback on failure',async()=>{
  const lab=fake(sql=>sql.startsWith('UPDATE')?[{lab_patient_id:1}]:[]);
  const op=fake(()=>{throw new Error('wrong pool');});
  await mutate(lab.pool,op.pool,'identity','update',{lab_patient_id:1},{operating_patient_id:2,verification_method:'manual_verified',verification_note:'checked'});
  assert.ok(lab.calls.some(c=>c.sql.includes('verified_at=now()')));
  assert.equal(lab.calls.at(-1).sql,'COMMIT');assert.equal(op.calls.length,0);
  const failing=fake(sql=>{if(sql.startsWith('INSERT'))throw new Error('trigger rejected');return [];});
  await assert.rejects(mutate(failing.pool,op.pool,'identity','create',null,{lab_patient_id:1,operating_patient_id:2,verification_method:'exact_name_dob',verification_note:null}),/trigger rejected/);
  assert.equal(failing.calls.at(-1).sql,'ROLLBACK');assert.equal(failing.released(),1);
});
