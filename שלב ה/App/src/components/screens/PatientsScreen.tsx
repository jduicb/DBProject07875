import React, { useState } from 'react';
import { Pagination, usePagination } from '../common/Pagination';
import {
  Users,
  Search,
  UserPlus,
  Phone,
  Calendar,
  Building2,
  FileText,
  ChevronLeft,
  X,
  PlusCircle,
  FlaskConical,
  Clock,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { useLabData } from '../../context/LabDataContext';
import { Patient, PRIORITY_CONFIG, ORDER_STATUS_CONFIG, TEST_STATUS_CONFIG } from '../../types/database';

interface PatientsScreenProps {
  onNavigateToOrderWithPatient?: (patientId: string) => void;
  onManageInCrud?: (patientId: string) => void;
}

export const PatientsScreen: React.FC<PatientsScreenProps> = ({ onNavigateToOrderWithPatient, onManageInCrud }) => {
  const { patients, addPatient, getPatientOrders, getOrderTests, getTechnician, readOnly } = useLabData();
  const [submitting, setSubmitting] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [insuranceFilter, setInsuranceFilter] = useState<string>('all');
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  // New Patient Form State
  const [formData, setFormData] = useState({
    patient_id: '',
    full_name: '',
    birth_date: '',
    phone: '',
    insurance_provider: 'Clalit',
  });
  const [formError, setFormError] = useState<string | null>(null);

  // Filtered patients
  const filteredPatients = patients.filter((patient) => {
    const query = searchQuery.toLowerCase().trim();
    const matchesQuery =
      patient.patient_id.toLowerCase().includes(query) ||
      patient.full_name.toLowerCase().includes(query) ||
      (patient.phone && patient.phone.includes(query)) ||
      (patient.insurance_provider && patient.insurance_provider.toLowerCase().includes(query));

    const matchesInsurance =
      insuranceFilter === 'all' || patient.insurance_provider === insuranceFilter;

    return matchesQuery && matchesInsurance;
  });

  const page = usePagination(filteredPatients, searchQuery + '|' + insuranceFilter);

  const calculateAge = (birthDateStr: string) => {
    try {
      const birthDate = new Date(birthDateStr);
      const today = new Date();
      let age = today.getFullYear() - birthDate.getFullYear();
      const m = today.getMonth() - birthDate.getMonth();
      if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
        age--;
      }
      return age > 0 ? age : 0;
    } catch {
      return '';
    }
  };

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setFormError(null);

    if (!formData.patient_id.trim() || !/^\d+$/.test(formData.patient_id.trim())) {
      setFormError('חובה להזין מזהה מטופל מספרי (Primary Key)');
      return;
    }
    if (!formData.full_name.trim()) {
      setFormError('חובה להזין שם מלא למטופל');
      return;
    }
    if (!formData.birth_date) {
      setFormError('חובה להזין תאריך לידה');
      return;
    }

    setSubmitting(true);
    try {
      const success = await addPatient({
        patient_id: formData.patient_id.trim(),
        full_name: formData.full_name.trim(),
        birth_date: formData.birth_date,
        phone: formData.phone.trim() || undefined,
        insurance_provider: formData.insurance_provider || undefined,
      });

      if (success) {
        setIsAddModalOpen(false);
        setFormData({
          patient_id: '',
          full_name: '',
          birth_date: '',
          phone: '',
          insurance_provider: 'Clalit',
        });
      } else {
        setFormError('שמירת המטופל נכשלה במסד הנתונים (בדוק מפתח כפול או אילוצים)');
      }
    } finally {
      setSubmitting(false);
    }
  };

  // Selected Patient Orders
  const selectedPatientOrders = selectedPatient ? getPatientOrders(selectedPatient.patient_id) : [];

  return (
    <div className="space-y-6">
      {/* Header and Summary stats */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
            <Users className="w-6 h-6 text-sky-600" />
            ניהול מטופלים (PATIENT)
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            רישום וניהול תיקי מטופלים, צפייה בהיסטוריית הזמנות מעבדה מקושרות (1:N)
          </p>
        </div>

        <button
          disabled={readOnly}
          title={readOnly ? 'פעולות כתיבה במסך ניהול נתוני מעבדה' : undefined}
          onClick={() => {
            setFormError(null);
            setIsAddModalOpen(true);
          }}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-sky-600 hover:bg-sky-700 text-white rounded-xl font-medium shadow-sm transition-colors text-sm shrink-0"
        >
          <UserPlus className="w-4 h-4" />
          <span>הוספת מטופל חדש</span>
        </button>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
          <div className="text-xs font-medium text-slate-500">סה״כ מטופלים רשומים</div>
          <div className="text-2xl font-bold text-slate-800 mt-1">{patients.length}</div>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
          <div className="text-xs font-medium text-slate-500">קופת חולים כללית</div>
          <div className="text-2xl font-bold text-sky-600 mt-1">
            {patients.filter((p) => p.insurance_provider === 'Clalit').length}
          </div>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
          <div className="text-xs font-medium text-slate-500">קופת חולים מכבי</div>
          <div className="text-2xl font-bold text-teal-600 mt-1">
            {patients.filter((p) => p.insurance_provider === 'Maccabi').length}
          </div>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
          <div className="text-xs font-medium text-slate-500">מאוחדת / לאומית / אחר</div>
          <div className="text-2xl font-bold text-indigo-600 mt-1">
            {patients.filter((p) => p.insurance_provider !== 'Clalit' && p.insurance_provider !== 'Maccabi').length}
          </div>
        </div>
      </div>

      {/* Search and Filters Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="חיפוש לפי מזהה, שם מטופל, טלפון או קופת חולים..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pr-10 pl-4 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-transparent"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs"
            >
              נקה
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-500 shrink-0">סינון קופה:</span>
          <select
            value={insuranceFilter}
            onChange={(e) => setInsuranceFilter(e.target.value)}
            className="px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-sky-500 text-slate-700"
          >
            <option value="all">כל קופות החולים</option>
            <option value="Clalit">כללית</option>
            <option value="Maccabi">מכבי</option>
            <option value="Meuhedet">מאוחדת</option>
            <option value="Leumit">לאומית</option>
          </select>
        </div>
      </div>

      {/* Patients Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-right text-sm">
            <thead className="bg-slate-50 text-slate-700 text-xs font-semibold uppercase border-b border-slate-200">
              <tr>
                <th className="py-3.5 px-4">מזהה מטופל (PK)</th>
                <th className="py-3.5 px-4">שם מלא</th>
                <th className="py-3.5 px-4">תאריך לידה (גיל)</th>
                <th className="py-3.5 px-4">טלפון</th>
                <th className="py-3.5 px-4">קופת חולים</th>
                <th className="py-3.5 px-4">הזמנות מעבדה</th>
                <th className="py-3.5 px-4 text-center">פעולות</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredPatients.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-10 text-slate-400 text-sm">
                    לא נמצאו מטופלים התואמים את החיפוש.
                  </td>
                </tr>
              ) : (
                page.rows.map((patient) => {
                  const orders = getPatientOrders(patient.patient_id);
                  const activeOrders = orders.filter((o) => o.order_status !== 'completed' && o.order_status !== 'cancelled');

                  return (
                    <tr
                      key={patient.patient_id}
                      className="hover:bg-slate-50/80 transition-colors cursor-pointer"
                      onClick={() => setSelectedPatient(patient)}
                    >
                      <td className="py-3 px-4 font-mono font-semibold text-sky-800">
                        <span className="bg-sky-50 border border-sky-100 px-2 py-0.5 rounded text-xs">
                          {patient.patient_id}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-800">
                        {patient.full_name}
                      </td>
                      <td className="py-3 px-4 text-slate-600 text-xs">
                        {patient.birth_date}
                        <span className="text-slate-400 mr-1.5">
                          (בן {calculateAge(patient.birth_date)})
                        </span>
                      </td>
                      <td className="py-3 px-4 text-slate-600 text-xs font-mono">
                        {patient.phone || <span className="text-slate-400">—</span>}
                      </td>
                      <td className="py-3 px-4">
                        {patient.insurance_provider ? (
                          <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200">
                            {patient.insurance_provider}
                          </span>
                        ) : (
                          <span className="text-slate-400 text-xs">—</span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1.5">
                          <span className="font-semibold text-slate-800 text-xs">
                            {orders.length} סה״כ
                          </span>
                          {activeOrders.length > 0 && (
                            <span className="text-[11px] bg-amber-100 text-amber-800 font-medium px-1.5 py-0.2 rounded-full">
                              {activeOrders.length} פעילות
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-center" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-center gap-2">
                          <button
                            onClick={() => setSelectedPatient(patient)}
                            className="px-2.5 py-1 text-xs font-medium text-sky-700 bg-sky-50 hover:bg-sky-100 rounded-md transition-colors"
                          >
                            תיק מטופל והזמנות
                          </button>
                          {!readOnly && onNavigateToOrderWithPatient && (
                            <button
                              onClick={() => onNavigateToOrderWithPatient(patient.patient_id)}
                              className="p-1 text-teal-700 hover:text-teal-800 hover:bg-teal-50 rounded-md transition-colors"
                              title="פתיחת הזמנה חדשה למטופל זה"
                            >
                              <PlusCircle className="w-4 h-4" />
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

      {/* Add Patient Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-2xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-md w-full overflow-hidden border border-slate-200 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between px-6 py-4 bg-sky-600 text-white">
              <div className="flex items-center gap-2">
                <UserPlus className="w-5 h-5" />
                <h3 className="font-bold text-base">הוספת מטופל חדש (PATIENT)</h3>
              </div>
              <button
                onClick={() => setIsAddModalOpen(false)}
                className="text-white/80 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddSubmit} className="p-6 space-y-4 text-right">
              {formError && (
                <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  מזהה מטופל <span className="text-rose-500">* (PK)</span>
                </label>
                <input
                  type="text"
                  placeholder="לדוגמה: 038291845"
                  value={formData.patient_id}
                  onChange={(e) => setFormData({ ...formData, patient_id: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-sky-500 focus:outline-none font-mono"
                  required
                />
                <span className="text-[11px] text-slate-400">
                  מפתח ראשי חד ערכי המזהה את המטופל במסד הנתונים
                </span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  שם מלא <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="שם פרטי ומשפחה"
                  value={formData.full_name}
                  onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-sky-500 focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  תאריך לידה <span className="text-rose-500">*</span>
                </label>
                <input
                  type="date"
                  value={formData.birth_date}
                  onChange={(e) => setFormData({ ...formData, birth_date: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-sky-500 focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  טלפון ליצירת קשר (אופציונלי)
                </label>
                <input
                  type="tel"
                  placeholder="050-1234567"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-sky-500 focus:outline-none font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  קופת חולים מבטחת (אופציונלי)
                </label>
                <select
                  value={formData.insurance_provider}
                  onChange={(e) => setFormData({ ...formData, insurance_provider: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-sky-500 focus:outline-none bg-white"
                >
                  <option value="Clalit">כללית</option>
                  <option value="Maccabi">מכבי</option>
                  <option value="Meuhedet">מאוחדת</option>
                  <option value="Leumit">לאומית</option>
                  <option value="פרטי">פרטי / תיירות מרפא</option>
                </select>
              </div>

              <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 border border-slate-300 rounded-lg text-sm text-slate-700 hover:bg-slate-50 transition-colors"
                >
                  ביטול
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-sky-600 hover:bg-sky-700 text-white rounded-lg text-sm font-medium shadow-sm transition-colors"
                >
                  הוסף מטופל
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* View Patient Details & Orders Slide-over / Modal */}
      {selectedPatient && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-2xs flex items-center justify-center p-3 sm:p-5">
          <div className="bg-white rounded-2xl shadow-2xl max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden border border-slate-200">
            {/* Modal Header */}
            <div className="p-6 bg-gradient-to-r from-sky-700 to-teal-700 text-white flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-xl font-bold">{selectedPatient.full_name}</h3>
                  <span className="text-xs font-mono bg-white/20 px-2 py-0.5 rounded-full">
                    מזהה: {selectedPatient.patient_id}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-4 text-xs text-sky-100 mt-2">
                  <span className="flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" />
                    לידה: {selectedPatient.birth_date} (בן {calculateAge(selectedPatient.birth_date)})
                  </span>
                  <span className="flex items-center gap-1">
                    <Phone className="w-3.5 h-3.5" />
                    טלפון: {selectedPatient.phone || 'לא הוזן'}
                  </span>
                  <span className="flex items-center gap-1">
                    <Building2 className="w-3.5 h-3.5" />
                    קופה: {selectedPatient.insurance_provider || 'ללא שיוך'}
                  </span>
                </div>
              </div>
              <button
                onClick={() => setSelectedPatient(null)}
                className="text-white/80 hover:text-white p-2 rounded-lg hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body: Related Orders */}
            <div className="p-6 overflow-y-auto space-y-4 flex-1">
              <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                <h4 className="font-bold text-slate-800 flex items-center gap-2 text-sm sm:text-base">
                  <FileText className="w-4 h-4 text-teal-600" />
                  היסטוריית הזמנות מעבדה (קשר 1:N מ-PATIENT ל-LAB_ORDER)
                </h4>
              <div className="flex items-center gap-2">
                {onManageInCrud && (
                  <button
                    onClick={() => {
                      const id = selectedPatient.patient_id;
                      setSelectedPatient(null);
                      onManageInCrud(id);
                    }}
                    className="text-xs font-medium text-sky-700 hover:text-sky-800 bg-sky-50 px-2.5 py-1 rounded-md"
                  >
                    עריכה / מחיקה ב-CRUD
                  </button>
                )}
                {!readOnly && onNavigateToOrderWithPatient && (
                  <button
                    onClick={() => {
                      onNavigateToOrderWithPatient(selectedPatient.patient_id);
                      setSelectedPatient(null);
                    }}
                    className="text-xs font-medium text-teal-700 hover:text-teal-800 flex items-center gap-1 bg-teal-50 px-2.5 py-1 rounded-md"
                  >
                    <PlusCircle className="w-3.5 h-3.5" />
                    פתיחת הזמנה חדשה
                  </button>
                )}
              </div>
              </div>

              {selectedPatientOrders.length === 0 ? (
                <div className="text-center py-8 bg-slate-50 rounded-xl border border-dashed border-slate-200 text-slate-500 text-sm">
                  לא נרשמו עדיין הזמנות מעבדה עבור מטופל זה.
                </div>
              ) : (
                <div className="space-y-3">
                  {selectedPatientOrders.map((order) => {
                    const tech = getTechnician(order.technician_id);
                    const orderTests = getOrderTests(order.order_id);
                    const priorityConfig = PRIORITY_CONFIG[order.priority];
                    const statusConfig = ORDER_STATUS_CONFIG[order.order_status];

                    return (
                      <div
                        key={order.order_id}
                        className="p-4 rounded-xl border border-slate-200 bg-white shadow-2xs hover:border-slate-300 transition-colors"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-xs bg-slate-100 text-slate-800 px-2 py-0.5 rounded">
                              {order.order_id}
                            </span>
                            <span className={`text-[11px] px-2 py-0.5 rounded-full border ${priorityConfig.badge}`}>
                              {priorityConfig.label}
                            </span>
                            <span className={`text-[11px] px-2 py-0.5 rounded-full border ${statusConfig.bg}`}>
                              {statusConfig.label}
                            </span>
                          </div>

                          <div className="text-xs text-slate-500 flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {new Date(order.ordered_at).toLocaleString('he-IL', {
                              dateStyle: 'short',
                              timeStyle: 'short',
                            })}
                          </div>
                        </div>

                        <div className="text-xs text-slate-600 grid grid-cols-1 sm:grid-cols-2 gap-2 mb-3 bg-slate-50 p-2.5 rounded-lg">
                          <div>
                            <span className="text-slate-400">מחלקה מפנה: </span>
                            <span className="font-medium text-slate-700">
                              {order.requested_department || 'לא צוין'}
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-400">טכנאי מעבדה אחראי (FK): </span>
                            <span className="font-medium text-slate-700">
                              {tech ? `${tech.full_name} (${tech.technician_id})` : order.technician_id}
                            </span>
                          </div>
                        </div>

                        {/* List of tests in CONTAINS */}
                        <div className="border-t border-slate-100 pt-2">
                          <div className="text-[11px] font-bold text-slate-500 mb-1.5 flex items-center gap-1">
                            <FlaskConical className="w-3 h-3 text-sky-600" />
                            בדיקות הכלולות בהזמנה (מתוך טבלת CONTAINS):
                          </div>
                          <div className="space-y-1.5">
                            {orderTests.map((ot) => {
                              const testBadge = TEST_STATUS_CONFIG[ot.test_status];
                              return (
                                <div
                                  key={`${ot.order_id}_${ot.test_id}`}
                                  className="text-xs flex flex-col sm:flex-row sm:items-center justify-between p-2 rounded bg-slate-50/80 border border-slate-100 gap-1.5"
                                >
                                  <div className="flex items-center gap-2">
                                    <span className="font-mono text-[11px] font-semibold text-slate-700">
                                      {ot.test_id}
                                    </span>
                                    <span className="text-slate-800 font-medium">
                                      {ot.test?.test_name || ot.test_id}
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-2">
                                    <span className={`text-[10px] px-2 py-0.5 rounded-full ${testBadge.badge}`}>
                                      {testBadge.label}
                                    </span>
                                    <span className="text-slate-500 text-[11px] italic truncate max-w-xs">
                                      {ot.result_summary}
                                    </span>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-4 bg-slate-50 border-t border-slate-200 flex justify-end">
              <button
                onClick={() => setSelectedPatient(null)}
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
