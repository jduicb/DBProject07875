import React, { useState } from 'react';
import { X, Database, Key, Link2, Copy, Check, Info } from 'lucide-react';
import { useLabData } from '../../context/LabDataContext';

export const DatabaseSchemaModal: React.FC = () => {
  const { isSchemaModalOpen, setIsSchemaModalOpen, showToast } = useLabData();
  const [activeTab, setActiveTab] = useState<'erd' | 'sql' | 'entities'>('erd');
  const [copied, setCopied] = useState(false);

  if (!isSchemaModalOpen) return null;

  const sqlDDL = `-- ========================================================
-- סכמת מסד הנתונים: מערכת לניהול מעבדת בית חולים (SQL DDL)
-- פרויקט קורס מסדי נתונים
-- ========================================================

-- 1. טבלת מטופלים (PATIENT)
CREATE TABLE PATIENT (
    patient_id VARCHAR(15) PRIMARY KEY, -- תעודת זהות / מזהה ייחודי של המטופל
    full_name VARCHAR(100) NOT NULL,
    birth_date DATE NOT NULL,
    phone VARCHAR(20),
    insurance_provider VARCHAR(50) -- קופת חולים: כללית, מכבי, מאוחדת, לאומית
);

-- 2. טבלת עובדי מעבדה / טכנאים (LAB_TECHNICIAN)
CREATE TABLE LAB_TECHNICIAN (
    technician_id INT PRIMARY KEY, -- מזהה טכנאי ייחודי (מספר שלם INT)
    employee_id INT UNIQUE, -- מספר עובד בית חולים (מספר שלם INT)
    full_name VARCHAR(100) NOT NULL,
    specialty VARCHAR(100), -- תחום התמחות (המטולוגיה, ביוכימיה וכו')
    active BOOLEAN NOT NULL DEFAULT TRUE
);

-- 3. טבלת סוגי בדיקות מעבדה - קטלוג (LAB_TEST)
CREATE TABLE LAB_TEST (
    test_id VARCHAR(20) PRIMARY KEY, -- קוד בדיקה ייחודי בקטלוג
    test_name VARCHAR(150) NOT NULL,
    category VARCHAR(50) NOT NULL, -- קטגוריה קלינית
    specimen_type VARCHAR(100) NOT NULL, -- סוג דגימה נדרש
    standard_price DECIMAL(10, 2), -- מחיר תקני בש"ח
    active BOOLEAN NOT NULL DEFAULT TRUE
);

-- 4. טבלת הזמנות מעבדה (LAB_ORDER)
CREATE TABLE LAB_ORDER (
    order_id VARCHAR(30) PRIMARY KEY, -- מזהה הזמנה ייחודי
    ordered_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    priority VARCHAR(15) NOT NULL CHECK (priority IN ('routine', 'urgent', 'stat')),
    order_status VARCHAR(20) NOT NULL CHECK (order_status IN ('pending', 'in_progress', 'completed', 'cancelled')),
    requested_department VARCHAR(100),
    patient_id VARCHAR(15) NOT NULL,
    technician_id INT NOT NULL,
    FOREIGN KEY (patient_id) REFERENCES PATIENT(patient_id) ON DELETE RESTRICT,
    FOREIGN KEY (technician_id) REFERENCES LAB_TECHNICIAN(technician_id) ON DELETE RESTRICT
);

-- 5. טבלת קישור: בדיקות הכלולות בהזמנה (CONTAINS)
-- קשר N:M בין LAB_ORDER ל-LAB_TEST עם מפתח מורכב (Composite PK)
CREATE TABLE CONTAINS (
    order_id VARCHAR(30) NOT NULL,
    test_id VARCHAR(20) NOT NULL,
    test_status VARCHAR(20) NOT NULL CHECK (test_status IN ('pending', 'processing', 'completed', 'cancelled')),
    result_summary TEXT, -- סיכום תוצאות הבדיקה והערכים הקליניים
    PRIMARY KEY (order_id, test_id),
    FOREIGN KEY (order_id) REFERENCES LAB_ORDER(order_id) ON DELETE CASCADE,
    FOREIGN KEY (test_id) REFERENCES LAB_TEST(test_id) ON DELETE RESTRICT
);

-- אינדקסים לשיפור ביצועי שליפות:
CREATE INDEX idx_order_patient ON LAB_ORDER(patient_id);
CREATE INDEX idx_order_technician ON LAB_ORDER(technician_id);
CREATE INDEX idx_contains_test ON CONTAINS(test_id);`;

  const copySql = () => {
    navigator.clipboard.writeText(sqlDDL);
    setCopied(true);
    showToast('קוד ה-SQL DDL הועתק ללוח!', 'info');
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5">
      <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[92vh] flex flex-col overflow-hidden border border-slate-200">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-gradient-to-r from-sky-900 via-sky-800 to-teal-800 text-white">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center text-cyan-300">
              <Database className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl font-bold">סכמת מסד הנתונים והקשרים (ERD)</h2>
              <p className="text-xs text-sky-200">
                מודל ישויות וקשרים מדויק לקורס מסדי נתונים: 5 ישויות, מפתחות ראשיים וזרים
              </p>
            </div>
          </div>
          <button
            onClick={() => setIsSchemaModalOpen(false)}
            className="text-white/80 hover:text-white p-2 rounded-lg hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Subheader / Tabs */}
        <div className="flex items-center justify-between px-6 py-3 border-b border-slate-200 bg-slate-50">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveTab('erd')}
              className={`px-3 py-1.5 text-sm font-medium rounded-lg transition-colors ${
                activeTab === 'erd'
                  ? 'bg-sky-700 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-200'
              }`}
            >
              תרשים קשרים ויזואלי (ERD)
            </button>
            <button
              onClick={() => setActiveTab('entities')}
              className={`px-3 py-1.5 text-sm font-medium rounded-lg transition-colors ${
                activeTab === 'entities'
                  ? 'bg-sky-700 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-200'
              }`}
            >
              פירוט שדות ומפתחות
            </button>
            <button
              onClick={() => setActiveTab('sql')}
              className={`px-3 py-1.5 text-sm font-medium rounded-lg transition-colors ${
                activeTab === 'sql'
                  ? 'bg-sky-700 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-200'
              }`}
            >
              הגדרות טבלאות ב-SQL (DDL)
            </button>
          </div>

          {activeTab === 'sql' && (
            <button
              onClick={copySql}
              className="flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded-md bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 transition-colors"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'הועתק!' : 'העתק SQL'}
            </button>
          )}
        </div>

        {/* Content Area */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1 text-slate-800">
          {activeTab === 'erd' && (
            <div className="space-y-6">
              <div className="p-4 bg-sky-50 rounded-xl border border-sky-100 flex items-start gap-3">
                <Info className="w-5 h-5 text-sky-600 shrink-0 mt-0.5" />
                <p className="text-sm text-sky-900 leading-relaxed">
                  <strong>עקרונות הקשרים במודל:</strong> מטופל (PATIENT) אחד יכול להיות קשור להזמנות מעבדה רבות (1:N). טכנאי מעבדה (LAB_TECHNICIAN) אחד יכול להיות ממונה על הזמנות רבות (1:N). הזמנת מעבדה (LAB_ORDER) כוללת בדיקות רבות, ובדיקה מתוך הקטלוג (LAB_TEST) עשויה להופיע בהזמנות רבות — קשר N:M הממומש באמצעות טבלת הקישור <strong>CONTAINS</strong> עם מפתח ראשי מורכב.
                </p>
              </div>

              {/* Visual Schema Cards Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {/* PATIENT */}
                <div className="border-2 border-sky-200 rounded-xl bg-white shadow-xs overflow-hidden">
                  <div className="bg-sky-600 text-white px-3 py-2 font-bold text-sm flex items-center justify-between">
                    <span>PATIENT (מטופלים)</span>
                    <span className="text-xs bg-sky-700 px-2 py-0.5 rounded font-mono">ישות ראשית</span>
                  </div>
                  <div className="p-3 text-xs space-y-1.5 font-mono">
                    <div className="flex items-center justify-between font-bold text-amber-600 bg-amber-50 px-2 py-1 rounded">
                      <span className="flex items-center gap-1"><Key className="w-3 h-3" /> patient_id</span>
                      <span className="text-[10px] bg-amber-200 text-amber-900 px-1 rounded">PK</span>
                    </div>
                    <div className="text-slate-700 px-2">full_name (VARCHAR)</div>
                    <div className="text-slate-700 px-2">birth_date (DATE)</div>
                    <div className="text-slate-500 px-2">phone (VARCHAR, op)</div>
                    <div className="text-slate-500 px-2">insurance_provider (op)</div>
                  </div>
                  <div className="bg-slate-50 px-3 py-1.5 text-[11px] text-slate-500 border-t border-slate-100 flex items-center gap-1">
                    <Link2 className="w-3 h-3 text-sky-500" />
                    קשר 1:N אל LAB_ORDER
                  </div>
                </div>

                {/* LAB_ORDER */}
                <div className="border-2 border-teal-300 rounded-xl bg-white shadow-xs overflow-hidden md:col-span-1 lg:col-span-1 ring-2 ring-teal-500/20">
                  <div className="bg-teal-700 text-white px-3 py-2 font-bold text-sm flex items-center justify-between">
                    <span>LAB_ORDER (הזמנות)</span>
                    <span className="text-xs bg-teal-800 px-2 py-0.5 rounded font-mono">1:N & N:M</span>
                  </div>
                  <div className="p-3 text-xs space-y-1.5 font-mono">
                    <div className="flex items-center justify-between font-bold text-amber-600 bg-amber-50 px-2 py-1 rounded">
                      <span className="flex items-center gap-1"><Key className="w-3 h-3" /> order_id</span>
                      <span className="text-[10px] bg-amber-200 text-amber-900 px-1 rounded">PK</span>
                    </div>
                    <div className="text-slate-700 px-2">ordered_at (TIMESTAMP)</div>
                    <div className="text-slate-700 px-2">priority (routine/urgent/stat)</div>
                    <div className="text-slate-700 px-2">order_status</div>
                    <div className="text-slate-500 px-2">requested_department (op)</div>
                    <div className="flex items-center justify-between text-blue-600 bg-blue-50 px-2 py-0.5 rounded">
                      <span className="flex items-center gap-1"><Link2 className="w-3 h-3" /> patient_id</span>
                      <span className="text-[10px] bg-blue-200 text-blue-900 px-1 rounded">FK</span>
                    </div>
                    <div className="flex items-center justify-between text-blue-600 bg-blue-50 px-2 py-0.5 rounded">
                      <span className="flex items-center gap-1"><Link2 className="w-3 h-3" /> technician_id</span>
                      <span className="text-[10px] bg-blue-200 text-blue-900 px-1 rounded">FK</span>
                    </div>
                  </div>
                  <div className="bg-slate-50 px-3 py-1.5 text-[11px] text-teal-700 border-t border-slate-100 flex items-center gap-1">
                    <Link2 className="w-3 h-3 text-teal-600" />
                    קשר N:M אל LAB_TEST דרך CONTAINS
                  </div>
                </div>

                {/* LAB_TECHNICIAN */}
                <div className="border-2 border-indigo-200 rounded-xl bg-white shadow-xs overflow-hidden">
                  <div className="bg-indigo-700 text-white px-3 py-2 font-bold text-sm flex items-center justify-between">
                    <span>LAB_TECHNICIAN (טכנאים)</span>
                    <span className="text-xs bg-indigo-800 px-2 py-0.5 rounded font-mono">ישודרת עובדים</span>
                  </div>
                  <div className="p-3 text-xs space-y-1.5 font-mono">
                    <div className="flex items-center justify-between font-bold text-amber-600 bg-amber-50 px-2 py-1 rounded">
                      <span className="flex items-center gap-1"><Key className="w-3 h-3" /> technician_id</span>
                      <span className="text-[10px] bg-amber-200 text-amber-900 px-1 rounded">PK (INT)</span>
                    </div>
                    <div className="text-slate-500 px-2">employee_id (INT, op)</div>
                    <div className="text-slate-700 px-2">full_name (VARCHAR)</div>
                    <div className="text-slate-500 px-2">specialty (op)</div>
                    <div className="text-slate-700 px-2">active (BOOLEAN)</div>
                  </div>
                  <div className="bg-slate-50 px-3 py-1.5 text-[11px] text-slate-500 border-t border-slate-100 flex items-center gap-1">
                    <Link2 className="w-3 h-3 text-indigo-500" />
                    קשר 1:N אל LAB_ORDER
                  </div>
                </div>

                {/* CONTAINS (Junction Table) */}
                <div className="border-2 border-emerald-300 rounded-xl bg-emerald-50/30 shadow-xs overflow-hidden md:col-span-2 lg:col-span-2">
                  <div className="bg-emerald-700 text-white px-3 py-2 font-bold text-sm flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Database className="w-4 h-4 text-emerald-200" />
                      <span>CONTAINS (טבלת קישור להזמנות ובדיקות)</span>
                    </div>
                    <span className="text-xs bg-emerald-900 px-2 py-0.5 rounded font-mono">טבלת קישור N:M</span>
                  </div>
                  <div className="p-3 text-xs space-y-2 font-mono grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between font-bold text-purple-700 bg-purple-50 px-2 py-1 rounded border border-purple-200">
                        <span className="flex items-center gap-1"><Key className="w-3 h-3" /> order_id</span>
                        <span className="text-[10px] bg-purple-200 text-purple-900 px-1 rounded">PK, FK1</span>
                      </div>
                      <div className="flex items-center justify-between font-bold text-purple-700 bg-purple-50 px-2 py-1 rounded border border-purple-200">
                        <span className="flex items-center gap-1"><Key className="w-3 h-3" /> test_id</span>
                        <span className="text-[10px] bg-purple-200 text-purple-900 px-1 rounded">PK, FK2</span>
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <div className="text-slate-700 px-2 py-1 bg-white rounded border border-slate-200">test_status (pending, processing, completed, cancelled)</div>
                      <div className="text-slate-700 px-2 py-1 bg-white rounded border border-slate-200">result_summary (TEXT - תוצאות קליניות)</div>
                    </div>
                  </div>
                  <div className="bg-emerald-100/60 px-3 py-1.5 text-xs text-emerald-900 border-t border-emerald-200">
                    מפתח ראשי מורכב (Composite Primary Key): שילוב של <code>(order_id, test_id)</code> המבטיח שבדיקה מסוימת לא תיכלל פעמיים באותה הזמנה.
                  </div>
                </div>

                {/* LAB_TEST */}
                <div className="border-2 border-cyan-200 rounded-xl bg-white shadow-xs overflow-hidden">
                  <div className="bg-cyan-700 text-white px-3 py-2 font-bold text-sm flex items-center justify-between">
                    <span>LAB_TEST (קטלוג בדיקות)</span>
                    <span className="text-xs bg-cyan-800 px-2 py-0.5 rounded font-mono">קטלוג</span>
                  </div>
                  <div className="p-3 text-xs space-y-1.5 font-mono">
                    <div className="flex items-center justify-between font-bold text-amber-600 bg-amber-50 px-2 py-1 rounded">
                      <span className="flex items-center gap-1"><Key className="w-3 h-3" /> test_id</span>
                      <span className="text-[10px] bg-amber-200 text-amber-900 px-1 rounded">PK</span>
                    </div>
                    <div className="text-slate-700 px-2">test_name (VARCHAR)</div>
                    <div className="text-slate-700 px-2">category (VARCHAR)</div>
                    <div className="text-slate-700 px-2">specimen_type (VARCHAR)</div>
                    <div className="text-slate-500 px-2">standard_price (DECIMAL, op)</div>
                    <div className="text-slate-700 px-2">active (BOOLEAN)</div>
                  </div>
                  <div className="bg-slate-50 px-3 py-1.5 text-[11px] text-slate-500 border-t border-slate-100 flex items-center gap-1">
                    <Link2 className="w-3 h-3 text-cyan-500" />
                    קשר N:M אל LAB_ORDER דרך CONTAINS
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'entities' && (
            <div className="space-y-4">
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <table className="w-full text-right text-xs">
                  <thead className="bg-slate-100 text-slate-700 font-semibold border-b border-slate-200">
                    <tr>
                      <th className="p-3">שם הטבלה</th>
                      <th className="p-3">מפתח ראשי (PK)</th>
                      <th className="p-3">מפתחות זרים (FK)</th>
                      <th className="p-3">שדות אופציונליים</th>
                      <th className="p-3">סוג קשר וייעוד</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    <tr className="hover:bg-slate-50">
                      <td className="p-3 font-bold font-mono text-sky-800">PATIENT</td>
                      <td className="p-3 font-mono font-semibold text-amber-700">patient_id</td>
                      <td className="p-3 text-slate-400">—</td>
                      <td className="p-3 font-mono text-slate-600">phone, insurance_provider</td>
                      <td className="p-3">פרטי מטופלים בבית החולים (1:N מול LAB_ORDER)</td>
                    </tr>
                    <tr className="hover:bg-slate-50">
                      <td className="p-3 font-bold font-mono text-indigo-800">LAB_TECHNICIAN</td>
                      <td className="p-3 font-mono font-semibold text-amber-700">technician_id (INT)</td>
                      <td className="p-3 text-slate-400">—</td>
                      <td className="p-3 font-mono text-slate-600">employee_id (INT), specialty</td>
                      <td className="p-3">עובדי המעבדה האחראיים על ביצוע ופענוח (1:N מול LAB_ORDER)</td>
                    </tr>
                    <tr className="hover:bg-slate-50">
                      <td className="p-3 font-bold font-mono text-teal-800">LAB_ORDER</td>
                      <td className="p-3 font-mono font-semibold text-amber-700">order_id</td>
                      <td className="p-3 font-mono text-blue-700">patient_id, technician_id</td>
                      <td className="p-3 font-mono text-slate-600">requested_department</td>
                      <td className="p-3">הזמנות בדיקות מעבדה (עדיפות, סטטוס, מחלקה מפנה)</td>
                    </tr>
                    <tr className="hover:bg-slate-50">
                      <td className="p-3 font-bold font-mono text-cyan-800">LAB_TEST</td>
                      <td className="p-3 font-mono font-semibold text-amber-700">test_id</td>
                      <td className="p-3 text-slate-400">—</td>
                      <td className="p-3 font-mono text-slate-600">standard_price</td>
                      <td className="p-3">קטלוג הבדיקות הרפואיות הזמינות לביצוע במעבדה</td>
                    </tr>
                    <tr className="hover:bg-slate-50 bg-emerald-50/50">
                      <td className="p-3 font-bold font-mono text-emerald-800">CONTAINS</td>
                      <td className="p-3 font-mono font-semibold text-purple-700">(order_id, test_id)</td>
                      <td className="p-3 font-mono text-blue-700">order_id, test_id</td>
                      <td className="p-3 font-mono text-slate-600">result_summary (text)</td>
                      <td className="p-3 font-medium text-emerald-900">
                        טבלת קישור N:M בין הזמנה לבדיקות, כוללת test_status ו-result_summary
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'sql' && (
            <div className="relative">
              <pre className="p-4 bg-slate-900 text-cyan-300 font-mono text-xs rounded-xl overflow-x-auto leading-relaxed border border-slate-800 max-h-[500px]">
                {sqlDDL}
              </pre>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3 bg-slate-100 border-t border-slate-200 flex items-center justify-between">
          <span className="text-xs text-slate-500">
            הסכמה תואמת לחלוטין את הנחיות מטלת קורס מסדי נתונים.
          </span>
          <button
            onClick={() => setIsSchemaModalOpen(false)}
            className="px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-lg text-sm font-medium transition-colors"
          >
            סגור חלונית
          </button>
        </div>
      </div>
    </div>
  );
};
