import React, { useState } from 'react';
import { Pagination, usePagination } from '../common/Pagination';
import {
  FlaskConical,
  Search,
  Plus,
  Edit2,
  CheckCircle2,
  XCircle,
  Tag,
  DollarSign,
  Activity,
  Layers,
  X,
  AlertCircle,
  FileCheck,
} from 'lucide-react';
import { useLabData } from '../../context/LabDataContext';
import { LabTest } from '../../types/database';

interface TestCatalogScreenProps {
  onManageInCrud?: (testId: string) => void;
}

export const TestCatalogScreen: React.FC<TestCatalogScreenProps> = ({ onManageInCrud }) => {
  const { tests, addTest, updateTest, getTestOrdersCount, readOnly } = useLabData();
  const [submitting, setSubmitting] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTest, setEditingTest] = useState<LabTest | null>(null);
  const [formData, setFormData] = useState<Partial<LabTest>>({
    test_id: '',
    test_name: '',
    category: 'ביוכימיה',
    specimen_type: '',
    standard_price: 100,
    active: true,
  });
  const [formError, setFormError] = useState<string | null>(null);

  // Extract unique categories
  const categories = Array.from(new Set(tests.map((t) => t.category)));

  // Filtered tests
  const filteredTests = tests.filter((t) => {
    const q = searchQuery.toLowerCase().trim();
    const matchesSearch =
      t.test_id.toLowerCase().includes(q) ||
      t.test_name.toLowerCase().includes(q) ||
      t.category.toLowerCase().includes(q) ||
      t.specimen_type.toLowerCase().includes(q);

    const matchesCategory = selectedCategory === 'all' || t.category === selectedCategory;

    const matchesStatus =
      statusFilter === 'all' ||
      (statusFilter === 'active' && t.active) ||
      (statusFilter === 'inactive' && !t.active);

    return matchesSearch && matchesCategory && matchesStatus;
  });

  const page = usePagination(filteredTests, searchQuery + '|' + selectedCategory + '|' + statusFilter);

  const handleOpenAddModal = () => {
    setEditingTest(null);
    const highest = tests.reduce((max, t) => {
      const n = Number(t.test_id);
      return Number.isInteger(n) && n > max ? n : max;
    }, 0);
    setFormData({
      test_id: String(highest + 1),
      test_name: '',
      category: 'Hematology',
      specimen_type: 'Blood',
      standard_price: 120,
      active: true,
    });
    setFormError(null);
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (test: LabTest) => {
    setEditingTest(test);
    setFormData({ ...test });
    setFormError(null);
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setFormError(null);

    if (!formData.test_id?.trim() || !/^\d+$/.test(formData.test_id.trim())) {
      setFormError('חובה להזין קוד בדיקה מספרי (test_id PK)');
      return;
    }
    if (!formData.test_name?.trim()) {
      setFormError('חובה להזין שם בדיקה');
      return;
    }
    if (!formData.category?.trim()) {
      setFormError('חובה לבחור או להזין קטגוריה');
      return;
    }
    if (!formData.specimen_type?.trim()) {
      setFormError('חובה לציין סוג דגימה נדרש');
      return;
    }

    const testPayload: LabTest = {
      test_id: formData.test_id.trim(),
      test_name: formData.test_name.trim(),
      category: formData.category.trim(),
      specimen_type: formData.specimen_type.trim(),
      standard_price: formData.standard_price !== undefined ? Number(formData.standard_price) : undefined,
      active: formData.active ?? true,
    };

    setSubmitting(true);
    try {
      const ok = editingTest ? await updateTest(testPayload) : await addTest(testPayload);
      if (ok) {
        setIsModalOpen(false);
      } else {
        setFormError('שמירת הבדיקה נכשלה במסד הנתונים (בדוק מפתח כפול או אילוצים)');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const activeCount = tests.filter((t) => t.active).length;
  const avgPrice = Math.round(
    tests.reduce((acc, t) => acc + (t.standard_price || 0), 0) / (tests.length || 1)
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
            <FlaskConical className="w-6 h-6 text-sky-600" />
            קטלוג בדיקות מעבדה (LAB_TEST)
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            מאגר סוגי הבדיקות הרפואיות, קטגוריות קליניות, סוגי דגימות ומחירון
          </p>
        </div>

        <button
          disabled={readOnly}
          title={readOnly ? 'פעולות כתיבה במסך ניהול נתוני מעבדה' : undefined}
          onClick={handleOpenAddModal}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-sky-600 hover:bg-sky-700 text-white rounded-xl font-medium shadow-sm transition-colors text-sm shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>הוספת בדיקה לקטלוג</span>
        </button>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
          <div className="text-xs font-medium text-slate-500">סה״כ סוגי בדיקות</div>
          <div className="text-2xl font-bold text-slate-800 mt-1">{tests.length}</div>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
          <div className="text-xs font-medium text-slate-500">בדיקות פעילות בקטלוג</div>
          <div className="text-2xl font-bold text-emerald-600 mt-1">{activeCount}</div>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
          <div className="text-xs font-medium text-slate-500">קטגוריות מעבדה</div>
          <div className="text-2xl font-bold text-teal-600 mt-1">{categories.length}</div>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
          <div className="text-xs font-medium text-slate-500">מחיר ממוצע לבדיקה</div>
          <div className="text-2xl font-bold text-indigo-600 mt-1">₪{avgPrice}</div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs space-y-3">
        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="חיפוש בדיקה לפי שם, קוד (test_id), סוג דגימה או קטגוריה..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pr-10 pl-4 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500 shrink-0">סטטוס:</span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="px-3 py-2 border border-slate-200 rounded-lg text-xs sm:text-sm bg-white focus:outline-none focus:ring-2 focus:ring-sky-500 text-slate-700"
            >
              <option value="all">הכל (פעילות ולא פעילות)</option>
              <option value="active">פעילות בלבד</option>
              <option value="inactive">לא פעילות</option>
            </select>
          </div>
        </div>

        {/* Category Pills */}
        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100">
          <span className="text-xs font-semibold text-slate-500 ml-1">קטגוריה:</span>
          <button
            onClick={() => setSelectedCategory('all')}
            className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
              selectedCategory === 'all'
                ? 'bg-sky-600 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            כל הקטגוריות ({tests.length})
          </button>
          {categories.map((cat) => {
            const count = tests.filter((t) => t.category === cat).length;
            return (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                  selectedCategory === cat
                    ? 'bg-sky-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {cat} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {/* Tests Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-right text-sm">
            <thead className="bg-slate-50 text-slate-700 text-xs font-semibold uppercase border-b border-slate-200">
              <tr>
                <th className="py-3.5 px-4">קוד בדיקה (PK)</th>
                <th className="py-3.5 px-4">שם הבדיקה</th>
                <th className="py-3.5 px-4">קטגוריה</th>
                <th className="py-3.5 px-4">סוג דגימה נדרש</th>
                <th className="py-3.5 px-4">מחיר תקני</th>
                <th className="py-3.5 px-4">פעילה במעבדה</th>
                <th className="py-3.5 px-4 text-center">שימוש בהזמנות (CONTAINS)</th>
                <th className="py-3.5 px-4 text-center">פעולות</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredTests.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center py-10 text-slate-400 text-sm">
                    לא נמצאו בדיקות מעבדה בקטלוג לפי הסינון המבוקש.
                  </td>
                </tr>
              ) : (
                page.rows.map((test) => {
                  const ordersCount = getTestOrdersCount(test.test_id);

                  return (
                    <tr key={test.test_id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-4 font-mono font-bold text-sky-800">
                        <span className="bg-sky-50 border border-sky-100 px-2 py-0.5 rounded text-xs">
                          {test.test_id}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-medium text-slate-900">
                        {test.test_name}
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200">
                          {test.category}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600">
                        {test.specimen_type}
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-slate-700 text-xs">
                        {test.standard_price !== undefined ? (
                          `₪${test.standard_price.toLocaleString()}`
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        {test.active ? (
                          <span className="inline-flex items-center gap-1 text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full font-medium">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                            פעיל
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs text-slate-500 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-full font-medium">
                            <XCircle className="w-3.5 h-3.5 text-slate-400" />
                            מושבת
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <span className="text-xs font-medium px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                          {ordersCount} הזמנות
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            disabled={readOnly}
                            onClick={() => handleOpenEditModal(test)}
                            className="px-2.5 py-1 text-xs font-medium text-sky-700 bg-sky-50 hover:bg-sky-100 rounded-md transition-colors inline-flex items-center gap-1"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                            <span>עריכת פרטים</span>
                          </button>
                          {onManageInCrud && (
                            <button
                              onClick={() => onManageInCrud(test.test_id)}
                              className="px-2 py-1 text-xs font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors"
                              title="טעינה ב-CRUD למחיקה או עריכה"
                            >
                              CRUD
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <Pagination {...page} />
      </div>

      {/* Add / Edit Test Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-2xs flex items-center justify-center p-3 sm:p-5">
          <div className="bg-white rounded-2xl shadow-xl max-w-lg w-full overflow-hidden border border-slate-200 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between px-6 py-4 bg-sky-600 text-white">
              <div className="flex items-center gap-2">
                <FlaskConical className="w-5 h-5" />
                <h3 className="font-bold text-base">
                  {editingTest ? 'עריכת פרטי בדיקה בקטלוג' : 'הוספת סוג בדיקה חדש (LAB_TEST)'}
                </h3>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-white/80 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4 text-right">
              {formError && (
                <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  קוד בדיקה <span className="text-rose-500">* (test_id PK)</span>
                </label>
                <input
                  type="text"
                  value={formData.test_id || ''}
                  onChange={(e) => setFormData({ ...formData, test_id: e.target.value })}
                  disabled={!!editingTest}
                  placeholder="לדוגמה: TEST-FERRITIN"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono focus:ring-2 focus:ring-sky-500 focus:outline-none disabled:bg-slate-100 disabled:text-slate-500 uppercase"
                  required
                />
                {editingTest && (
                  <span className="text-[11px] text-slate-400">
                    מפתח ראשי אינו ניתן לשינוי לאחר יצירה לשמירה על שלמות טבלת CONTAINS
                  </span>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  שם הבדיקה המלא <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={formData.test_name || ''}
                  onChange={(e) => setFormData({ ...formData, test_name: e.target.value })}
                  placeholder="לדוגמה: פריטין בסרום (Serum Ferritin)"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-sky-500 focus:outline-none"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    קטגוריה קלינית <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={formData.category || ''}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    placeholder="המטולוגיה / ביוכימיה / אימונולוגיה"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-sky-500 focus:outline-none"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    מחיר סטנדרטי (ש״ח, אופציונלי)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="5"
                    value={formData.standard_price ?? ''}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        standard_price: e.target.value ? Number(e.target.value) : undefined,
                      })
                    }
                    placeholder="120"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-sky-500 focus:outline-none font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  סוג דגימה נדרש <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={formData.specimen_type || ''}
                  onChange={(e) => setFormData({ ...formData, specimen_type: e.target.value })}
                  placeholder="לדוגמה: סרום דם (מבחנת ג׳ל צהובה) / שתן / נוזל מוח שדרה"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-sky-500 focus:outline-none"
                  required
                />
              </div>

              <div className="pt-2 flex items-center gap-2">
                <input
                  type="checkbox"
                  id="test-active"
                  checked={formData.active ?? true}
                  onChange={(e) => setFormData({ ...formData, active: e.target.checked })}
                  className="w-4 h-4 text-sky-600 rounded border-slate-300 focus:ring-sky-500"
                />
                <label htmlFor="test-active" className="text-xs font-medium text-slate-700 cursor-pointer">
                  הבדיקה פעילה וזמינה להזמנה במערכת
                </label>
              </div>

              <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 border border-slate-300 rounded-lg text-sm text-slate-700 hover:bg-slate-50 transition-colors"
                >
                  ביטול
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-sky-600 hover:bg-sky-700 text-white rounded-lg text-sm font-medium shadow-sm transition-colors"
                >
                  {editingTest ? 'שמור שינויים' : 'הוסף בדיקה לקטלוג'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
