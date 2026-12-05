// Fixed SQL only. No identifiers or SQL are accepted from the browser.
export const tables = Object.freeze({
  patients: { from: 'public.patient', sql: 'SELECT patient_id, full_name, birth_date::text AS birth_date, phone, insurance_provider FROM public.patient ORDER BY patient_id' },
  technicians: { from: 'public.lab_technician', sql: 'SELECT technician_id, employee_id, full_name, specialty, active FROM public.lab_technician ORDER BY technician_id' },
  tests: { from: 'public.lab_test', sql: 'SELECT test_id, test_name, category, specimen_type, standard_price, active FROM public.lab_test ORDER BY test_id' },
  orders: { from: 'public.lab_order', sql: "SELECT o.order_id, o.ordered_at::text AS ordered_at, o.priority, o.order_status, o.requested_department, o.patient_id, o.technician_id, p.full_name AS patient_name, t.full_name AS technician_name FROM public.lab_order o JOIN public.patient p USING (patient_id) JOIN public.lab_technician t USING (technician_id) ORDER BY o.order_id" },
  contains: { from: 'public.contains', sql: 'SELECT c.order_id, c.test_id, c.test_status, c.result_summary, t.test_name, p.full_name AS patient_name, o.ordered_at::text AS ordered_at FROM public.contains c JOIN public.lab_test t USING (test_id) JOIN public.lab_order o USING (order_id) JOIN public.patient p ON p.patient_id=o.patient_id ORDER BY c.order_id, c.test_id' },
});

export async function readSnapshot(pool) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
    const result = {};
    for (const [key, spec] of Object.entries(tables)) {
      result[key] = (await client.query(spec.sql)).rows;
    }
    await client.query('COMMIT');
    return result;
  } catch (error) {
    try { await client.query('ROLLBACK'); } catch { /* preserve original error */ }
    throw error;
  } finally {
    client.release();
  }
}

export function pageArgs(query) {
  const parse = (value, fallback, min, max) => {
    if (value === undefined) return fallback;
    if (typeof value !== 'string' || !/^\d+$/.test(value)) throw new Error('Invalid pagination');
    const n = Number(value);
    if (!Number.isSafeInteger(n) || n < min || n > max) throw new Error('Invalid pagination');
    return n;
  };
  return { limit: parse(query.limit, 100, 1, 500), offset: parse(query.offset, 0, 0, 10000000) };
}

export async function readPage(pool, key, limit, offset) {
  if (!Object.hasOwn(tables, key)) throw new Error('Unknown table');
  const client = await pool.connect();
  try {
    await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
    const spec = tables[key];
    const count = await client.query('SELECT count(*)::int AS total FROM ' + spec.from);
    const data = await client.query(spec.sql + ' LIMIT $1 OFFSET $2', [limit, offset]);
    await client.query('COMMIT');
    return { rows: data.rows, total: count.rows[0].total, limit, offset };
  } catch (error) {
    try { await client.query('ROLLBACK'); } catch { /* preserve original error */ }
    throw error;
  } finally { client.release(); }
}
