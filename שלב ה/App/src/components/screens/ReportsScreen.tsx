import React, {useEffect,useMemo,useState} from 'react';
import { BarChart3, ShieldCheck, Play, RefreshCw } from 'lucide-react';
import { useLabData } from '../../context/LabDataContext';

type Row=Record<string,unknown>;
type Rows={rows:Row[];truncated?:boolean;total?:number;rowCount?:number;command?:string};
type Query={id:string;label:string;variants?:number};
type Catalog={selects:Query[];dml:Query[]};
type Result={id?:string;program?:string;label?:string;rows?:Row[];truncated?:boolean;before?:Rows;change?:Rows;after?:Rows;audit?:Rows;result?:Rows;summary?:Row;rolledBack?:boolean;committed?:boolean};
const primary='inline-flex items-center justify-center gap-2 rounded-lg bg-sky-700 text-white px-4 py-2 disabled:opacity-40';
const neutral='inline-flex items-center gap-2 rounded-lg border bg-white px-3 py-2 disabled:opacity-40';
const input='w-full rounded-lg border border-slate-300 bg-white px-3 py-2 disabled:bg-slate-100';
const labels:Record<string,string>={patient_id:'מפתח מטופל',lab_patient_id:'מפתח מטופל מעבדה',surgery_id:'מפתח ניתוח',order_id:'מפתח הזמנה',test_id:'מפתח בדיקה',technician_id:'מפתח טכנאי',full_name:'שם מלא',patient_name:'שם מטופל',laboratory_patient_name:'מטופל מעבדה',operating_patient_name:'מטופל חדר ניתוח',procedure_name:'הליך',technician_name:'טכנאי',test_name:'בדיקה',category:'קטגוריה',order_count:'מספר הזמנות',test_count:'מספר בדיקות',patient_count:'מספר מטופלים',order_year:'שנה',order_month:'חודש',order_status:'סטטוס הזמנה',order_total:'סכום',total_price:'מחיר כולל',standard_price:'מחיר',priority:'קדימות',new_priority:'קדימות חדשה',new_price:'מחיר חדש',new_status:'סטטוס חדש',test_status:'סטטוס בדיקה',result_summary:'סיכום תוצאה',ordered_at:'מועד הזמנה',scheduled_date:'תאריך ניתוח',surgery_status:'סטטוס ניתוח',lab_order_count:'הזמנות מעבדה',completed_lab_orders:'הזמנות שהושלמו',flagged_lab_orders:'הזמנות לבקרה',review_reason:'סיבת בקרה',review_priority:'קדימות בקרה',review_state:'מצב בקרה',reviewed_at:'שינוי סיווג אחרון',checked_at:'עדכון רשומה אחרון',old_state:'מצב קודם',new_state:'מצב חדש',old_reviewed_at:'מועד בקרה קודם',new_reviewed_at:'מועד בקרה חדש',changed_at:'מועד שינוי',changed_by:'משתמש מסד',audit_id:'מפתח Audit',orders:'סה״כ הזמנות',tests:'סה״כ בדיקות',completed_tests:'בדיקות שהושלמו',known_catalog_price_total:'סכום מחירי קטלוג ידועים',tests_without_price:'בדיקות ללא מחיר',orders_needing_review:'הזמנות הדורשות בקרה',identity_link_state:'מצב קישור זהות',surgery_count:'מספר ניתוחים',
  snapshot_change:'שינוי מאז הרענון הקודם',empty_orders:'הזמנות ללא בדיקות',
  premature_completions:'הזמנות שנסגרו לפני השלמת הבדיקות',awaiting_closure:'הזמנות שממתינות לסגירה',
  pending_review_changes:'סיווגים שיתעדכנו בהרצת הבקרה'
};
const statuses:Record<string,string>={pending:'ממתין',in_progress:'בתהליך',completed:'הושלם',cancelled:'בוטל',not_reviewed:'טרם נבדק',needs_review:'דורש בדיקה',consistent:'תקין',identity_unmapped:'זהות לא מקושרת',no_lab_history:'אין היסטוריית מעבדה',open_lab_history:'היסטוריה פתוחה',history_available:'היסטוריה זמינה',verified_link:'קישור מאומת',unmapped:'לא מקושר',orphaned_link:'קישור יתום'};
const snapshotChanges:Record<string,string>={new:'חדש',changed:'השתנה',unchanged:'ללא שינוי'};
function format(v:unknown){
  if(v===null||v===undefined)return '—';
  if(typeof v==='boolean')return v?'כן':'לא';
  if(typeof v==='string')return statuses[v]??v;
  if(typeof v==='object')return JSON.stringify(v);
  return String(v);
}
async function request<T>(path:string,body?:unknown,signal?:AbortSignal):Promise<T>{
  const res=await fetch('/api/reports/'+path,{cache:'no-store',signal,...(body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})});
  const payload=await res.json();
  if(!res.ok)throw new Error(payload.error??'HTTP '+res.status);
  return payload as T;
}
const errorText=(e:unknown)=>e instanceof Error?e.message:String(e);
function ResultTable({title,data}:{title:string;data:Rows}){
  const {getTest}=useLabData();
  const all=Array.from(new Set(data.rows.flatMap(r=>Object.keys(r))));
  const has=(...keys:string[])=>keys.some(k=>all.includes(k));
  // Keep primary keys when needed for identification, replace visible foreign keys with labels.
  const cols=all.filter(k=>!(k==='lab_patient_id'&&has('laboratory_patient_name'))&&!(k==='patient_id'&&has('full_name','patient_name'))&&!(k==='technician_id'&&has('technician_name','full_name'))&&!(k==='test_id'&&has('test_name')));
  const renderCell=(k:string,row:Row)=>{
    const v=row[k];
    if(k==='test_id'&&!has('test_name')&&v!=null){
      const t=getTest(String(v));
      if(t)return `${t.test_name} (#${String(v)})`;
    }
    if(k==='snapshot_change' && typeof v==='string')return snapshotChanges[v]??v;
    return format(v);
  };
  return <section className="rounded-xl border bg-white overflow-hidden">
    <header className="p-3 border-b flex flex-wrap justify-between gap-2"><h4 className="font-bold">{title}</h4><span className="text-xs text-slate-600">{data.total!==undefined?'סה״כ '+data.total:'מוצגות '+data.rows.length} {data.rowCount!==undefined?' · הושפעו '+data.rowCount:''}</span></header>
    {data.truncated&&<p className="p-2 text-sm bg-amber-50 text-amber-800">התוצאה מוגבלת ל-500 הרשומות הראשונות.</p>}
    {!data.rows.length?<p className="p-5 text-slate-500 text-center">אין רשומות בתוצאה.</p>:<div className="overflow-x-auto max-h-[520px]"><table className="w-full text-sm text-right"><thead className="sticky top-0 bg-slate-100"><tr>{cols.map(k=><th className="p-3 whitespace-nowrap" key={k}>{k==='test_id'&&!has('test_name')?'בדיקה':labels[k]??k}</th>)}</tr></thead><tbody>{data.rows.map((row,i)=><tr key={i} className="border-t">{cols.map(k=><td key={k} className="p-3 max-w-72 break-words">{renderCell(k,row)}</td>)}</tr>)}</tbody></table></div>}
  </section>;
}
function Output({result}:{result:Result}){
  return <div className="space-y-3">
    <p role="status" className="rounded-lg bg-emerald-50 text-emerald-800 p-3">{result.id??result.program} · {result.rolledBack?'ההדגמה הסתיימה ב-ROLLBACK; לא נשמר שינוי בנתונים.':result.committed?'הפרוצדורה הסתיימה ב-COMMIT; נתוני הבקרה נשמרו.':'השליפה הסתיימה בהצלחה.'}</p>
    {result.rows&&<ResultTable title={result.label??'תוצאות שאילתה'} data={{rows:result.rows,truncated:result.truncated}}/>}
    {result.result&&<ResultTable title="תוצאת get_surgery_review" data={result.result}/>}
    {result.summary&&<section className="bg-white border rounded-xl p-4"><h4 className="font-bold mb-3">תוצאת get_patient_lab_summary</h4><dl className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">{Object.entries(result.summary).filter(([k])=>k!=='patient_id'||!result.summary?.patient_name).map(([k,v])=><div className="bg-slate-50 p-3 rounded-lg" key={k}><dt className="text-xs text-slate-600">{labels[k]??k}</dt><dd className="font-semibold break-words">{format(v)}</dd></div>)}</dl></section>}
    {result.before&&<ResultTable title="לפני הפעולה" data={result.before}/>}
    {result.change&&<ResultTable title="רשומות שהושפעו" data={result.change}/>}
    {result.after&&<ResultTable title="אחרי הפעולה" data={result.after}/>}
    {result.audit&&<ResultTable title="רשומות Audit חדשות שנוצרו באמצעות הטריגר" data={result.audit}/>}
  </div>;
}
export function QueryReportsScreen(){
  const [catalog,setCatalog]=useState<Catalog|null>(null);
  const [query,setQuery]=useState('Q1'),[variant,setVariant]=useState(0),[demo,setDemo]=useState('U1');
  const [error,setError]=useState(''),[busy,setBusy]=useState(false),[result,setResult]=useState<Result|null>(null),[revision,setRevision]=useState(0);
  useEffect(()=>{const c=new AbortController();setError('');request<Catalog>('catalog',undefined,c.signal).then(r=>{if(!c.signal.aborted)setCatalog(r);}).catch(e=>{if(!c.signal.aborted)setError(errorText(e));});return()=>c.abort();},[revision]);
  async function run(kind:'select'|'demo'){
    if(busy)return;
    if(kind==='demo'&&!window.confirm('להריץ את הדגמת שלב ב׳? השינויים יבוטלו באמצעות ROLLBACK.'))return;
    setBusy(true);setError('');setResult(null);
    try{setResult(await request<Result>(kind+'/'+(kind==='select'?query:demo),kind==='select'?{variant}:{}));}
    catch(e){setError(errorText(e));}finally{setBusy(false);}
  }
  const count=catalog?.selects.find(q=>q.id===query)?.variants??1;
  return <section className="space-y-5">
    <h2 className="text-2xl font-bold flex items-center gap-2"><BarChart3 className="text-sky-600"/> שאילתות ודוחות — שלב ב׳</h2>
    <p className="text-sm text-slate-600">השאילתות המקוריות פועלות על המסד. 8 שאילתות SELECT, 4 חלופות נוספות, ו-6 הדגמות UPDATE/DELETE.</p>
    {!catalog?<button className={neutral} onClick={()=>setRevision(n=>n+1)}>טען קטלוג מחדש</button>:<div className="grid lg:grid-cols-2 gap-4">
      <section className="bg-white border rounded-xl p-4 space-y-3"><h3 className="font-bold">שליפת נתונים</h3><label className="block text-sm">שאילתה<select className={input} disabled={busy} value={query} onChange={e=>{setQuery(e.target.value);setVariant(0);}}>{catalog.selects.map(q=><option key={q.id} value={q.id}>{q.id} — {q.label}</option>)}</select></label><label className="block text-sm">גרסה<select className={input} disabled={busy} value={variant} onChange={e=>setVariant(Number(e.target.value))}>{Array.from({length:count},(_,i)=><option key={i} value={i}>גרסה {i===0?'A':'B'}</option>)}</select></label><button className={primary} disabled={busy} onClick={()=>void run('select')}><Play size={16}/> הפעל שאילתה</button></section>
      <section className="bg-white border rounded-xl p-4 space-y-3"><h3 className="font-bold">הדגמות שינוי — ROLLBACK</h3><p className="text-xs text-slate-600">מוצגים נתוני לפני, אחרי ורשומות שהושפעו. הנתונים המקוריים נשמרים.</p><label className="block text-sm">פעולה<select className={input} disabled={busy} value={demo} onChange={e=>setDemo(e.target.value)}>{catalog.dml.map(q=><option key={q.id} value={q.id}>{q.id} — {q.label}</option>)}</select></label><button className={neutral} disabled={busy} onClick={()=>void run('demo')}><Play size={16}/> הפעל הדגמה</button></section>
    </div>}
    {busy&&<p role="status">מריץ שאילתה במסד...</p>}{error&&<p role="alert" className="bg-red-50 text-red-800 p-3 rounded-lg">{error}</p>}{result&&<Output result={result}/>}
  </section>;
}

const PAGE=50;
function ControlTable({table,revision}:{table:string;revision:number}){
  const [page,setPage]=useState(0),[data,setData]=useState<Rows|null>(null),[error,setError]=useState('');
  const [refresh,setRefresh]=useState(0);
  useEffect(()=>{
    const c=new AbortController();setError('');setData(null);
    request<Rows>('control/'+table+'?limit='+PAGE+'&offset='+page*PAGE,undefined,c.signal)
      .then(r=>{if(!c.signal.aborted){setData(r);const last=Math.max(0,Math.ceil((r.total??0)/PAGE)-1);if(page>last)setPage(last);}})
      .catch(e=>{if(!c.signal.aborted)setError(errorText(e));});return()=>c.abort();
  },[table,page,revision,refresh]);
  return <div className="space-y-2">
    <button className={neutral} onClick={()=>setRefresh(n=>n+1)}><RefreshCw size={16}/> רענון טבלת בקרה</button>
    {error?<p role="alert" className="bg-red-50 p-3 text-red-700">{error}</p>:data?<><ResultTable title={table==='surgery-review'?'stage_d_surgery_review':'stage_d_order_review_audit'} data={data}/><div className="flex items-center justify-between"><span>עמוד {page+1}</span><div className="flex gap-2"><button className={neutral} disabled={page===0} onClick={()=>setPage(p=>p-1)}>הקודם</button><button className={neutral} disabled={(page+1)*PAGE>=(data.total??0)} onClick={()=>setPage(p=>p+1)}>הבא</button></div></div></>:<p role="status">טוען טבלת בקרה...</p>}
  </div>;
}
export function ReviewProgramsScreen(){
  const {patients,refreshSnapshot}=useLabData();
  const [from,setFrom]=useState(''),[to,setTo]=useState(''),[onlyActionable,setOnlyActionable]=useState(false);
  const [patient,setPatient]=useState(''),[search,setSearch]=useState('');
  const [busy,setBusy]=useState(false),[error,setError]=useState(''),[dateError,setDateError]=useState(''),[result,setResult]=useState<Result|null>(null);
  const [table,setTable]=useState('surgery-review'),[revision,setRevision]=useState(0);
  const matches=useMemo(()=>patients.filter(p=>p.full_name.toLowerCase().includes(search.toLowerCase())||p.patient_id.includes(search)).slice(0,100),[patients,search]);
  const chosen=patients.find(p=>p.patient_id===patient);
  useEffect(()=>{
    const c=new AbortController();
    request<{earliest:string|null;latest:string|null;suggested_from:string|null}>('surgery-dates',undefined,c.signal).then(r=>{
      if(!c.signal.aborted){setFrom(v=>v||r.suggested_from||'');setTo(v=>v||r.latest||'');}
    }).catch(e=>{if(!c.signal.aborted)setDateError(errorText(e));});
    return()=>c.abort();
  },[]);
  async function run(program:string){
    if(busy)return;
    const surgery=['F1','P1','main-surgery'].includes(program);
    if(surgery&&(!from||!to||from>to)){setError('יש לבחור טווח תאריכים תקין');return;}
    if(!surgery&&!patient){setError('יש לבחור מטופל');return;}
    const write=['P1','P2','main-surgery','main-patient'].includes(program);
    if(write&&!window.confirm('הפעולה תעדכן נתוני בקרה במסד באמצעות הפרוצדורה של שלב ד׳. להמשיך?'))return;
    setBusy(true);setError('');setResult(null);
    try{
      const r=await request<Result>('program/'+program,surgery?{from,to,onlyActionable}:{patientId:Number(patient)});
      setResult(r);
      if(write){setTable(surgery?'surgery-review':'order-audit');setRevision(n=>n+1);try{await refreshSnapshot();}catch{setError('הפעולה נשמרה, אך רענון נתוני המעבדה נכשל.');}}
    }catch(e){setError(errorText(e));}finally{setBusy(false);}
  }
  return <section className="space-y-5">
    <h2 className="text-2xl font-bold flex items-center gap-2"><ShieldCheck className="text-sky-600"/> תוכניות ובקרות — שלב ד׳</h2>
    <p className="text-sm text-slate-600">הפעלה ישירה של הפונקציות והפרוצדורות המותקנות ב-PostgreSQL; אין שחזור הלוגיקה בצד הלקוח.</p>
    <div className="grid lg:grid-cols-2 gap-4">
      <section className="border bg-white rounded-xl p-4 space-y-3"><h3 className="font-bold">בקרת ניתוחים</h3>
        <div className="grid sm:grid-cols-2 gap-2"><label className="text-sm">מתאריך<input type="date" className={input} value={from} disabled={busy} onChange={e=>setFrom(e.target.value)}/></label><label className="text-sm">עד תאריך<input type="date" className={input} value={to} disabled={busy} onChange={e=>setTo(e.target.value)}/></label></div>
        {dateError&&<p className="text-xs text-amber-700">לא ניתן לטעון טווח מוצע אוטומטית: {dateError}. אפשר להזין ידנית.</p>}
        <label className="flex gap-2 items-center text-sm"><input type="checkbox" checked={onlyActionable} disabled={busy} onChange={e=>setOnlyActionable(e.target.checked)}/> הצג רק ניתוחים הדורשים פעולה (F1 בלבד)</label>
        <div className="flex flex-wrap gap-2"><button className={neutral} disabled={busy} onClick={()=>void run('F1')}>F1 · שליפת בקרה</button><button className={neutral} disabled={busy} onClick={()=>void run('P1')}>P1 · רענון טבלת בקרה</button><button className={primary} disabled={busy} onClick={()=>void run('main-surgery')}>תוכנית ראשית · F1 + P1</button></div>
      </section>
      <section className="border bg-white rounded-xl p-4 space-y-3"><h3 className="font-bold">בקרת הזמנות מטופל</h3>
        <label className="block text-sm">חיפוש מטופל<input className={input} disabled={busy} value={search} onChange={e=>setSearch(e.target.value)} placeholder="שם או מפתח מטופל"/></label>
        <label className="block text-sm">מטופל<select className={input} disabled={busy} value={patient} onChange={e=>setPatient(e.target.value)}><option value="">בחרו מטופל</option>{chosen&&!matches.some(p=>p.patient_id===patient)&&<option value={patient}>{chosen.full_name} · #{patient}</option>}{matches.map(p=><option key={p.patient_id} value={p.patient_id}>{p.full_name} · #{p.patient_id}</option>)}</select></label>
        <p className="text-xs text-slate-500">עד 100 התאמות, אפשר לצמצם בחיפוש.</p>
        <div className="flex flex-wrap gap-2"><button className={neutral} disabled={busy} onClick={()=>void run('F2')}>F2 · סיכום מטופל</button><button className={neutral} disabled={busy} onClick={()=>void run('P2')}>P2 · בדיקת הזמנות</button><button className={primary} disabled={busy} onClick={()=>void run('main-patient')}>תוכנית ראשית · F2 + P2</button></div>
      </section>
    </div>
    {busy&&<p role="status">מפעיל תוכנית ב-PostgreSQL...</p>}{error&&<p role="alert" className="bg-red-50 text-red-800 p-3 rounded-lg">{error}</p>}{result&&<Output result={result}/>}
    <section className="space-y-3"><h3 className="text-xl font-bold">טבלאות בקרה והיסטוריית טריגר</h3><p className="text-sm text-slate-600">טבלאות אלה נכתבות באמצעות הפרוצדורות והטריגרים בלבד. אין עריכה ידנית של Audit.</p><div className="flex gap-2"><button className={table==='surgery-review'?primary:neutral} onClick={()=>setTable('surgery-review')}>בקרת ניתוחים</button><button className={table==='order-audit'?primary:neutral} onClick={()=>setTable('order-audit')}>היסטוריית Audit</button></div><ControlTable key={table} table={table} revision={revision}/></section>
  </section>;
}
