import React, { useState, useEffect } from 'react';
import { Pagination, usePagination } from '../common/Pagination';
import {
  ClipboardList,
  Search,
  Plus,
  Filter,
  Eye,
  AlertOctagon,
  Clock,
  User,
  FlaskConical,
  CheckCircle2,
  X,
  Stethoscope,
  Building,
  Check,
  ChevronRight,
} from 'lucide-react';
import { useLabData } from '../../context/LabDataContext';
import {
  LabOrder,
  OrderPriority,
  OrderStatus,
  PRIORITY_CONFIG,
  ORDER_STATUS_CONFIG,
  TEST_STATUS_CONFIG,
} from '../../types/database';

interface OrdersScreenProps {
  initialPatientId?: string | null;
  onClearInitialPatient?: () => void;
  onNavigateToWorkstationWithOrder?: (orderId: string, technicianId: number) => void;
  onManageInCrud?: (orderId: string) => void;
}

export const OrdersScreen: React.FC<OrdersScreenProps> = ({
  initialPatientId,
  onClearInitialPatient,
  onNavigateToWorkstationWithOrder,
  onManageInCrud,
}) => {
  const {
    orders,
    patients,
    technicians,
    tests,
    addOrder,
    getOrderTests,
    getPatient,
    getTechnician,
    updateOrderStatus,
    readOnly,
  } = useLabData();

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [priorityFilter, setPriorityFilter] = useState<string>('all');
  const [selectedOrder, setSelectedOrder] = useState<LabOrder | null>(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

  // New Order Form state
  const [newOrderId, setNewOrderId] = useState('');
  const [selectedPatientId, setSelectedPatientId] = useState('');
  const [selectedTechId, setSelectedTechId] = useState<number | ''>('');
  const [priority, setPriority] = useState<OrderPriority>('routine');
  const [department, setDepartment] = useState('מלר״ד (מיון)');
  const [selectedTestIds, setSelectedTestIds] = useState<string[]>([]);
  const [patientPickerQuery, setPatientPickerQuery] = useState('');
  const [testPickerQuery, setTestPickerQuery] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Generate next numeric order ID compatible with PostgreSQL INT PK
  const generateNextOrderId = () => {
    const highestNum = orders.reduce((max, o) => {
      const n = Number(o.order_id);
      return Number.isInteger(n) && n > max ? n : max;
    }, 0);
    return String(highestNum + 1);
  };

  // Open modal if initialPatientId passed
  useEffect(() => {
    if (initialPatientId && !readOnly) {
      setSelectedPatientId(initialPatientId);
      setNewOrderId(generateNextOrderId());
      const activeTech = technicians.find((t) => t.active);
      setSelectedTechId(activeTech?.technician_id ?? technicians[0]?.technician_id ?? '');
      setSelectedTestIds(tests[0] ? [tests[0].test_id] : []);
      setIsCreateModalOpen(true);
      if (onClearInitialPatient) onClearInitialPatient();
    }
  }, [initialPatientId]);

  const handleOpenCreateModal = () => {
    setNewOrderId(generateNextOrderId());
    setSelectedPatientId(patients[0]?.patient_id || '');
    const activeTech = technicians.find((t) => t.active);
    setSelectedTechId(activeTech?.technician_id ?? technicians[0]?.technician_id ?? '');
    setPriority('routine');
    setDepartment('מלר״ד (מיון)');
    const firstActiveTest = tests.find((t) => t.active) ?? tests[0];
    setSelectedTestIds(firstActiveTest ? [firstActiveTest.test_id] : []);
    setPatientPickerQuery('');
    setTestPickerQuery('');
    setFormError(null);
    setIsCreateModalOpen(true);
  };

  const toggleTestSelection = (testId: string) => {
    setSelectedTestIds((prev) =>
      prev.includes(testId) ? prev.filter((id) => id !== testId) : [...prev, testId]
    );
  };

  const handleCreateOrderSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setFormError(null);

    if (!newOrderId.trim() || !/^\d+$/.test(newOrderId.trim())) {
      setFormError('חובה לציין מזהה הזמנה מספרי (order_id PK)');
      return;
    }
    if (!selectedPatientId) {
      setFormError('חובה לבחור מטופל (patient_id FK)');
      return;
    }
    if (!selectedTechId) {
      setFormError('חובה לבחור טכנאי מעבדה (technician_id FK)');
      return;
    }
    if (selectedTestIds.length === 0) {
      setFormError('חובה לבחור לפחות בדיקה אחת להזמנה מתוך קטלוג LAB_TEST (טבלת CONTAINS)');
      return;
    }

    const now = new Date();
    const dateStr = now.toISOString();

    const newOrder: LabOrder = {
      order_id: newOrderId.trim(),
      ordered_at: dateStr,
      priority,
      order_status: 'pending',
      requested_department: department.trim() || undefined,
      patient_id: selectedPatientId,
      technician_id: Number(selectedTechId),
    };

    setSubmitting(true);
    try {
      const success = await addOrder(newOrder, selectedTestIds);
      if (success) {
        setIsCreateModalOpen(false);
        setSelectedOrder(newOrder);
      } else {
        setFormError('יצירת ההזמנה נכשלה במסד הנתונים (בדוק מפתח כפול או אילוצים)');
      }
    } finally {
      setSubmitting(false);
    }
  };

  // Filtered orders
  const filteredOrders = orders.filter((order) => {
    const patient = getPatient(order.patient_id);
    const tech = getTechnician(order.technician_id);
    const query = searchQuery.toLowerCase().trim();

    const matchesQuery =
      order.order_id.toLowerCase().includes(query) ||
      (order.requested_department && order.requested_department.toLowerCase().includes(query)) ||
      (patient && patient.full_name.toLowerCase().includes(query)) ||
      (patient && patient.patient_id.includes(query)) ||
      (tech && tech.full_name.toLowerCase().includes(query));

    const matchesStatus = statusFilter === 'all' || order.order_status === statusFilter;
    const matchesPriority = priorityFilter === 'all' || order.priority === priorityFilter;

    return matchesQuery && matchesStatus && matchesPriority;
  });

  const page = usePagination(filteredOrders, searchQuery + '|' + statusFilter + '|' + priorityFilter);

  const activeOrdersCount = orders.filter(
    (o) => o.order_status !== 'completed' && o.order_status !== 'cancelled'
  ).length;

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
            <ClipboardList className="w-6 h-6 text-sky-600" />
            ניהול הזמנות מעבדה (LAB_ORDER & CONTAINS)
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            מעקב אחר הזמנות, סטטוסים, עדיפויות ובדיקות הכלולות בכל הזמנה
          </p>
        </div>

        <button
          disabled={readOnly}
          title={readOnly ? 'פעולות כתיבה במסך ניהול נתוני מעבדה' : undefined}
          onClick={handleOpenCreateModal}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-sky-600 hover:bg-sky-700 text-white rounded-xl font-medium shadow-sm transition-colors text-sm shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>פתיחת הזמנה חדשה</span>
        </button>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
          <div className="text-xs font-medium text-slate-500">סה״כ הזמנות</div>
          <div className="text-2xl font-bold text-slate-800 mt-1">{orders.length}</div>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
          <div className="text-xs font-medium text-slate-500">הזמנות פתוחות / בביצוע</div>
          <div className="text-2xl font-bold text-amber-600 mt-1">{activeOrdersCount}</div>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
          <div className="text-xs font-medium text-slate-500">הזמנות חירום STAT</div>
          <div className="text-2xl font-bold text-rose-600 mt-1">
            {orders.filter((o) => o.priority === 'stat' && o.order_status !== 'completed').length}
          </div>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
          <div className="text-xs font-medium text-slate-500">הזמנות שהושלמו</div>
          <div className="text-2xl font-bold text-emerald-600 mt-1">
            {orders.filter((o) => o.order_status === 'completed').length}
          </div>
        </div>
      </div>

      {/* Filters and Search Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="חיפוש לפי מספר הזמנה, שם מטופל, מזהה מטופל, מחלקה או טכנאי..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pr-10 pl-4 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Status filter */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 border border-slate-200 rounded-lg text-xs sm:text-sm bg-white focus:outline-none focus:ring-2 focus:ring-sky-500 text-slate-700"
          >
            <option value="all">כל הסטטוסים</option>
            <option value="pending">ממתינה לדגימה</option>
            <option value="in_progress">בביצוע במעבדה</option>
            <option value="completed">הושלמה</option>
            <option value="cancelled">בוטלה</option>
          </select>

          {/* Priority filter */}
          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="px-3 py-2 border border-slate-200 rounded-lg text-xs sm:text-sm bg-white focus:outline-none focus:ring-2 focus:ring-sky-500 text-slate-700"
          >
            <option value="all">כל העדיפויות</option>
            <option value="stat">חירום STAT בלבד</option>
            <option value="urgent">דחוף</option>
            <option value="routine">שגרתי</option>
          </select>
        </div>
      </div>

      {/* Orders Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-right text-sm">
            <thead className="bg-slate-50 text-slate-700 text-xs font-semibold uppercase border-b border-slate-200">
              <tr>
                <th className="py-3.5 px-4">מזהה הזמנה (PK)</th>
                <th className="py-3.5 px-4">תאריך ושעה</th>
                <th className="py-3.5 px-4">מטופל (FK)</th>
                <th className="py-3.5 px-4">מחלקה מפנה</th>
                <th className="py-3.5 px-4">טכנאי אחראי (FK)</th>
                <th className="py-3.5 px-4">עדיפות</th>
                <th className="py-3.5 px-4">סטטוס הזמנה</th>
                <th className="py-3.5 px-4 text-center">בדיקות (CONTAINS)</th>
                <th className="py-3.5 px-4 text-center">פעולות</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredOrders.length === 0 ? (
                <tr>
                  <td colSpan={9} className="text-center py-10 text-slate-400 text-sm">
                    לא נמצאו הזמנות מעבדה התואמות לחיפוש ולסינונים שנבחרו.
                  </td>
                </tr>
              ) : (
                page.rows.map((order) => {
                  const patient = getPatient(order.patient_id);
                  const tech = getTechnician(order.technician_id);
                  const orderTests = getOrderTests(order.order_id);
                  const priorityConfig = PRIORITY_CONFIG[order.priority];
                  const statusConfig = ORDER_STATUS_CONFIG[order.order_status];
                  const completedTestsCount = orderTests.filter((t) => t.test_status === 'completed').length;

                  return (
                    <tr
                      key={order.order_id}
                      className="hover:bg-slate-50/80 transition-colors cursor-pointer"
                      onClick={() => setSelectedOrder(order)}
                    >
                      <td className="py-3 px-4 font-mono font-bold text-sky-800">
                        <span className="bg-sky-50 border border-sky-100 px-2 py-0.5 rounded text-xs">
                          {order.order_id}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">
                        {new Date(order.ordered_at).toLocaleString('he-IL', {
                          dateStyle: 'short',
                          timeStyle: 'short',
                        })}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-800 text-xs">
                          {patient ? patient.full_name : order.patient_id}
                        </div>
                        <div className="text-[11px] font-mono text-slate-400">
                          מזהה מטופל: {order.patient_id}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">
                        {order.requested_department || <span className="text-slate-400">—</span>}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-700 text-xs">
                          {tech ? tech.full_name : order.technician_id}
                        </div>
                        {tech?.specialty && (
                          <div className="text-[10px] text-slate-400 truncate max-w-[120px]">
                            {tech.specialty}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold border ${priorityConfig.badge}`}
                        >
                          {priorityConfig.label}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1.5">
                          <span className={`w-2 h-2 rounded-full ${statusConfig.dot}`} />
                          <span className={`text-xs font-medium ${statusConfig.text}`}>
                            {statusConfig.label}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-xs font-medium">
                          <FlaskConical className="w-3 h-3 text-sky-600" />
                          {completedTestsCount} / {orderTests.length}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-center" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-center gap-2">
                          <button
                            onClick={() => setSelectedOrder(order)}
                            className="p-1.5 text-sky-700 hover:bg-sky-50 rounded-md transition-colors"
                            title="צפייה בבדיקות ההזמנה (טבלת CONTAINS)"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          {onNavigateToWorkstationWithOrder && (
                            <button
                              onClick={() =>
                                onNavigateToWorkstationWithOrder(order.order_id, order.technician_id)
                              }
                              className="px-2 py-1 text-xs font-medium bg-teal-50 text-teal-700 hover:bg-teal-100 rounded-md transition-colors"
                              title="מעבר לעמדת ביצוע והזנת תוצאות"
                            >
                              ביצוע במעבדה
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

      {/* Modal: New Order Creation */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-2xs flex items-center justify-center p-3 sm:p-5">
          <div className="bg-white rounded-2xl shadow-xl max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden border border-slate-200">
            {/* Header */}
            <div className="px-6 py-4 bg-gradient-to-r from-sky-600 to-teal-600 text-white flex items-center justify-between">
              <div>
                <h3 className="font-bold text-lg">פתיחת הזמנת מעבדה חדשה (LAB_ORDER)</h3>
                <p className="text-xs text-sky-100">
                  בחירת מטופל, טכנאי, והוספת בדיקות באמצעות טבלת הקישור CONTAINS
                </p>
              </div>
              <button
                onClick={() => setIsCreateModalOpen(false)}
                className="text-white/80 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Body */}
            <form onSubmit={handleCreateOrderSubmit} className="p-6 overflow-y-auto space-y-4 flex-1 text-right">
              {formError && (
                <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                  {formError}
                </div>
              )}

              {/* Order ID & Department */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    מספר הזמנה <span className="text-rose-500">* (order_id PK)</span>
                  </label>
                  <input
                    type="text"
                    value={newOrderId}
                    onChange={(e) => setNewOrderId(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono focus:ring-2 focus:ring-sky-500 focus:outline-none"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    מחלקה מפנה
                  </label>
                  <input
                    type="text"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    placeholder="לדוגמה: מלר״ד, פנימית ג׳, טיפול נמרץ"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-sky-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Patient (FK) & Technician (FK) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    מטופל <span className="text-rose-500">* (patient_id FK)</span>
                  </label>
                  <input
                    type="text"
                    value={patientPickerQuery}
                    onChange={(e) => setPatientPickerQuery(e.target.value)}
                    placeholder="סינון מטופל לפי שם או מזהה..."
                    className="w-full px-3 py-1.5 mb-1.5 border border-slate-200 rounded-lg text-xs focus:ring-2 focus:ring-sky-500 focus:outline-none"
                  />
                  <select
                    value={selectedPatientId}
                    onChange={(e) => setSelectedPatientId(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-sky-500 focus:outline-none bg-white"
                    required
                  >
                    <option value="">-- בחר מטופל --</option>
                    {patients
                      .filter((p) => {
                        const q = patientPickerQuery.trim().toLowerCase();
                        return !q || p.full_name.toLowerCase().includes(q) || p.patient_id.includes(q);
                      })
                      .slice(0, 100)
                      .map((p) => (
                        <option key={p.patient_id} value={p.patient_id}>
                          {p.full_name} (מזהה מטופל: {p.patient_id}) - {p.insurance_provider || 'כללי'}
                        </option>
                      ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    טכנאי מעבדה אחראי <span className="text-rose-500">* (technician_id INT FK)</span>
                  </label>
                  <select
                    value={selectedTechId}
                    onChange={(e) => setSelectedTechId(e.target.value ? Number(e.target.value) : '')}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-sky-500 focus:outline-none bg-white"
                    required
                  >
                    <option value="">-- בחר טכנאי מעבדה --</option>
                    {technicians.map((t) => (
                      <option key={t.technician_id} value={t.technician_id} disabled={!t.active}>
                        {t.full_name} ({t.specialty || 'מעבדה'}) - מזהה טכנאי: {t.technician_id} {!t.active ? '(לא פעיל)' : ''}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Priority */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  רמת דחיפות (priority)
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setPriority('routine')}
                    className={`py-2 px-3 rounded-lg text-xs font-semibold border transition-all text-center ${
                      priority === 'routine'
                        ? 'bg-slate-700 text-white border-slate-700 shadow-2xs'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    שגרתי
                  </button>
                  <button
                    type="button"
                    onClick={() => setPriority('urgent')}
                    className={`py-2 px-3 rounded-lg text-xs font-semibold border transition-all text-center ${
                      priority === 'urgent'
                        ? 'bg-amber-600 text-white border-amber-600 shadow-2xs'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    דחוף
                  </button>
                  <button
                    type="button"
                    onClick={() => setPriority('stat')}
                    className={`py-2 px-3 rounded-lg text-xs font-semibold border transition-all text-center ${
                      priority === 'stat'
                        ? 'bg-rose-600 text-white border-rose-600 shadow-2xs animate-pulse'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    חירום STAT
                  </button>
                </div>
              </div>

              {/* Test Selection for CONTAINS */}
              <div className="border-t border-slate-200 pt-3">
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-xs font-semibold text-slate-700">
                    בחירת בדיקות להזמנה מתוך קטלוג LAB_TEST{' '}
                    <span className="text-teal-700">(טבלת הקישור CONTAINS)</span>
                  </label>
                  <span className="text-xs font-medium text-slate-500">
                    {selectedTestIds.length} בדיקות נבחרו
                  </span>
                </div>

                <input
                  type="text"
                  value={testPickerQuery}
                  onChange={(e) => setTestPickerQuery(e.target.value)}
                  placeholder="חיפוש בדיקה לפי שם, קוד או קטגוריה..."
                  className="w-full px-3 py-1.5 mb-2 border border-slate-200 rounded-lg text-xs focus:ring-2 focus:ring-sky-500 focus:outline-none"
                />

                <div className="max-h-56 overflow-y-auto border border-slate-200 rounded-xl divide-y divide-slate-100 p-1 bg-slate-50">
                  {tests
                    .filter((t) => {
                      const q = testPickerQuery.trim().toLowerCase();
                      return !q || t.test_name.toLowerCase().includes(q) || t.test_id.includes(q) || t.category.toLowerCase().includes(q);
                    })
                    .slice(0, 100)
                    .map((test) => {
                    const isSelected = selectedTestIds.includes(test.test_id);
                    return (
                      <div
                        key={test.test_id}
                        onClick={() => toggleTestSelection(test.test_id)}
                        className={`p-2.5 rounded-lg flex items-center justify-between cursor-pointer transition-colors ${
                          isSelected ? 'bg-sky-50 border border-sky-200' : 'hover:bg-white'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <div
                            className={`w-4 h-4 rounded border flex items-center justify-center transition-colors ${
                              isSelected
                                ? 'bg-sky-600 border-sky-600 text-white'
                                : 'border-slate-300 bg-white'
                            }`}
                          >
                            {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                          </div>
                          <div>
                            <div className="text-xs font-bold text-slate-800">
                              {test.test_name}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              קוד: {test.test_id} | קטגוריה: {test.category} | דגימה: {test.specimen_type}
                            </div>
                          </div>
                        </div>

                        {test.standard_price && (
                          <div className="text-xs font-semibold text-slate-700">
                            ₪{test.standard_price}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Submit Buttons */}
              <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="px-4 py-2 border border-slate-300 rounded-lg text-sm text-slate-700 hover:bg-slate-50"
                >
                  ביטול
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-sky-600 hover:bg-sky-700 text-white rounded-lg text-sm font-medium shadow-sm transition-colors"
                >
                  צור הזמנה ושייך בדיקות
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal / Drawer: Order Details & Contained Tests (CONTAINS) */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-2xs flex items-center justify-center p-3 sm:p-5">
          <div className="bg-white rounded-2xl shadow-2xl max-w-3xl w-full max-h-[92vh] flex flex-col overflow-hidden border border-slate-200">
            {/* Header */}
            <div className="p-6 bg-gradient-to-r from-sky-800 to-teal-800 text-white flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-xl font-bold">הזמנת מעבדה {selectedOrder.order_id}</h3>
                  <span
                    className={`text-xs px-2.5 py-0.5 rounded-full border ${
                      PRIORITY_CONFIG[selectedOrder.priority].badge
                    }`}
                  >
                    {PRIORITY_CONFIG[selectedOrder.priority].label}
                  </span>
                </div>
                <p className="text-xs text-sky-100 mt-1">
                  הוזמנה בתאריך{' '}
                  {new Date(selectedOrder.ordered_at).toLocaleString('he-IL', {
                    dateStyle: 'full',
                    timeStyle: 'short',
                  })}
                </p>
              </div>
              <button
                onClick={() => setSelectedOrder(null)}
                className="text-white/80 hover:text-white p-2 rounded-lg hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Content */}
            <div className="p-6 overflow-y-auto space-y-6 flex-1 text-right">
              {/* Context Summary Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {/* Patient Card */}
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[11px] font-semibold text-slate-500 uppercase flex items-center gap-1">
                    <User className="w-3.5 h-3.5 text-sky-600" />
                    פרטי מטופל (FK)
                  </div>
                  {(() => {
                    const patient = getPatient(selectedOrder.patient_id);
                    return patient ? (
                      <div className="mt-1">
                        <div className="font-bold text-slate-800 text-sm">{patient.full_name}</div>
                        <div className="text-xs text-slate-500 font-mono">מזהה מטופל: {patient.patient_id}</div>
                        <div className="text-xs text-slate-500">
                          {patient.insurance_provider} | {patient.phone || 'ללא טלפון'}
                        </div>
                      </div>
                    ) : (
                      <div className="text-xs text-slate-500 mt-1">{selectedOrder.patient_id}</div>
                    );
                  })()}
                </div>

                {/* Technician Card */}
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[11px] font-semibold text-slate-500 uppercase flex items-center gap-1">
                    <Stethoscope className="w-3.5 h-3.5 text-teal-600" />
                    טכנאי מעבדה (FK)
                  </div>
                  {(() => {
                    const tech = getTechnician(selectedOrder.technician_id);
                    return tech ? (
                      <div className="mt-1">
                        <div className="font-bold text-slate-800 text-sm">{tech.full_name}</div>
                        <div className="text-xs text-slate-500">{tech.specialty || 'מעבדה קלינית'}</div>
                        <div className="text-xs text-slate-400 font-mono">מזהה: {tech.technician_id}</div>
                      </div>
                    ) : (
                      <div className="text-xs text-slate-500 mt-1">{selectedOrder.technician_id}</div>
                    );
                  })()}
                </div>

                {/* Department & Status */}
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[11px] font-semibold text-slate-500 uppercase flex items-center gap-1">
                    <Building className="w-3.5 h-3.5 text-indigo-600" />
                    מחלקה וסטטוס הזמנה
                  </div>
                  <div className="mt-1 space-y-1">
                    <div className="text-xs font-semibold text-slate-800">
                      {selectedOrder.requested_department || 'לא צוינה מחלקה'}
                    </div>
                    <div className="flex items-center gap-2">
                      <select
                        disabled={readOnly}
                        value={selectedOrder.order_status}
                        onChange={async (e) => {
                          if (readOnly) return;
                          const newStat = e.target.value as OrderStatus;
                          const ok = await updateOrderStatus(selectedOrder.order_id, newStat);
                          if (ok) setSelectedOrder({ ...selectedOrder, order_status: newStat });
                        }}
                        className="text-xs font-medium border border-slate-300 rounded px-2 py-1 bg-white focus:outline-none focus:ring-1 focus:ring-sky-500"
                      >
                        <option value="pending">ממתינה לדגימה</option>
                        <option value="in_progress">בביצוע במעבדה</option>
                        <option value="completed">הושלמה</option>
                        <option value="cancelled">בוטלה</option>
                      </select>
                    </div>
                  </div>
                </div>
              </div>

              {/* Contained Tests Table (CONTAINS) */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h4 className="font-bold text-slate-800 flex items-center gap-2 text-sm">
                    <FlaskConical className="w-4 h-4 text-sky-600" />
                    בדיקות מעבדה הכלולות בהזמנה זו (רשומות טבלת הקישור CONTAINS)
                  </h4>
                  <span className="text-xs text-slate-500">
                    מפתח מורכב: (order_id, test_id)
                  </span>
                </div>

                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <table className="w-full text-right text-xs">
                    <thead className="bg-slate-100 text-slate-700 font-semibold border-b border-slate-200">
                      <tr>
                        <th className="p-3">קוד בדיקה (FK)</th>
                        <th className="p-3">שם הבדיקה</th>
                        <th className="p-3">דגימה נדרשת</th>
                        <th className="p-3">סטטוס בדיקה (test_status)</th>
                        <th className="p-3">סיכום תוצאות (result_summary)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {getOrderTests(selectedOrder.order_id).map((ct) => {
                        const statusBadge = TEST_STATUS_CONFIG[ct.test_status];
                        return (
                          <tr key={`${ct.order_id}_${ct.test_id}`} className="hover:bg-slate-50">
                            <td className="p-3 font-mono font-bold text-slate-700">
                              {ct.test_id}
                            </td>
                            <td className="p-3">
                              <div className="font-semibold text-slate-800">
                                {ct.test?.test_name || ct.test_id}
                              </div>
                              <div className="text-[11px] text-slate-400">{ct.test?.category}</div>
                            </td>
                            <td className="p-3 text-slate-600">
                              {ct.test?.specimen_type || '—'}
                            </td>
                            <td className="p-3">
                              <span
                                className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-medium ${statusBadge.badge}`}
                              >
                                {statusBadge.label}
                              </span>
                            </td>
                            <td className="p-3">
                              <div className="max-w-xs font-mono text-[11px] text-slate-700 bg-slate-50 p-1.5 rounded border border-slate-200/80">
                                {ct.result_summary || 'טרם הוזנה תוצאה'}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="p-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                {onNavigateToWorkstationWithOrder && (
                  <button
                    onClick={() => {
                      onNavigateToWorkstationWithOrder(
                        selectedOrder.order_id,
                        selectedOrder.technician_id
                      );
                      setSelectedOrder(null);
                    }}
                    className="px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-lg text-sm font-medium transition-colors flex items-center gap-1.5"
                  >
                    <span>עבור לפרטי הבדיקות במסך עובדי המעבדה</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                )}
                {onManageInCrud && (
                  <button
                    onClick={() => {
                      const id = selectedOrder.order_id;
                      setSelectedOrder(null);
                      onManageInCrud(id);
                    }}
                    className="px-3 py-2 bg-sky-50 text-sky-700 hover:bg-sky-100 rounded-lg text-sm font-medium transition-colors"
                  >
                    עריכה / מחיקה ב-CRUD
                  </button>
                )}
              </div>
              <button
                onClick={() => setSelectedOrder(null)}
                className="px-4 py-2 bg-slate-800 text-white rounded-lg text-sm font-medium hover:bg-slate-900 transition-colors"
              >
                סגירה
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
