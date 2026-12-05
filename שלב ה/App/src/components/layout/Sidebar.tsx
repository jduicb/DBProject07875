import React from 'react';
import { Users, ClipboardList, FlaskConical, Microscope, Database, Hospital, Link2, Home, BarChart3, ShieldCheck, X } from 'lucide-react';
import { useLabData } from '../../context/LabDataContext';

export type ScreenId = 'patients' | 'orders' | 'catalog' | 'workstation' | 'lab-crud' | 'operating-crud' | 'identity' | 'home' | 'reports' | 'review';

interface SidebarProps {
  activeScreen: ScreenId;
  onSelectScreen: (screen: ScreenId) => void;
  isOpen: boolean;
  onClose: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeScreen,
  onSelectScreen,
  isOpen,
  onClose,
}) => {
  const { patients, orders, tests, technicians } = useLabData();

  const activeOrdersCount = orders.filter(
    (o) => o.order_status !== 'completed' && o.order_status !== 'cancelled'
  ).length;

  const activeTechCount = technicians.filter((t) => t.active).length;

  const navItems = [
    {id:'home' as ScreenId,label:'מסך כניסה',sublabel:'ניווט לכל מסכי המערכת',icon:Home,badge:'',badgeColor:'bg-slate-100 text-slate-700'},
    {id:'reports' as ScreenId,label:'שאילתות ודוחות',sublabel:'שלב ב׳',icon:BarChart3,badge:'8+6',badgeColor:'bg-slate-100 text-slate-700'},
    {id:'review' as ScreenId,label:'תוכניות ובקרות',sublabel:'שלב ד׳',icon:ShieldCheck,badge:'4',badgeColor:'bg-slate-100 text-slate-700'},
    { id:'operating-crud' as ScreenId, label:'ניהול חדרי ניתוח', sublabel:'CRUD לתשע הטבלאות', icon:Hospital, badge:'9', badgeColor:'bg-slate-100 text-slate-700' },
    { id:'identity' as ScreenId, label:'אינטגרציית אגפים', sublabel:'קישורי מטופלים מאומתים', icon:Link2, badge:'1', badgeColor:'bg-slate-100 text-slate-700' },
    { id:'lab-crud' as ScreenId, label:'ניהול נתוני מעבדה', sublabel:'CRUD לחמש הטבלאות', icon:Database, badge:'CRUD', badgeColor:'bg-slate-100 text-slate-700' },
    {
      id: 'patients' as ScreenId,
      label: 'ניהול מטופלים',
      sublabel: 'טבלת PATIENT ופרטי היסטוריה',
      icon: Users,
      badge: patients.length,
      badgeColor: 'bg-slate-100 text-slate-700',
    },
    {
      id: 'orders' as ScreenId,
      label: 'ניהול הזמנות',
      sublabel: 'טבלת LAB_ORDER וקישור CONTAINS',
      icon: ClipboardList,
      badge: activeOrdersCount > 0 ? `${activeOrdersCount} פתוחות` : `${orders.length}`,
      badgeColor: activeOrdersCount > 0 ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-700',
    },
    {
      id: 'catalog' as ScreenId,
      label: 'קטלוג בדיקות מעבדה',
      sublabel: 'טבלת LAB_TEST ומחירון',
      icon: FlaskConical,
      badge: tests.length,
      badgeColor: 'bg-slate-100 text-slate-700',
    },
    {
      id: 'workstation' as ScreenId,
      label: 'ניהול עובדי מעבדה וביצוע בדיקות',
      sublabel: 'LAB_TECHNICIAN והזנת תוצאות',
      icon: Microscope,
      badge: `${activeTechCount} פעילים`,
      badgeColor: 'bg-emerald-100 text-emerald-800',
    },
  ];

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpen && (
        <div
          onClick={onClose}
          className="fixed inset-0 bg-slate-900/40 backdrop-blur-2xs z-40 lg:hidden"
        />
      )}

      {/* Sidebar container */}
      <aside
        className={`fixed lg:static top-0 right-0 z-40 h-full w-72 bg-white border-l border-slate-200 flex flex-col transition-transform duration-200 ease-in-out ${
          isOpen ? 'translate-x-0' : 'translate-x-full lg:translate-x-0'
        }`}
      >
        {/* Mobile Header */}
        <div className="p-4 border-b border-slate-200 flex items-center justify-between lg:hidden">
          <span className="font-bold text-slate-800">תפריט ניווט במערכת</span>
          <button
            onClick={onClose}
            className="p-1 rounded-md text-slate-500 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Section title */}
        <div className="px-5 pt-6 pb-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
            מסכי המערכת
          </span>
        </div>

        {/* Navigation list */}
        <nav className="flex-1 px-3 space-y-1.5 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeScreen === item.id;

            return (
              <button
                key={item.id}
                onClick={() => {
                  onSelectScreen(item.id);
                  onClose();
                }}
                className={`w-full flex items-center justify-between p-3 rounded-xl transition-all text-right group ${
                  isActive
                    ? 'bg-sky-600 text-white shadow-md shadow-sky-600/20'
                    : 'text-slate-700 hover:bg-slate-100/80 hover:text-slate-900'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`p-2 rounded-lg transition-colors ${
                      isActive
                        ? 'bg-white/20 text-white'
                        : 'bg-slate-100 text-slate-600 group-hover:bg-sky-100 group-hover:text-sky-700'
                    }`}
                  >
                    <Icon className="w-5 h-5 shrink-0" />
                  </div>
                  <div>
                    <div className="font-semibold text-sm leading-tight">{item.label}</div>
                    <div
                      className={`text-[11px] mt-0.5 ${
                        isActive ? 'text-sky-100' : 'text-slate-600'
                      }`}
                    >
                      {item.sublabel}
                    </div>
                  </div>
                </div>

                <span
                  className={`text-[11px] font-medium px-2 py-0.5 rounded-full shrink-0 ${
                    isActive ? 'bg-white/20 text-white font-semibold' : item.badgeColor
                  }`}
                >
                  {item.badge}
                </span>
              </button>
            );
          })}
        </nav>

        {/* Database course info banner at sidebar bottom */}
        <div className="p-4 m-3 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-600">
          <div className="font-bold text-slate-800 mb-1 flex items-center justify-between">
            <span>מערכת לפרויקט בסיסי נתונים</span>
            <span className="text-[10px] bg-sky-100 text-sky-800 px-1.5 py-0.5 rounded font-mono">
              v1.0
            </span>
          </div>
          <p className="text-[11px] text-slate-500 leading-relaxed">
            מודל יחסי מלא: PATIENT, LAB_ORDER, LAB_TEST, LAB_TECHNICIAN וטבלת הקשר CONTAINS.
          </p>
        </div>
      </aside>
    </>
  );
};
