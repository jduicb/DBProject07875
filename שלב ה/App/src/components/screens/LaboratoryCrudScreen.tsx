import React, { useEffect, useMemo, useState } from 'react';
import { Database, Plus, Search, Save, Trash2, RefreshCw } from 'lucide-react';
import { useLabData } from '../../context/LabDataContext';

type Row = Record<string, string | number | null>;
export type LabCrudTable = 'patients' | 'technicians' | 'tests' | 'orders' | 'contains';
export type LabCrudTarget = { table: LabCrudTable; key?: Record<string, number> };
type Field = { name: string; label: string; kind: 'int' | 'text' | 'date' | 'timestamp' | 'price' | 'choice'; nullable?: boolean; max?: number; choices?: [string, string][]; reference?: LabCrudTable };
const f = (name: string, label: string, kind: Field['kind'], extra: Partial<Field> = {}): Field => ({ name, label, kind, ...extra });
const active: [string, string][] = [['1', 'פעיל'], ['0', 'לא פעיל']];
const statuses: [string, string][] = [['pending', 'ממתינה'], ['in_progress', 'בתהליך'], ['completed', 'הושלמה'], ['cancelled', 'בוטלה']];
const priorities: [string, string][] = [['1', 'גבוהה'], ['2', 'בינונית'], ['3', 'רגילה']];
const definitions: Record<LabCrudTable, { label: string; keys: string[]; fields: Field[] }> = {
  patients: { label: 'מטופלים', keys: ['patient_id'], fields: [f('patient_id', 'מפתח מטופל', 'int'), f('full_name', 'שם מלא', 'text', { max: 100 }), f('birth_date', 'תאריך לידה', 'date'), f('phone', 'טלפון', 'text', { nullable: true, max: 20 }), f('insurance_provider', 'קופת חולים', 'text', { nullable: true, max: 100 })] },
  technicians: { label: 'טכנאים', keys: ['technician_id'], fields: [f('technician_id', 'מפתח טכנאי', 'int'), f('employee_id', 'מספר עובד', 'int', { nullable: true }), f('full_name', 'שם מלא', 'text', { max: 100 }), f('specialty', 'התמחות', 'text', { nullable: true, max: 100 }), f('active', 'פעילות', 'choice', { choices: active })] },
  tests: { label: 'קטלוג בדיקות', keys: ['test_id'], fields: [f('test_id', 'מפתח בדיקה', 'int'), f('test_name', 'שם בדיקה', 'text', { max: 100 }), f('category', 'קטגוריה', 'text', { max: 50 }), f('specimen_type', 'סוג דגימה', 'text', { max: 50 }), f('standard_price', 'מחיר', 'price', { nullable: true }), f('active', 'פעילות', 'choice', { choices: active })] },
  orders: { label: 'הזמנות מעבדה', keys: ['order_id'], fields: [f('order_id', 'מפתח הזמנה', 'int'), f('ordered_at', 'תאריך ושעה', 'timestamp'), f('priority', 'קדימות', 'choice', { choices: priorities }), f('order_status', 'סטטוס', 'choice', { choices: statuses }), f('requested_department', 'מחלקה', 'text', { nullable: true, max: 100 }), f('patient_id', 'מטופל', 'int', { reference: 'patients' }), f('technician_id', 'טכנאי', 'int', { reference: 'technicians' })] },
  contains: { label: 'בדיקות בהזמנות', keys: ['order_id', 'test_id'], fields: [f('order_id', 'הזמנה', 'int', { reference: 'orders' }), f('test_id', 'בדיקה', 'int', { reference: 'tests' }), f('test_status', 'סטטוס בדיקה', 'choice', { choices: statuses }), f('result_summary', 'סיכום תוצאה', 'text')] },
};
const tableNames = Object.keys(definitions) as LabCrudTable[];
const inputClass = 'w-full border border-slate-300 rounded-lg p-2 bg-white disabled:bg-slate-100';
const buttonClass = 'inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-sky-700 text-white disabled:opacity-40';
const neutral = 'inline-flex items-center gap-2 border rounded-lg px-3 py-2 bg-white disabled:opacity-40';
const PAGE = 50;

async function request<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const response = await fetch(path, { method, cache: 'no-store', ...(body === undefined ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }) });
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.error || 'HTTP ' + response.status);
  return payload as T;
}
function toDraft(row: Row, fields: Field[]): Record<string, string> {
  return Object.fromEntries(fields.map(field => [field.name, row[field.name] == null ? '' : (field.kind === 'timestamp' ? String(row[field.name]).replace(' ', 'T') : String(row[field.name]))]));
}
function fieldValue(field: Field, value: string | undefined): string | number | null {
  if (!value?.trim()) {
    if (field.nullable) return null;
    throw new Error('יש למלא: ' + field.label);
  }
  if (field.kind === 'int' || field.kind === 'price' || (field.kind === 'choice' && ['active', 'priority'].includes(field.name))) {
    const n = Number(value);
    if (!Number.isFinite(n) || (field.kind !== 'price' && !Number.isInteger(n))) throw new Error('ערך מספרי לא תקין: ' + field.label);
    return n;
  }
  return value;
}

