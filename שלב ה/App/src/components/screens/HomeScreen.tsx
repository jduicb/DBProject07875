import React from 'react';
import { Users, ClipboardList, FlaskConical, Microscope, Database, Hospital, Link2, BarChart3, ShieldCheck } from 'lucide-react';
import type { ScreenId } from '../layout/Sidebar';
const links=[
  {id:'patients',label:'ניהול מטופלים',desc:'צפייה בתיק ובהיסטוריית הזמנות',icon:Users},
  {id:'orders',label:'הזמנות מעבדה',desc:'מעקב אחר הזמנות ובדיקות',icon:ClipboardList},
  {id:'catalog',label:'קטלוג בדיקות',desc:'מחירון וסוגי בדיקות',icon:FlaskConical},
  {id:'workstation',label:'עמדת טכנאי',desc:'צפייה בתוצאות בדיקות',icon:Microscope},
  {id:'lab-crud',label:'ניהול נתוני מעבדה',desc:'CRUD לחמש הטבלאות',icon:Database},
  {id:'operating-crud',label:'חדרי ניתוח',desc:'CRUD לתשע הטבלאות',icon:Hospital},
  {id:'identity',label:'אינטגרציה',desc:'קישור מאומת בין אגפים',icon:Link2},
  {id:'reports',label:'שאילתות ודוחות',desc:'שאילתות והדגמות שלב ב׳',icon:BarChart3},
  {id:'review',label:'תוכניות ובקרות',desc:'פונקציות, פרוצדורות ו-Audit',icon:ShieldCheck},
] as const;
export function HomeScreen({onNavigate}:{onNavigate:(screen:ScreenId)=>void}){
  return <section className="space-y-6"><div className="bg-gradient-to-l from-sky-800 to-teal-700 text-white rounded-2xl p-6"><p className="text-sm text-sky-100">Hospital Lab Management</p><h2 className="text-2xl font-bold mt-2">מערכת ניהול מעבדה וחדרי ניתוח</h2><p className="mt-2">בחרו מסך כדי לצפות בנתונים, לנהל רשומות או להפעיל תוכניות מסד.</p></div><div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">{links.map(({id,label,desc,icon:Icon})=><button key={id} onClick={()=>onNavigate(id)} className="text-right bg-white border rounded-xl p-5 hover:border-sky-400 hover:shadow-sm transition-all"><Icon className="text-sky-700 mb-3" size={24}/><h3 className="font-bold">{label}</h3><p className="text-sm text-slate-600 mt-1">{desc}</p></button>)}</div></section>;
}
