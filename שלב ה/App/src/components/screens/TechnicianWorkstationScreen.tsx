import React, { useState, useEffect } from 'react';
import {
  Microscope,
  Stethoscope,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Play,
  FileEdit,
  Save,
  FlaskConical,
  User,
  Building,
  Check,
  ChevronLeft,
  Search,
  Sparkles,
  Info,
} from 'lucide-react';
import { useLabData } from '../../context/LabDataContext';
import {
  LabTechnician,
  LabOrder,
  TestStatus,
  TEST_STATUS_CONFIG,
  PRIORITY_CONFIG,
  ORDER_STATUS_CONFIG,
} from '../../types/database';

interface TechnicianWorkstationScreenProps {
  initialOrderId?: string | null;
  initialTechnicianId?: number | string | null;
  onClearInitialOrder?: () => void;
  onManageInCrud?: (table: 'technicians' | 'orders' | 'contains', key: Record<string, number>) => void;
}

export const TechnicianWorkstationScreen: React.FC<TechnicianWorkstationScreenProps> = ({
  initialOrderId,
  initialTechnicianId,
  onClearInitialOrder,
  onManageInCrud,
}) => {
  const {
    technicians,
    orders,
    getTechnicianOrders,
    getOrderTests,
    getPatient,
    updateContainsResult,
    updateOrderStatus,
    showToast,
    readOnly,
  } = useLabData();

  // Selected technician ID (INT, e.g. 101)
  const [selectedTechId, setSelectedTechId] = useState<number>(() => {
    if (initialTechnicianId) return Number(initialTechnicianId);
    const activeTech = technicians.find((t) => t.active);
    return activeTech ? activeTech.technician_id : (technicians[0]?.technician_id ?? 101);
  });

  // Selected order to inspect/execute
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(initialOrderId || null);

  // Local editing drafts for test results: key `${order_id}_${test_id}`
  const [resultDrafts, setResultDrafts] = useState<Record<string, string>>({});
  const [statusDrafts, setStatusDrafts] = useState<Record<string, TestStatus>>({});

  useEffect(() => {
    if (initialOrderId) {
      setSelectedOrderId(initialOrderId);
      if (initialTechnicianId) setSelectedTechId(Number(initialTechnicianId));
      if (onClearInitialOrder) onClearInitialOrder();
    }
  }, [initialOrderId, initialTechnicianId]);

  const selectedTechnician = technicians.find((t) => Number(t.technician_id) === Number(selectedTechId));
  const techOrders = selectedTechId ? getTechnicianOrders(selectedTechId) : [];

  // When selectedOrderId changes, initialize drafts from current CONTAINS records
  useEffect(() => {
    if (selectedOrderId) {
      const orderTests = getOrderTests(selectedOrderId);
      const initialResults: Record<string, string> = {};
      const initialStatuses: Record<string, TestStatus> = {};

      orderTests.forEach((t) => {
        const key = `${t.order_id}_${t.test_id}`;
        initialResults[key] = t.result_summary || '';
        initialStatuses[key] = t.test_status;
      });

      setResultDrafts(initialResults);
      setStatusDrafts(initialStatuses);
    }
  }, [selectedOrderId]);

  // Selected order details
  const activeOrder = orders.find((o) => o.order_id === selectedOrderId);
  const activePatient = activeOrder ? getPatient(activeOrder.patient_id) : undefined;
  const activeOrderTests = selectedOrderId ? getOrderTests(selectedOrderId) : [];

  const completedCount = activeOrderTests.filter((t) => t.test_status === 'completed').length;
  const totalCount = activeOrderTests.length;
  const progressPercent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  // Handle single test save
  const handleSaveTest = async (testId: string) => {
    if (!selectedOrderId) return;
    const key = `${selectedOrderId}_${testId}`;
    const newStatus = statusDrafts[key] || 'completed';
    const newResult = resultDrafts[key] || '';

    await updateContainsResult(selectedOrderId, testId, newStatus, newResult);
  };

  // Quick preset insert
  const applyPreset = (testId: string, text: string, autoStatus: TestStatus = 'completed') => {
    if (!selectedOrderId) return;
    const key = `${selectedOrderId}_${testId}`;
    setResultDrafts((prev) => ({ ...prev, [key]: text }));
    setStatusDrafts((prev) => ({ ...prev, [key]: autoStatus }));
  };

  return (
    <div className="space-y-6">
      {/* Top Page Header */}
      <div>
        <h2 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
          <Microscope className="w-6 h-6 text-sky-600" />
          ניהול עובדי מעבדה וביצוע בדיקות (LAB_TECHNICIAN & CONTAINS)
        </h2>
        <p className="text-sm text-slate-500 mt-1">
          עמדת עבודה לטכנאי מעבדה: צפייה בהזמנות משויכות, ביצוע אנליזה והזנת תוצאות רפואיות
        </p>
      </div>

      {/* Main Grid: Technicians sidebar & Workstation */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Technicians List (Column 1 - 4 cols on lg) */}
        <div className="lg:col-span-4 bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
          <div className="p-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Stethoscope className="w-4 h-4 text-sky-600" />
              <h3 className="font-bold text-slate-800 text-sm">צוות עובדי המעבדה</h3>
            </div>
            <span className="text-xs bg-sky-100 text-sky-800 px-2 py-0.5 rounded-full font-medium">
              {technicians.length} טכנאים
            </span>
          </div>

          <div className="divide-y divide-slate-100 max-h-[500px] overflow-y-auto">
            {technicians.map((tech) => {
              const assignedOrders = getTechnicianOrders(tech.technician_id);
              const activeTechOrders = assignedOrders.filter(
                (o) => o.order_status !== 'completed' && o.order_status !== 'cancelled'
              );
              const isSelected = selectedTechId === tech.technician_id;

              return (
                <div
                  key={tech.technician_id}
                  onClick={() => {
                    setSelectedTechId(tech.technician_id);
                    // auto select first order if tech changes
                    const firstOrder = assignedOrders[0];
                    setSelectedOrderId(firstOrder ? firstOrder.order_id : null);
                  }}
                  className={`p-3.5 cursor-pointer transition-all ${
                    isSelected
                      ? 'bg-sky-50/90 border-r-4 border-r-sky-600'
                      : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-sm text-slate-800">{tech.full_name}</span>
                        {tech.active ? (
                          <span className="w-2 h-2 rounded-full bg-emerald-500" title="פעיל" />
                        ) : (
                          <span className="w-2 h-2 rounded-full bg-slate-300" title="לא פעיל" />
                        )}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">{tech.specialty || 'מעבדה'}</div>
                      <div className="text-[11px] font-mono text-slate-500 mt-1 flex items-center gap-2">
                        <span className="bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded border border-slate-200">
                          מזהה (PK): {tech.technician_id}
                        </span>
                        {tech.employee_id && (
                          <span className="text-slate-500">
                            עובד: {tech.employee_id}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="text-left shrink-0">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-full text-xs font-semibold ${
                          activeTechOrders.length > 0
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {assignedOrders.length} הזמנות
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Workstation Area (Column 2 - 8 cols on lg) */}
        <div className="lg:col-span-8 space-y-6">
          {/* Assigned Orders Selector for this Technician */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-2xs p-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
              <div>
                <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2">
                  <span>הזמנות המשויכות לטכנאי/ת:</span>
                  <span className="text-sky-700 font-extrabold">
                    {selectedTechnician?.full_name}
                  </span>
                </h3>
                <p className="text-xs text-slate-500">
                  קשר 1:N מ-LAB_TECHNICIAN ל-LAB_ORDER ({techOrders.length} הזמנות סה״כ)
                </p>
              </div>

              {selectedTechnician && !selectedTechnician.active && (
                <span className="text-xs bg-rose-50 text-rose-700 border border-rose-200 px-2.5 py-1 rounded-lg font-medium">
                  טכנאי זה מסומן כלא פעיל (Active = False)
                </span>
              )}
            </div>

            {techOrders.length === 0 ? (
              <div className="text-center py-8 bg-slate-50 rounded-lg border border-dashed border-slate-200 text-slate-500 text-xs">
                אין הזמנות מעבדה משויכות לטכנאי זה.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {techOrders.map((ord) => {
                  const pt = getPatient(ord.patient_id);
                  const isOrdSelected = selectedOrderId === ord.order_id;
                  const pConfig = PRIORITY_CONFIG[ord.priority];
                  const sConfig = ORDER_STATUS_CONFIG[ord.order_status];
                  const testsCount = getOrderTests(ord.order_id).length;

                  return (
                    <div
                      key={ord.order_id}
                      onClick={() => setSelectedOrderId(ord.order_id)}
                      className={`p-3 rounded-xl border cursor-pointer transition-all ${
                        isOrdSelected
                          ? 'border-teal-500 bg-teal-50/50 ring-2 ring-teal-500/20 shadow-xs'
                          : 'border-slate-200 hover:border-slate-300 bg-white'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="font-mono font-bold text-xs text-sky-800">
                          {ord.order_id}
                        </span>
                        <div className="flex items-center gap-1">
                          <span
                            className={`text-[10px] px-2 py-0.5 rounded-full border ${pConfig.badge}`}
                          >
                            {pConfig.label}
                          </span>
                          <span
                            className={`text-[10px] px-2 py-0.5 rounded-full border ${sConfig.bg}`}
                          >
                            {sConfig.label}
                          </span>
                        </div>
                      </div>

                      <div className="text-xs font-semibold text-slate-800">
                        {pt ? pt.full_name : ord.patient_id}
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-slate-500 mt-1.5 pt-1.5 border-t border-slate-100">
                        <span>{ord.requested_department || 'כללי'}</span>
                        <span className="font-medium text-teal-700">{testsCount} בדיקות (CONTAINS)</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Test Execution Panel for Selected Order */}
          {activeOrder ? (
            <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
              {/* Order Execution Header */}
              <div className="p-4 sm:p-5 bg-gradient-to-r from-sky-700 via-teal-700 to-emerald-700 text-white">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs uppercase bg-white/20 px-2 py-0.5 rounded-md font-mono">
                        {activeOrder.order_id}
                      </span>
                      <h3 className="text-lg font-bold">
                        ביצוע בדיקות והזנת תוצאות מעבדה
                      </h3>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-xs text-sky-100 mt-1.5">
                      <span>
                        מטופל: <strong>{activePatient?.full_name}</strong> (מזהה מטופל: {activeOrder.patient_id})
                      </span>
                      <span>•</span>
                      <span>מחלקה: {activeOrder.requested_department || 'כללי'}</span>
                      <span>•</span>
                      <span>עדיפות: {PRIORITY_CONFIG[activeOrder.priority].label}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-xs text-white/90">סטטוס הזמנה כולל:</span>
                    <select
                      disabled={readOnly}
                      value={activeOrder.order_status}
                      onChange={(e) => { void updateOrderStatus(activeOrder.order_id, e.target.value as any); }}
                      className="text-xs font-bold bg-white text-slate-800 rounded-lg px-2.5 py-1.5 shadow-xs focus:outline-none"
                    >
                      <option value="pending">ממתינה לדגימה</option>
                      <option value="in_progress">בביצוע במעבדה</option>
                      <option value="completed">הושלמה בהצלחה</option>
                      <option value="cancelled">בוטלה</option>
                    </select>
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="mt-4 pt-3 border-t border-white/20">
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span>התקדמות בדיקות ההזמנה:</span>
                    <span className="font-bold">
                      {completedCount} מתוך {totalCount} בדיקות הושלמו ({progressPercent}%)
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-black/20 overflow-hidden">
                    <div
                      className="h-full bg-emerald-400 transition-all duration-300 rounded-full"
                      style={{ width: `${progressPercent}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* List of Contained Tests with Result Editors */}
              <div className="p-4 sm:p-6 space-y-5">
                <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                  <h4 className="font-bold text-slate-800 text-sm flex items-center gap-2">
                    <FlaskConical className="w-4 h-4 text-teal-600" />
                    בדיקות להזנת תוצאה (טבלת CONTAINS)
                  </h4>
                  <span className="text-xs text-slate-500">
                    עדכון שדות: <code>test_status</code> ו-<code>result_summary</code>
                  </span>
                </div>

                {activeOrderTests.map((ot) => {
                  const key = `${ot.order_id}_${ot.test_id}`;
                  const currentStatus = statusDrafts[key] ?? ot.test_status;
                  const currentResult = resultDrafts[key] ?? ot.result_summary;
                  const isSavedMatching =
                    currentStatus === ot.test_status && currentResult === ot.result_summary;

                  return (
                    <div
                      key={key}
                      className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 hover:bg-white hover:border-slate-300 transition-all shadow-2xs space-y-3"
                    >
                      {/* Test Title & Specimen */}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-bold bg-sky-100 text-sky-800 px-2 py-0.5 rounded">
                              {ot.test_id}
                            </span>
                            <span className="font-bold text-slate-800 text-sm">
                              {ot.test?.test_name || ot.test_id}
                            </span>
                          </div>
                          <div className="text-xs text-slate-500 mt-0.5">
                            קטגוריה: {ot.test?.category} | סוג דגימה: {ot.test?.specimen_type}
                          </div>
                        </div>

                        {/* Status Radio / Buttons */}
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs text-slate-500 ml-1">סטטוס:</span>
                          {(['pending', 'processing', 'completed', 'cancelled'] as TestStatus[]).map(
                            (st) => {
                              const cfg = TEST_STATUS_CONFIG[st];
                              const isChecked = currentStatus === st;
                              return (
                                <button
                                  key={st}
                                  disabled={readOnly}
                                  type="button"
                                  onClick={() =>
                                    setStatusDrafts((prev) => ({ ...prev, [key]: st }))
                                  }
                                  className={`px-2.5 py-1 text-xs rounded-lg font-medium transition-all ${
                                    isChecked
                                      ? 'bg-sky-600 text-white shadow-2xs'
                                      : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                                  }`}
                                >
                                  {cfg.label}
                                </button>
                              );
                            }
                          )}
                        </div>
                      </div>

                      {/* Result Text Area */}
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="text-xs font-semibold text-slate-700">
                            סיכום תוצאות וערכים (result_summary):
                          </label>

                          {/* Quick clinical templates */}
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-[10px] text-slate-600">תבניות מהירות:</span>
                            <button
                              type="button"
                              disabled={readOnly}
                              onClick={() => applyPreset(ot.test_id, 'בדיקה תקינה, כל הערכים בטווח הנורמה.')}
                              className="text-[10px] bg-white border border-slate-200 hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-200 px-2 py-0.5 rounded transition-colors text-slate-600"
                            >
                              תקין בנורמה
                            </button>
                            <button
                              type="button"
                              disabled={readOnly}
                              onClick={() => applyPreset(ot.test_id, 'ערכים חריגים מחוץ לנורמה - הועברה התרעה לרופא המטפל.')}
                              className="text-[10px] bg-white border border-slate-200 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 px-2 py-0.5 rounded transition-colors text-slate-600"
                            >
                              חריג / התרעה
                            </button>
                            <button
                              type="button"
                              disabled={readOnly}
                              onClick={() => applyPreset(ot.test_id, 'ערכים גבוליים, מומלצת בדיקה חוזרת בעוד 48 שעות.')}
                              className="text-[10px] bg-white border border-slate-200 hover:bg-amber-50 hover:text-amber-700 hover:border-amber-200 px-2 py-0.5 rounded transition-colors text-slate-600"
                            >
                              גבולי
                            </button>
                          </div>
                        </div>

                        <textarea
                          rows={2}
                          readOnly={readOnly}
                          value={currentResult}
                          onChange={(e) =>
                            setResultDrafts((prev) => ({ ...prev, [key]: e.target.value }))
                          }
                          placeholder="הזן ערכים מספריים, ממצאים או סיכום פענוח המעבדה..."
                          className="w-full p-2.5 border border-slate-300 rounded-lg text-xs font-mono focus:ring-2 focus:ring-sky-500 focus:outline-none bg-white text-slate-800"
                        />
                      </div>

                      {/* Action Bar per test */}
                      <div className="flex items-center justify-between pt-1">
                        <span className="text-[11px] text-slate-600">
                          {isSavedMatching ? (
                            <span className="inline-flex items-center gap-1 text-emerald-600 font-medium">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              התוצאה שמורה במסד הנתונים
                            </span>
                          ) : (
                            <span className="text-amber-600 font-medium">
                              ישנם שינויים שלא נשמרו עדיין
                            </span>
                          )}
                        </span>

                        <div className="flex items-center gap-2">
                          {onManageInCrud && (
                            <button
                              type="button"
                              onClick={() => onManageInCrud('contains', { order_id: Number(ot.order_id), test_id: Number(ot.test_id) })}
                              className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-medium transition-colors"
                            >
                              עריכה ב-CRUD
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={readOnly}
                            onClick={() => { void handleSaveTest(ot.test_id); }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-teal-600 hover:bg-teal-700 text-white rounded-lg text-xs font-medium shadow-xs transition-colors"
                          >
                            <Save className="w-3.5 h-3.5" />
                            <span>שמור תוצאת בדיקה זו</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="bg-white rounded-xl border border-slate-200 p-12 text-center text-slate-500 space-y-2">
              <Microscope className="w-10 h-10 text-slate-300 mx-auto" />
              <div className="text-sm font-semibold text-slate-700">לא נבחרה הזמנת מעבדה</div>
              <p className="text-xs text-slate-600">
                בחר הזמנה מרשימת ההזמנות של הטכנאי/ת למעלה על מנת לצפות בבדיקות, לעדכן סטטוס ולהזין תוצאות
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