function BoundedReferenceSelect({
  label,
  options,
  value,
  onChange,
  disabled,
  nullable,
}: {
  label: string;
  options: [string, string][];
  value: string;
  onChange: (v: string) => void;
  disabled?: boolean;
  nullable?: boolean;
}) {
  const [filter, setFilter] = useState('');
  const filtered = useMemo(() => {
    const q = filter.trim().toLowerCase();
    const list = q ? options.filter(([id, name]) => id.includes(q) || name.toLowerCase().includes(q)) : options;
    const top = list.slice(0, 100);
    if (value && !top.some(([id]) => id === value)) {
      const current = options.find(([id]) => id === value);
      if (current) return [current, ...top];
    }
    return top;
  }, [options, filter, value]);

  return (
    <div className="space-y-1">
      {options.length > 50 && !disabled && (
        <input
          className={inputClass}
          aria-label={'חיפוש ' + label}
          placeholder={`סינון ${label} לפי שם או מפתח (מוצגות עד 100 מתוך ${options.length.toLocaleString()})`}
          value={filter}
          onChange={e => setFilter(e.target.value)}
        />
      )}
      <select className={inputClass} disabled={disabled} value={value} onChange={e => onChange(e.target.value)} required={!nullable}>
        <option value="">בחרו</option>
        {filtered.map(([id, name]) => <option key={id} value={id}>{name} — #{id}</option>)}
      </select>
    </div>
  );
}

function CrudTable({ table, initialKey, onClearInitialKey }: { table: LabCrudTable; initialKey?: Record<string, number>; onClearInitialKey?: () => void }) {
  const def = definitions[table];
  const { patients, technicians, tests, orders, refreshSnapshot } = useLabData();
  const [page, setPage] = useState(0);
  const [revision, setRevision] = useState(0);
  const [rows, setRows] = useState<Row[]>([]);
  const [total, setTotal] = useState(0);
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [lookup, setLookup] = useState<Record<string, string>>({});
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [selectedKey, setSelectedKey] = useState<Row | null>(null);
  const [mode, setMode] = useState<'create' | 'edit' | null>(null);

  useEffect(() => {
    let current = true;
    setListLoading(true); setListError('');
    request<{ rows: Row[]; total: number }>('/api/lab/' + table + '?limit=' + PAGE + '&offset=' + (page * PAGE))
      .then(data => { if (current) { setRows(data.rows); setTotal(data.total); const last = Math.max(0, Math.ceil(data.total / PAGE) - 1); if (page > last) setPage(last); } })
      .catch(e => { if (current) { setRows([]); setListError(String(e.message)); } })
      .finally(() => { if (current) setListLoading(false); });
    return () => { current = false; };
  }, [table, page, revision]);

  const keyFields = def.fields.filter(field => def.keys.includes(field.name));
  function keyFrom(values: Record<string, string>): Row { return Object.fromEntries(keyFields.map(field => [field.name, fieldValue(field, values[field.name])])); }

  const patientNames = useMemo(() => new Map(patients.map(p => [p.patient_id, p.full_name])), [patients]);
  const referenceOptions = useMemo(() => ({
    patients: patients.map(p => [p.patient_id, p.full_name] as [string, string]),
    technicians: technicians.map(t => [String(t.technician_id), t.full_name] as [string, string]),
    tests: tests.map(t => [t.test_id, t.test_name] as [string, string]),
    orders: orders.map(o => [o.order_id, `${patientNames.get(o.patient_id) || 'מטופל'} · ${o.ordered_at.slice(0, 10)}`] as [string, string]),
    contains: [] as [string, string][],
  }), [patients, technicians, tests, orders, patientNames]);

  function display(field: Field, row: Row) {
    const val = row[field.name];
    if (val == null) return '—';
    if (field.reference === 'patients') return row.patient_name ?? patients.find(p => p.patient_id === String(val))?.full_name ?? 'לא זמין';
    if (field.reference === 'technicians') return row.technician_name ?? technicians.find(t => String(t.technician_id) === String(val))?.full_name ?? 'לא זמין';
    if (field.reference === 'tests') return row.test_name ?? tests.find(t => t.test_id === String(val))?.test_name ?? 'לא זמין';
    if (field.reference === 'orders') return (row.patient_name ?? 'הזמנה') + ' · ' + String(row.ordered_at ?? '').slice(0, 10) + ' · #' + val;
    return field.choices?.find(([v]) => v === String(val))?.[1] ?? String(val);
  }
  function editor(field: Field, value: string, onChange: (v: string) => void, disabled = false, scope = 'form') {
    if (field.reference && scope === 'form' && !disabled) {
      return (
        <BoundedReferenceSelect
          label={field.label}
          options={referenceOptions[field.reference]}
          value={value}
          onChange={onChange}
          disabled={disabled}
          nullable={field.nullable}
        />
      );
    }
    if (field.kind === 'choice') return <select className={inputClass} disabled={disabled} value={value} onChange={e => onChange(e.target.value)} required><option value="">בחרו</option>{field.choices?.map(([v, label]) => <option key={v} value={v}>{label}</option>)}</select>;
    if (field.name === 'result_summary') return <textarea className={inputClass} disabled={disabled} value={value} onChange={e => onChange(e.target.value)} rows={3} required />;
    return <input className={inputClass} disabled={disabled} value={value} onChange={e => onChange(e.target.value)} required={!field.nullable} type={field.kind === 'date' ? 'date' : field.kind === 'int' || field.kind === 'price' ? 'number' : 'text'} step={field.kind === 'price' ? '0.01' : field.kind === 'int' ? '1' : undefined} maxLength={field.max} placeholder={field.kind === 'timestamp' ? 'YYYY-MM-DDTHH:mm:ss' : undefined} />;
  }
  async function loadRecord(key: Row) {
    setBusy(true); setError(''); setMessage(''); setMode(null); setSelectedKey(null);
    try {
      const row = await request<Row>('/api/lab/' + table + '/record', 'POST', { key });
      setDraft(toDraft(row, def.fields)); setSelectedKey(key); setMode('edit');
      setLookup(Object.fromEntries(Object.entries(key).map(([k, v]) => [k, String(v)])));
      setMessage('הרשומה נטענה מהמסד');
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }

  useEffect(() => {
    if (initialKey && def.keys.every(k => Object.hasOwn(initialKey, k))) {
      void loadRecord(initialKey);
      onClearInitialKey?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialKey, table]);

  function startCreate() { setMode('create'); setSelectedKey(null); setDraft({}); setError(''); setMessage(''); }
  async function afterMutation(text: string) {
    setMode(null); setSelectedKey(null); setDraft({}); setMessage(text); setRevision(v => v + 1);
    try { await refreshSnapshot(); }
    catch { setError('הפעולה נשמרה במסד, אך רענון המסכים נכשל. יש לרענן את הנתונים.'); }
  }
  async function save(event: React.FormEvent) {
    event.preventDefault(); if (busy || !mode) return;
    setBusy(true); setError(''); setMessage('');
    try {
      const fields = mode === 'create' ? def.fields : def.fields.filter(field => !def.keys.includes(field.name));
      const values = Object.fromEntries(fields.map(field => [field.name, fieldValue(field, draft[field.name])]));
      if (mode === 'create') await request('/api/lab/' + table + '/create', 'POST', { values });
      else { if (!selectedKey) throw new Error('יש לטעון רשומה לפי מפתח'); await request('/api/lab/' + table + '/record', 'PUT', { key: selectedKey, values }); }
      await afterMutation('השינוי נשמר בהצלחה במסד הנתונים');
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }
  async function remove() {
    if (!selectedKey || busy) return;
    if (!window.confirm('למחוק את הרשומה שנבחרה? מחיקת מטופל עשויה להסיר גם את קישור הזהות שלו לפי אילוצי המסד.')) return;
    setBusy(true); setError(''); setMessage('');
    try { await request('/api/lab/' + table + '/record', 'DELETE', { key: selectedKey }); await afterMutation('הרשומה נמחקה מהמסד'); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }
  return <div className="space-y-5">
    <div className="flex flex-wrap gap-2 items-center justify-between">
      <h3 className="text-xl font-bold">{def.label} — {table}</h3>
      <div className="flex gap-2"><button disabled={busy} className={neutral} onClick={() => setRevision(v => v + 1)}><RefreshCw size={16} /> רענון</button><button disabled={busy} className={buttonClass} onClick={startCreate}><Plus size={16} /> רשומה חדשה</button></div>
    </div>
    <form className="bg-white border rounded-xl p-4 flex flex-wrap items-end gap-3" onSubmit={e => { e.preventDefault(); try { void loadRecord(keyFrom(lookup)); } catch (err) { setError((err as Error).message); } }}>
      {keyFields.map(field => <label key={field.name} className="min-w-40 flex-1 text-sm font-medium">{field.label}{editor(field, lookup[field.name] || '', v => setLookup(prev => ({ ...prev, [field.name]: v })), busy, 'lookup')}</label>)}
      <button disabled={busy} className={buttonClass}><Search size={16} /> טען לפי מפתח</button>
    </form>
    {message && <p role="status" className="bg-emerald-50 text-emerald-800 rounded-lg p-3">{message}</p>}
    {error && <p role="alert" className="bg-red-50 text-red-800 rounded-lg p-3">{error}</p>}
    {mode && <form onSubmit={save} className="bg-white border rounded-xl p-4 space-y-4">
      <h4 className="font-bold">{mode === 'create' ? 'יצירת רשומה' : 'עריכת רשומה שנטענה מהמסד'}</h4>
      <div className="grid md:grid-cols-2 gap-3">
        {def.fields.map(field => <label className="text-sm font-medium" key={field.name}>{field.label}{editor(field, draft[field.name] || '', v => setDraft(prev => ({ ...prev, [field.name]: v })), busy || (mode === 'edit' && def.keys.includes(field.name)))}</label>)}
      </div>
      <div className="flex flex-wrap gap-2">
        <button disabled={busy} className={buttonClass}><Save size={16} /> שמירה במסד</button>
        {mode === 'edit' && <button type="button" disabled={busy} className="inline-flex gap-2 items-center bg-red-700 text-white px-3 py-2 rounded-lg disabled:opacity-40" onClick={remove}><Trash2 size={16} /> מחיקה</button>}
        <button type="button" disabled={busy} className={neutral} onClick={() => { setMode(null); setSelectedKey(null); }}>ביטול</button>
      </div>
    </form>}
    <div className="bg-white border rounded-xl overflow-hidden">
      {listLoading ? <p className="p-4" role="status">טוען רשומות...</p> : listError ? <p role="alert" className="p-4 text-red-700">{listError}</p> : <>
        <div className="overflow-x-auto"><table className="w-full text-sm text-right"><thead className="bg-slate-100"><tr>{def.fields.map(field => <th key={field.name} className="p-3 whitespace-nowrap">{field.label}</th>)}<th className="p-3">פעולות</th></tr></thead><tbody>
          {rows.map(row => <tr key={def.keys.map(k => row[k]).join(':')} className="border-t">{def.fields.map(field => <td key={field.name} className="p-3 max-w-64 break-words">{display(field, row)}</td>)}<td className="p-3"><button disabled={busy} className={neutral} onClick={() => void loadRecord(Object.fromEntries(def.keys.map(k => [k, row[k]])))}>טען לעריכה</button></td></tr>)}
          {!rows.length && <tr><td colSpan={def.fields.length + 1} className="p-6 text-center">אין רשומות</td></tr>}
        </tbody></table></div>
        <div className="flex justify-between items-center p-3 border-t gap-2"><span>{total ? page * PAGE + 1 : 0}–{Math.min((page + 1) * PAGE, total)} מתוך {total}</span><div className="flex gap-2"><button disabled={page === 0 || busy} className={neutral} onClick={() => setPage(p => p - 1)}>הקודם</button><button disabled={(page + 1) * PAGE >= total || busy} className={neutral} onClick={() => setPage(p => p + 1)}>הבא</button></div></div>
      </>}
    </div>
  </div>;
}

export function LaboratoryCrudScreen({ initialTarget, onClearInitialTarget }: { initialTarget?: LabCrudTarget | null; onClearInitialTarget?: () => void }) {
  const [table, setTable] = useState<LabCrudTable>(initialTarget?.table ?? 'patients');
  const [pendingKey, setPendingKey] = useState<Record<string, number> | undefined>(initialTarget?.key);

  useEffect(() => {
    if (initialTarget) {
      setTable(initialTarget.table);
      setPendingKey(initialTarget.key);
      onClearInitialTarget?.();
    }
  }, [initialTarget, onClearInitialTarget]);

  return <section className="space-y-5">
    <h2 className="text-2xl font-bold flex items-center gap-2"><Database className="text-sky-600" /> ניהול נתוני מעבדה</h2>
    <p className="text-sm text-slate-600">כל הפעולות מתבצעות מול PostgreSQL. טען רשומה לפי מפתח לפני שינוי. מחיקות חסומות כאשר קיימים קשרים תלויים, בהתאם לאילוצי המסד.</p>
    <div className="flex flex-wrap gap-2">{tableNames.map(name => <button key={name} onClick={() => { setTable(name); setPendingKey(undefined); }} className={name === table ? buttonClass : neutral}>{definitions[name].label}</button>)}</div>
    <CrudTable key={table} table={table} initialKey={pendingKey} onClearInitialKey={() => setPendingKey(undefined)} />
  </section>;
}
