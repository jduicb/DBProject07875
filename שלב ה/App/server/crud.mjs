// Whitelisted SQL identifiers; browser supplies only bound values.
export class InputError extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}
const int = (value, name) => {
  if (!Number.isInteger(value) || value < -2147483648 || value > 2147483647) throw new InputError(name + ' must be a PostgreSQL integer');
  return value;
};
const text = (value, name, max) => {
  if (typeof value !== 'string' || !value.trim() || (max && value.length > max)) throw new InputError(name + ' is required or too long');
  return value.trim();
};
const nullable = validate => (v, k) => v === null ? null : validate(v, k);
const str = max => (v,k) => text(v,k,max);
const oneOf = values => (v,k) => {
  if (!values.includes(v)) throw new InputError(k + ' has an invalid value');
  return v;
};
const date = (v,k) => {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v) || !Number.isFinite(Date.parse(v)) || new Date(v).toISOString().slice(0,10) !== v || v.startsWith('0000')) throw new InputError(k + ' must be a valid date');
  return v;
};
const timestamp = (v,k) => {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,6})?)?$/.test(v)) throw new InputError(k + ' must be a local timestamp');
  date(v.slice(0,10),k);
  return v;
};
const price = (v,k) => {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < 0 || v > 99999999.99 || Math.abs(v * 100 - Math.round(v * 100)) > 0.00001) throw new InputError(k + ' must be a nonnegative price with at most 2 decimals');
  return v;
};
const orderStatus = oneOf(['pending','in_progress','completed','cancelled']);
const testStatus = oneOf(['pending','in_progress','completed','cancelled']);
export const specs = Object.freeze({
  patients: { table:'public.patient', keys:['patient_id'], fields:{patient_id:int,full_name:str(100),birth_date:date,phone:nullable(str(20)),insurance_provider:nullable(str(100))} },
  technicians: { table:'public.lab_technician', keys:['technician_id'], fields:{technician_id:int,employee_id:nullable(int),full_name:str(100),specialty:nullable(str(100)),active:oneOf([0,1])} },
  tests: { table:'public.lab_test', keys:['test_id'], fields:{test_id:int,test_name:str(100),category:str(50),specimen_type:str(50),standard_price:nullable(price),active:oneOf([0,1])} },
  orders: { table:'public.lab_order', keys:['order_id'], fields:{order_id:int,ordered_at:timestamp,priority:oneOf([1,2,3]),order_status:orderStatus,requested_department:nullable(str(100)),patient_id:int,technician_id:int} },
  contains: { table:'public.contains', keys:['order_id','test_id'], fields:{order_id:int,test_id:int,test_status:testStatus,result_summary:str(0)} },
});
function specFor(table) {
  if (!Object.hasOwn(specs,table)) throw new InputError('Unknown table',404);
  return specs[table];
}
function validateObject(value, fields, validate) {
  if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).length !== fields.length || fields.some(k => !Object.hasOwn(value,k))) throw new InputError('Incorrect fields: ' + fields.join(', '));
  return fields.map(k => validate(k,value[k]));
}
export function keyValues(table, key) {
  const spec = specFor(table);
  return validateObject(key,spec.keys,(k,v)=>spec.fields[k](v,k));
}
function where(spec, start = 1) { return spec.keys.map((k,i)=>k+' = $'+(start+i)).join(' AND '); }
function columns(spec) { return Object.keys(spec.fields).map(k => ['birth_date','ordered_at'].includes(k) ? k+'::text AS '+k : k).join(', '); }
export function buildMutation(table, operation, key, values) {
  const spec = specFor(table);
  const fields = Object.keys(spec.fields);
  const changes = fields.filter(k=>!spec.keys.includes(k));
  if (operation === 'create') {
    const params = validateObject(values,fields,(k,v)=>spec.fields[k](v,k));
    return { sql:'INSERT INTO '+spec.table+' ('+fields.join(', ')+') VALUES ('+fields.map((_,i)=>'$'+(i+1)).join(', ')+') RETURNING '+columns(spec), params };
  }
  const keys = keyValues(table,key);
  if (operation === 'update') {
    const params = validateObject(values,changes,(k,v)=>spec.fields[k](v,k));
    return { sql:'UPDATE '+spec.table+' SET '+changes.map((k,i)=>k+' = $'+(i+1)).join(', ')+' WHERE '+where(spec,changes.length+1)+' RETURNING '+columns(spec), params:[...params,...keys] };
  }
  if (operation === 'delete') return {sql:'DELETE FROM '+spec.table+' WHERE '+where(spec)+' RETURNING '+columns(spec),params:keys};
  throw new InputError('Unknown operation');
}
export async function readRecord(pool,table,key) {
  const spec = specFor(table);
  const result = await pool.query('SELECT '+columns(spec)+' FROM '+spec.table+' WHERE '+where(spec),keyValues(table,key));
  if (!result.rows.length) throw new InputError('Record not found',404);
  return result.rows[0];
}
export async function mutateRecord(pool,table,operation,key,values) {
  const command = buildMutation(table,operation,key,values);
  const client = await pool.connect();
  try {
    await client.query('BEGIN READ WRITE');
    if (table === 'patients') await client.query('SELECT pg_advisory_xact_lock(24004)');
    // Identity corrections cannot silently invalidate an existing cross-department link.
    if (table === 'patients' && operation === 'update') {
      const [id] = keyValues(table,key);
      const current = await client.query('SELECT full_name,birth_date::text AS birth_date FROM public.patient WHERE patient_id=$1 FOR UPDATE',[id]);
      if (!current.rows.length) throw new InputError('Record not found',404);
      const old = current.rows[0];
      if (old.full_name !== values.full_name.trim() || old.birth_date !== values.birth_date) {
        const link = await client.query('SELECT 1 FROM public.patient_identity_link WHERE lab_patient_id=$1',[id]);
        if (link.rows.length) throw new InputError('Remove or reverify the identity link before changing name/date of birth',409);
      }
    }
    const result = await client.query(command.sql,command.params);
    if (!result.rows.length) throw new InputError('Record not found',404);
    await client.query('COMMIT');
    return result.rows[0];
  } catch (error) {
    try { await client.query('ROLLBACK'); } catch { /* preserve original error */ }
    throw error;
  } finally { client.release(); }
}

