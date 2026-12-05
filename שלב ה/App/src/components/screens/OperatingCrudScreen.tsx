import React, {useEffect,useState} from 'react';
import { Hospital, Link2, Plus, Search, Save, Trash2 } from 'lucide-react';
import rawDefinitions from '../../../shared/operating-tables.json';

type Value = string | number | boolean | null;
type Row = Record<string,Value>;
type Field = {name:string;label:string;kind:string;nullable?:boolean;max?:number;precision?:number;scale?:number;reference?:string;choices?:string[][]};
type Definition = {label:string;keys:string[];fields:Field[]};
const definitions = rawDefinitions as Record<string,Definition>;
const tableNames=Object.keys(definitions);
const PAGE=50;
const input='w-full border border-slate-300 rounded-lg p-2 bg-white disabled:bg-slate-100';
const neutral='inline-flex gap-2 items-center rounded-lg px-3 py-2 border bg-white disabled:opacity-40';
const primary='inline-flex gap-2 items-center rounded-lg px-3 py-2 bg-sky-700 text-white disabled:opacity-40';
const base='/api/operating/';
async function request<T>(path:string,method='GET',body?:unknown,signal?:AbortSignal):Promise<T>{
  const res=await fetch(base+path,{method,signal,cache:'no-store',...(body===undefined?{}:{headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})});
  const data=await res.json();
  if(!res.ok)throw new Error(data.error||'HTTP '+res.status);
  return data as T;
}
const errorText=(e:unknown)=>e instanceof Error?e.message:String(e);
function parse(f:Field,v:string|undefined):Value{
  if(v===undefined||v.trim()===''){
    if(f.nullable)return null;
    throw new Error('יש למלא '+f.label);
  }
  if(f.kind==='int'||f.kind==='decimal'){
    const n=Number(v);
    if(!Number.isFinite(n)||(f.kind==='int'&&!Number.isInteger(n)))throw new Error('ערך מספרי לא תקין: '+f.label);
    return n;
  }
  if(f.kind==='bool')return v==='true';
  return v;
}
type Option={id:number;label:string};
function ReferencePicker({field,value,onChange,disabled}:{field:Field;value:string;onChange:(v:string)=>void;disabled:boolean}){
  const [q,setQ]=useState('');
  const [options,setOptions]=useState<Option[]>([]);
  const [selectedLabel,setSelectedLabel]=useState('');
  const [error,setError]=useState('');
  const [loading,setLoading]=useState(false);
  const ref=field.reference!;
  useEffect(()=>{
    const c=new AbortController();
    setSelectedLabel('');
    if(value!=='')request<{label:string|null}>('references/'+ref+'/'+encodeURIComponent(value),'GET',undefined,c.signal)
      .then(r=>{if(!c.signal.aborted)setSelectedLabel(r.label??'רשומה לא נמצאה');})
      .catch(()=>{if(!c.signal.aborted)setSelectedLabel('לא ניתן לטעון שם');});
    return()=>c.abort();
  },[ref,value]);
  useEffect(()=>{
    if(disabled)return;
    const c=new AbortController();
    setLoading(true);setError('');
    const timer=setTimeout(()=>{
      request<Option[]>('references/'+ref+'?q='+encodeURIComponent(q),'GET',undefined,c.signal)
        .then(r=>{if(!c.signal.aborted)setOptions(r);})
        .catch(e=>{if(!c.signal.aborted){setOptions([]);setError(errorText(e));}})
        .finally(()=>{if(!c.signal.aborted)setLoading(false);});
    },200);
    return()=>{clearTimeout(timer);c.abort();};
  },[ref,q,disabled]);
  return <div className="space-y-1">
    {!disabled&&<input className={input} aria-label={'חיפוש '+field.label} placeholder="חיפוש לפי שם או מפתח" value={q} onChange={e=>setQ(e.target.value)}/>}
    <select className={input} aria-label={field.label} required={!field.nullable} disabled={disabled} value={value} onChange={e=>onChange(e.target.value)}>
      <option value="">{field.nullable?'ללא שיוך':'בחרו רשומה'}</option>
      {value!==''&&!options.some(o=>String(o.id)===value)&&<option value={value}>{selectedLabel||'טוען שם...'}</option>}
      {options.map(o=><option key={o.id} value={String(o.id)}>{o.label} · #{o.id}</option>)}
    </select>
    {!disabled&&loading&&<span role="status" className="text-xs">מחפש...</span>}
    {error&&<span role="alert" className="text-xs text-red-700">{error}</span>}
    {!disabled&&!loading&&!error&&options.length===0&&<span className="text-xs text-slate-500">אין התאמות</span>}
  </div>;
}
function Editor({field,value,onChange,disabled,lookup=false}:{field:Field;value:string;onChange:(v:string)=>void;disabled:boolean;lookup?:boolean}){
  if(field.reference&&!lookup)return <ReferencePicker field={field} value={value} onChange={onChange} disabled={disabled}/>;
  if(field.kind==='bool'||field.kind==='choice'){
    const options=field.kind==='bool'?[['true','כן'],['false','לא']]:field.choices??[];
    return <select className={input} required={!field.nullable} disabled={disabled} value={value} onChange={e=>onChange(e.target.value)}><option value="">בחרו</option>{options.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select>;
  }
  return <input className={input} value={value} onChange={e=>onChange(e.target.value)} disabled={disabled} required={!field.nullable} maxLength={field.max} type={field.kind==='date'?'date':field.kind==='int'||field.kind==='decimal'?'number':'text'} step={field.kind==='decimal'?String(10**-(field.scale??2)):field.kind==='int'?'1':undefined} placeholder={field.kind==='time'?'HH:mm:ss':undefined}/>;
}
function display(f:Field,r:Row){
  const v=r[f.name];
  if(v===null||v===undefined)return '—';
  if(f.reference)return r[f.name+'_label']??'קישור לא זמין';
  if(f.kind==='bool')return v?'כן':'לא';
  return f.choices?.find(([key])=>key===v)?.[1]??String(v);
}
function OperatingTable({table}:{table:string}){
  const d=definitions[table];
  const [page,setPage]=useState(0),[revision,setRevision]=useState(0);
  const [rows,setRows]=useState<Row[]>([]),[total,setTotal]=useState(0);
  const [loading,setLoading]=useState(true),[listError,setListError]=useState('');
  const [busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
  const [lookup,setLookup]=useState<Record<string,string>>({}),[draft,setDraft]=useState<Record<string,string>>({});
  const [key,setKey]=useState<Row|null>(null),[mode,setMode]=useState<'create'|'edit'|null>(null);
  const keyFields=d.fields.filter(f=>d.keys.includes(f.name));
  useEffect(()=>{
    const c=new AbortController();setLoading(true);setListError('');
    request<{rows:Row[];total:number}>(table+'?limit='+PAGE+'&offset='+page*PAGE,'GET',undefined,c.signal)
      .then(r=>{if(!c.signal.aborted){setRows(r.rows);setTotal(r.total);const last=Math.max(0,Math.ceil(r.total/PAGE)-1);if(page>last)setPage(last);}})
      .catch(e=>{if(!c.signal.aborted){setRows([]);setListError(errorText(e));}})
      .finally(()=>{if(!c.signal.aborted)setLoading(false);});
    return()=>c.abort();
  },[table,page,revision]);
  async function load(k:Row){
    setBusy(true);setError('');setMessage('');setMode(null);setKey(null);
    try{
      const r=await request<Row>(table+'/record','POST',{key:k});
      setDraft(Object.fromEntries(d.fields.map(f=>[f.name,r[f.name]==null?'':String(r[f.name])])));
      setLookup(Object.fromEntries(Object.entries(k).map(([name,v])=>[name,String(v)])));
      setKey(k);setMode('edit');setMessage('הרשומה נטענה מהמסד');
    }catch(e){setError(errorText(e));}finally{setBusy(false);}
  }
  function done(msg:string){setMessage(msg);setMode(null);setKey(null);setDraft({});setRevision(v=>v+1);}
  async function save(e:React.FormEvent){
    e.preventDefault();if(busy||!mode)return;
    setBusy(true);setError('');setMessage('');
    try{
      const fields=mode==='create'?d.fields:d.fields.filter(f=>!d.keys.includes(f.name));
      const values=Object.fromEntries(fields.map(f=>[f.name,parse(f,draft[f.name])]));
      if(mode==='create')await request(table+'/create','POST',{values});
      else {if(!key)throw new Error('יש לטעון רשומה לפי מפתח');await request(table+'/record','PUT',{key,values});}
      done('השינוי נשמר במסד');
    }catch(e){setError(errorText(e));}finally{setBusy(false);}
  }
  async function remove(){
    if(!key||busy||!window.confirm('למחוק את הרשומה? פעולה זו משנה את המסד ועלולה להשפיע על רשומות תלויות.'))return;
    setBusy(true);setError('');setMessage('');
    try{await request(table+'/record','DELETE',{key});done('הרשומה נמחקה');}
    catch(e){setError(errorText(e));}finally{setBusy(false);}
  }
  return <div className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3"><h3 className="font-bold text-xl">{d.label}</h3><div className="flex gap-2"><button className={neutral} disabled={busy} onClick={()=>setRevision(v=>v+1)}>רענון</button><button className={primary} disabled={busy} onClick={()=>{setMode('create');setKey(null);setDraft({});setError('');setMessage('');}}><Plus size={16}/> רשומה חדשה</button></div></div>
    {table==='identity'&&<p className="text-sm bg-amber-50 border border-amber-200 rounded-lg p-3">קשר זהות יוצר התאמה בין אותו מטופל בשני אגפים. אין להסיק זהות משוויון מספרים; אימות ידני מחייב הערת אימות. טריגר שלב ג׳ מאמת את הקישור.</p>}
    <form className="bg-white border rounded-xl p-4 flex flex-wrap gap-3 items-end" onSubmit={e=>{e.preventDefault();try{void load(Object.fromEntries(keyFields.map(f=>[f.name,parse(f,lookup[f.name])])));}catch(err){setError(errorText(err));}}}>
      {keyFields.map(f=><label className="flex-1 min-w-40 text-sm font-medium" key={f.name}>{f.label} (מפתח)<Editor field={f} lookup value={lookup[f.name]??''} disabled={busy} onChange={v=>setLookup(p=>({...p,[f.name]:v}))}/></label>)}
      <button className={primary} disabled={busy}><Search size={16}/> טען לפי מפתח</button>
    </form>
    {message&&<p role="status" className="bg-emerald-50 text-emerald-800 p-3 rounded-lg">{message}</p>}
    {error&&<p role="alert" className="bg-red-50 text-red-800 p-3 rounded-lg">{error}</p>}
    {mode&&<form onSubmit={save} className="bg-white border rounded-xl p-4 space-y-4">
      <h4 className="font-bold">{mode==='create'?'יצירת רשומה':'עריכת רשומה מהמסד'}</h4>
      <div className="grid md:grid-cols-2 gap-3">{d.fields.map(f=><label className="text-sm font-medium" key={f.name}>{f.label}<Editor field={f} value={draft[f.name]??''} onChange={v=>setDraft(p=>({...p,[f.name]:v}))} disabled={busy||(mode==='edit'&&d.keys.includes(f.name))}/></label>)}</div>
      <div className="flex gap-2 flex-wrap"><button className={primary} disabled={busy}><Save size={16}/> שמירה</button>{mode==='edit'&&<button type="button" className="inline-flex items-center gap-2 bg-red-700 text-white rounded-lg px-3 py-2 disabled:opacity-40" disabled={busy} onClick={remove}><Trash2 size={16}/> מחיקה</button>}<button type="button" className={neutral} disabled={busy} onClick={()=>{setMode(null);setKey(null);}}>ביטול</button></div>
    </form>}
    <div className="border bg-white rounded-xl overflow-hidden">{loading?<p className="p-4" role="status">טוען...</p>:listError?<p className="p-4 text-red-700" role="alert">{listError}</p>:<>
      <div className="overflow-x-auto"><table className="w-full text-right text-sm"><thead className="bg-slate-100"><tr>{d.fields.map(f=><th key={f.name} className="p-3 whitespace-nowrap">{f.label}</th>)}{table==='identity'&&<th className="p-3">מועד אימות</th>}<th className="p-3">פעולות</th></tr></thead><tbody>
      {rows.map(r=><tr className="border-t" key={d.keys.map(k=>r[k]).join(':')}>{d.fields.map(f=><td className="p-3 max-w-64 break-words" key={f.name}>{display(f,r)}</td>)}{table==='identity'&&<td className="p-3">{String(r.verified_at??'—')}</td>}<td className="p-3"><button className={neutral} disabled={busy} onClick={()=>void load(Object.fromEntries(d.keys.map(k=>[k,r[k]])))}>טען לעריכה</button></td></tr>)}
      {!rows.length&&<tr><td colSpan={d.fields.length+(table==='identity'?2:1)} className="p-6 text-center">אין רשומות</td></tr>}
      </tbody></table></div>
      <div className="p-3 flex items-center justify-between border-t"><span>{total?page*PAGE+1:0}–{Math.min((page+1)*PAGE,total)} מתוך {total.toLocaleString()}</span><div className="flex gap-2"><button className={neutral} disabled={busy||page===0} onClick={()=>setPage(p=>p-1)}>הקודם</button><button className={neutral} disabled={busy||(page+1)*PAGE>=total} onClick={()=>setPage(p=>p+1)}>הבא</button></div></div>
    </>}</div>
  </div>;
}
export function OperatingCrudScreen({identityOnly=false}:{identityOnly?:boolean}){
  const [table,setTable]=useState('surgery');
  const current=identityOnly?'identity':table;
  return <section className="space-y-5">
    <h2 className="text-2xl font-bold flex gap-2 items-center">{identityOnly?<Link2/>:<Hospital/>}{identityOnly?'אינטגרציה בין אגפים':'ניהול חדרי ניתוח'}</h2>
    <p className="text-sm text-slate-600">{identityOnly?'ניהול התאמות מאומתות בין שני המסדים.':'ניהול תשע הטבלאות במסד חדרי הניתוח. בחירת רשומות מקושרות לפי שם; המפתחות נשמרים מאחורי הקלעים.'}</p>
    {!identityOnly&&<div className="flex flex-wrap gap-2">{tableNames.filter(t=>t!=='identity').map(t=><button key={t} onClick={()=>setTable(t)} className={table===t?primary:neutral}>{definitions[t].label}</button>)}</div>}
    <OperatingTable key={current} table={current}/>
  </section>;
}
