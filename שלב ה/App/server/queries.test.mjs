import test from 'node:test';
import assert from 'node:assert/strict';
import { pageArgs, readSnapshot, readPage, tables } from './queries.mjs';

function fakePool(failAt) {
  const calls = [];
  let released = false;
  const pool = { connect: async () => ({
    query: async (sql, params) => {
      calls.push({sql, params});
      if (calls.length === failAt) throw new Error('query failed');
      return {rows: sql.startsWith('SELECT count') ? [{total: 3}] : [{id: 1}]};
    },
    release: () => { released = true; },
  }) };
  return {pool, calls, released: () => released};
}

test('pagination is bounded and rejects malformed input', () => {
  assert.deepEqual(pageArgs({}), {limit:100,offset:0});
  assert.deepEqual(pageArgs({limit:'25',offset:'50'}), {limit:25,offset:50});
  for (const limit of ['0','501','1; DROP TABLE patient','1.5', ['1'], '999999999999999999']) {
    assert.throws(() => pageArgs({limit}));
  }
  assert.throws(() => pageArgs({offset:'-1'}));
});
test('snapshot reads all five tables consistently and releases connection', async () => {
  const f = fakePool();
  const rows = await readSnapshot(f.pool);
  assert.deepEqual(Object.keys(rows), Object.keys(tables));
  assert.match(f.calls[0].sql, /REPEATABLE READ READ ONLY/);
  assert.equal(f.calls.at(-1).sql, 'COMMIT');
  assert.equal(f.released(), true);
});
test('snapshot failure rolls back and releases connection', async () => {
  const f = fakePool(3);
  await assert.rejects(readSnapshot(f.pool), /query failed/);
  assert.equal(f.calls.at(-1).sql, 'ROLLBACK');
  assert.equal(f.released(), true);
});
test('page uses parameterized limits and fixed table allowlist', async () => {
  const f = fakePool();
  const result = await readPage(f.pool,'orders',25,50);
  assert.equal(result.total,3);
  assert.deepEqual(f.calls[2].params,[25,50]);
  assert.match(f.calls[2].sql,/LIMIT \$1 OFFSET \$2$/);
  assert.equal(f.released(),true);
  await assert.rejects(readPage(f.pool,'__proto__',25,0), /Unknown table/);
});
