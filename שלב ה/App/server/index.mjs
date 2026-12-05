import 'dotenv/config';
import express from 'express';
import pg from 'pg';
import { tables, pageArgs, readPage, readSnapshot } from './queries.mjs';

function makePool(prefix, defaults) {
  const port = Number(process.env[prefix + '_PORT'] || defaults.port);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid database port');
  const pool = new pg.Pool({
    host: process.env[prefix + '_HOST'] || '127.0.0.1',
    port,
    database: process.env[prefix + '_NAME'] || defaults.database,
    user: process.env[prefix + '_USER'] || defaults.user,
    password: process.env[prefix + '_PASSWORD'],
    connectionTimeoutMillis: 5000,
    statement_timeout: 30000,
    max: 5,
    options: '-c default_transaction_read_only=on',
  });
  pool.on('error', err => console.error(prefix + ' idle pool error:', err.code || 'unknown'));
  return pool;
}

const lab = makePool('LAB_DB', { port: 5432, database: 'my_database', user: 'admin' });
const operating = makePool('OPERATING_DB', { port: 5433, database: 'operating_rooms', user: 'operating_admin' });
const app = express();
app.disable('x-powered-by');
app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  if (!['GET', 'HEAD'].includes(req.method)) return res.status(405).json({ error: 'Read-only API' });
  next();
});
const route = handler => (req, res, next) => Promise.resolve(handler(req, res)).catch(next);
app.get('/api/health', route(async (_req, res) => {
  const [l, o] = await Promise.allSettled([
    lab.query('SELECT 1 FROM public.patient LIMIT 1'),
    operating.query('SELECT 1 FROM public.surgery LIMIT 1'),
  ]);
  const status = { laboratory: l.status === 'fulfilled', operating: o.status === 'fulfilled' };
  res.status(status.laboratory && status.operating ? 200 : 503).json(status);
}));
app.get('/api/lab/snapshot', route(async (_req, res) => res.json(await readSnapshot(lab))));
app.get('/api/lab/:table', route(async (req, res) => {
  if (!Object.hasOwn(tables, req.params.table)) return res.status(404).json({ error: 'Unknown table' });
  let page;
  try { page = pageArgs(req.query); } catch { return res.status(400).json({ error: 'Invalid pagination' }); }
  res.json(await readPage(lab, req.params.table, page.limit, page.offset));
}));
app.use('/api', (_req, res) => res.status(404).json({ error: 'Unknown API route' }));
app.use((error, _req, res, _next) => {
  console.error('Database request failed:', error.code || 'unknown');
  res.status(503).json({ error: 'Database request failed; verify local connection and restored schema' });
});
const server = app.listen(3001, '127.0.0.1', () => console.log('Read-only API: http://127.0.0.1:3001'));
async function shutdown() {
  server.close(async () => { await Promise.allSettled([lab.end(), operating.end()]); process.exit(0); });
}
process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
