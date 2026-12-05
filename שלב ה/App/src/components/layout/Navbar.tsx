import React from 'react';
import { Activity, RotateCcw, Menu, ShieldCheck } from 'lucide-react';
import { useLabData } from '../../context/LabDataContext';

interface NavbarProps {
  onToggleSidebar: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({ onToggleSidebar }) => {
  const { reload, orders, health } = useLabData();

  const activeOrdersCount = orders.filter((o) => o.order_status !== 'completed' && o.order_status !== 'cancelled').length;
  const statOrdersCount = orders.filter((o) => o.priority === 'stat' && o.order_status !== 'completed').length;

  return (
    <header className="h-16 bg-white border-b border-slate-200 sticky top-0 z-30 px-4 sm:px-6 flex items-center justify-between shadow-xs">
      <div className="flex items-center gap-3">
        <button
          onClick={onToggleSidebar}
          className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100 transition-colors"
          aria-label="פתח תפריט"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-sky-600 to-teal-500 flex items-center justify-center text-white shadow-md shadow-sky-500/20">
            <Activity className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-bold text-slate-800 text-base sm:text-lg tracking-tight">
                Hospital Lab Management
              </h1>
              <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-medium bg-sky-50 text-sky-700 border border-sky-200/80 px-2 py-0.5 rounded-full">
                <ShieldCheck className="w-3 h-3 text-sky-600" />
                מעבדה מרכזית
              </span>
            </div>
            <p className="text-xs text-slate-500 hidden sm:block">
              מערכת מידע ומסד נתונים לניהול בדיקות רפואיות
            </p>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-3">
        {/* Urgent alert chip if any STAT orders */}
        {statOrdersCount > 0 && (
          <div className="hidden md:flex items-center gap-1.5 px-3 py-1 bg-rose-50 border border-rose-200 text-rose-700 rounded-lg text-xs font-semibold animate-pulse">
            <span className="w-2 h-2 rounded-full bg-rose-600"></span>
            <span>{statOrdersCount} הזמנות STAT פתוחות!</span>
          </div>
        )}

        <div className="hidden md:block text-xs text-slate-600">
          <div className="text-emerald-700 font-medium">PostgreSQL — ניהול מעבדה</div>
          <div>חדרי ניתוח: {health ? (health.operating ? 'מחובר' : 'לא זמין') : 'לא אומת'}</div>
        </div>

        {/* Reload database snapshot */}
        <button
          onClick={reload}
          className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-slate-600 border border-slate-200 rounded-lg text-xs sm:text-sm font-medium hover:bg-slate-100 transition-colors"
          title="רענון נתונים מ-PostgreSQL"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">רענון נתונים</span>
        </button>
      </div>
    </header>
  );
};