/**
 * Create a lab_order and its initial CONTAINS rows atomically in a single transaction.
 */
export async function createOrderWithTests(pool, orderValues, testIds) {
  if (!Array.isArray(testIds) || testIds.length === 0) {
    throw new InputError('At least one lab test is required');
  }
  const uniqueTestIds = [...new Set(testIds.map(id => int(id, 'test_id')))];
  if (uniqueTestIds.length !== testIds.length) {
    throw new InputError('Duplicate test_id in order');
  }
  const orderCmd = buildMutation('orders', 'create', null, orderValues);
  const client = await pool.connect();
  try {
    await client.query('BEGIN READ WRITE');
    const orderRes = await client.query(orderCmd.sql, orderCmd.params);
    const containsRows = [];
    for (const testId of uniqueTestIds) {
      const cCmd = buildMutation('contains', 'create', null, {
        order_id: orderRes.rows[0].order_id,
        test_id: testId,
        test_status: 'pending',
        result_summary: 'ממתין לביצוע',
      });
      const cRes = await client.query(cCmd.sql, cCmd.params);
      containsRows.push(cRes.rows[0]);
    }
    await client.query('COMMIT');
    return { order: orderRes.rows[0], contains: containsRows };
  } catch (error) {
    try { await client.query('ROLLBACK'); } catch { /* preserve original error */ }
    throw error;
  } finally {
    client.release();
  }
}

// A status-only change must not overwrite patient, technician, priority or date
// with an older browser snapshot. One SQL statement is atomic in PostgreSQL.
export async function updateOrderStatus(pool, id, status) {
  const params = [orderStatus(status, 'order_status'), int(id, 'order_id')];
  const result = await pool.query(
    'UPDATE public.lab_order SET order_status = $1 WHERE order_id = $2 RETURNING ' + columns(specs.orders),
    params,
  );
  if (!result.rows.length) throw new InputError('Record not found', 404);
  return result.rows[0];
}
