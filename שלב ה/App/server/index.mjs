import 'dotenv/config';
import express from 'express';
import pg from 'pg';
import { tables, pageArgs, readPage, readSnapshot } from './queries.mjs';
import { InputError, readRecord, mutateRecord } from './crud.mjs';
import * as op from './operating.mjs';
import * as reports from './reports.mjs';

function makePool(prefix, defaults, writable = false) {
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
    options: '-c default_transaction_read_only=' + (writable ? 'off' : 'on'),
  });
  pool.on('error', err => console.error(prefix + ' idle pool error:', err.code || 'unknown'));
  return pool;
}

const lab = makePool('LAB_DB', { port: 5432, database: 'my_database', user: 'admin' }, true);
const operating = makePool('OPERATING_DB', { port: 5433, database: 'operating_rooms', user: 'operating_admin' }, true);
const app = express();
app.disable('x-powered-by');
app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  if (!['GET', 'HEAD'].includes(req.method)) {
    // Local application only; reject cross-origin browser writes and non-JSON requests.
    const origin = req.get('Origin');
    if (origin && !['http://127.0.0.1:3000','http://localhost:3000','http://127.0.0.1:4173','http://localhost:4173','http://127.0.0.1:3001'].includes(origin)) return res.status(403).json({error:'Cross-origin write rejected'});
    if (!req.is('application/json')) return res.status(415).json({error:'JSON required'});
  }
  next();
});
app.use(express.json({limit:'32kb'}));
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
app.post('/api/lab/:table/record', route(async (req,res) => {
  res.json(await readRecord(lab,req.params.table,req.body?.key));
}));
app.post('/api/lab/:table/create', route(async (req,res) => {
  res.status(201).json(await mutateRecord(lab,req.params.table,'create',null,req.body?.values));
}));
app.put('/api/lab/:table/record', route(async (req,res) => {
  res.json(await mutateRecord(lab,req.params.table,'update',req.body?.key,req.body?.values));
}));
app.delete('/api/lab/:table/record', route(async (req,res) => {
  res.json(await mutateRecord(lab,req.params.table,'delete',req.body?.key,null));
}));
app.get('/api/operating/references/:ref',route(async(req,res)=>{
  res.json(await op.options(req.params.ref==='lab_patient'?lab:operating,req.params.ref,req.query.q??''));
}));
app.get('/api/operating/references/:ref/:id',route(async(req,res)=>{
  if(!/^-?\d+$/.test(req.params.id))throw new InputError('Invalid reference ID');
  res.json({label:await op.referenceLabel(req.params.ref==='lab_patient'?lab:operating,req.params.ref,Number(req.params.id))});
}));
const operatingPool=table=>table==='identity'?lab:operating;
app.get('/api/operating/:table',route(async(req,res)=>{
  let p;try{p=pageArgs(req.query);}catch{throw new InputError('Invalid pagination');}
  res.json(await op.page(operatingPool(req.params.table),req.params.table,p.limit,p.offset));
}));
app.post('/api/operating/:table/record',route(async(req,res)=>res.json(await op.record(operatingPool(req.params.table),req.params.table,req.body?.key))));
app.post('/api/operating/:table/create',route(async(req,res)=>res.status(201).json(await op.mutate(lab,operating,req.params.table,'create',null,req.body?.values))));
app.put('/api/operating/:table/record',route(async(req,res)=>res.json(await op.mutate(lab,operating,req.params.table,'update',req.body?.key,req.body?.values))));
app.delete('/api/operating/:table/record',route(async(req,res)=>res.json(await op.mutate(lab,operating,req.params.table,'delete',req.body?.key,null))));
app.get('/api/reports/catalog',(_req,res)=>res.json(reports.queryCatalog()));
app.post('/api/reports/select/:id',route(async(req,res)=>res.json(await reports.selectReport(lab,req.params.id,req.body?.variant??0))));
app.post('/api/reports/demo/:id',route(async(req,res)=>res.json(await reports.demoReport(lab,req.params.id))));
app.get('/api/reports/surgery-dates',route(async(_req,res)=>res.json(await reports.surgeryDateBounds(lab))));
app.post('/api/reports/program/:id',route(async(req,res)=>res.json(await reports.runProgram(lab,req.params.id,req.body))));
app.get('/api/reports/control/:table',route(async(req,res)=>{
  let p;try{p=pageArgs(req.query);}catch{throw new InputError('Invalid pagination');}
  res.json(await reports.controlPage(lab,req.params.table,p.limit,p.offset));
}));
app.use('/api', (_req, res) => res.status(404).json({ error: 'Unknown API route' }));
app.use((error, _req, res, _next) => {
  if (error instanceof InputError) return res.status(error.status).json({error:error.message});
  if (error.type === 'entity.parse.failed') return res.status(400).json({error:'Invalid JSON'});
  if (error.type === 'entity.too.large') return res.status(413).json({error:'Request too large'});
  if (error.code === 'P0002') return res.status(404).json({error:'Record not found'});
  if (error.code === '22023') return res.status(400).json({error:'Invalid program parameters'});
  if (error.code === '23505') return res.status(409).json({error:'Duplicate primary key or unique value'});
  if (error.code === '23503') return res.status(409).json({error:'Foreign key conflict: verify references or remove dependent records first'});
  if (['23514','23502','22001','22003','22007','22008','22P02'].includes(error.code)) return res.status(400).json({error:'Value violates a database constraint'});
  console.error('Database request failed:', error.code || 'unknown');
  res.status(503).json({ error: 'Database request failed; verify local connection and restored schema' });
});
const server = app.listen(3001, '127.0.0.1', () => console.log('Laboratory API: http://127.0.0.1:3001'));
async function shutdown() {
  server.close(async () => { await Promise.allSettled([lab.end(), operating.end()]); process.exit(0); });
}
process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
