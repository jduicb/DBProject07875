import React, { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react';
import type { Patient, LabTechnician, LabTest, LabOrder, Contains, OrderTestDetail, OrderStatus, TestStatus } from '../types/database';
import { apiJson, loadLabSnapshot, loadHealth, priorityToDb, testStatusToDb, timestampToDb, type LabSnapshot, type Health } from '../api/labApi';

export interface ToastMessage {
  id: string;
  message: string;
  type: 'success' | 'info' | 'error' | 'warning';
}

interface LabDataContextType extends LabSnapshot {
  readOnly: boolean;
  health: Health | null;
  reload: () => void;
  refreshSnapshot: () => Promise<void>;
  addPatient: (patient: Patient) => Promise<boolean>;
  addOrder: (order: LabOrder, selectedTestIds: string[]) => Promise<boolean>;
  addTest: (test: LabTest) => Promise<boolean>;
  updateTest: (test: LabTest) => Promise<boolean>;
  updateOrderStatus: (order_id: string, newStatus: OrderStatus) => Promise<boolean>;
  updateContainsResult: (order_id: string, test_id: string, newStatus: TestStatus, resultSummary: string) => Promise<boolean>;
  getPatient: (patient_id: string) => Patient | undefined;
  getTechnician: (technician_id: number | string) => LabTechnician | undefined;
  getTest: (test_id: string) => LabTest | undefined;
  getOrderTests: (order_id: string) => OrderTestDetail[];
  getPatientOrders: (patient_id: string) => LabOrder[];
  getTechnicianOrders: (technician_id: number | string) => LabOrder[];
  getTestOrdersCount: (test_id: string) => number;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
  showToast: (message: string, type?: ToastMessage['type']) => void;
  isSchemaModalOpen: boolean;
  setIsSchemaModalOpen: (open: boolean) => void;
}

const LabDataContext = createContext<LabDataContextType | undefined>(undefined);
function groupBy<K, V>(items: V[], keyOf: (v: V) => K) {
  const index = new Map<K, V[]>();
  for (const item of items) {
    const key = keyOf(item);
    const group = index.get(key);
    if (group) group.push(item); else index.set(key, [item]);
  }
  return index;
}

const EMPTY: LabSnapshot = { patients: [], technicians: [], tests: [], orders: [], contains: [] };
export const LabDataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [snapshot, setSnapshot] = useState<LabSnapshot | null>(null);
  const [health, setHealth] = useState<Health | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [isSchemaModalOpen, setIsSchemaModalOpen] = useState(false);

  const reload = useCallback(() => {
    setSnapshot(null); setError(null); setHealth(null);
    setRevision(v => v + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadLabSnapshot(controller.signal).then(data => {
      if (!controller.signal.aborted) setSnapshot(data);
    }).catch(e => {
      if (!controller.signal.aborted) setError(e instanceof Error ? e.message : 'שגיאת חיבור');
    });
    loadHealth(controller.signal).then(data => {
      if (!controller.signal.aborted) setHealth(data);
    }).catch(() => { if (!controller.signal.aborted) setHealth(null); });
    return () => controller.abort();
  }, [revision]);

  const refreshSnapshot = useCallback(async () => {
    const data = await loadLabSnapshot();
    setSnapshot(data);
  }, []);

  const data = snapshot ?? EMPTY;
  const idx = useMemo(() => {
    const patient = new Map(data.patients.map(p => [p.patient_id, p]));
    const technician = new Map(data.technicians.map(t => [t.technician_id, t]));
    const test = new Map(data.tests.map(t => [t.test_id, t]));
    const ordersByPatient = groupBy(data.orders, o => o.patient_id);
    const ordersByTech = groupBy(data.orders, o => o.technician_id);
    const containsByOrder = groupBy(data.contains, c => c.order_id);
    const containsByTest = groupBy(data.contains, c => c.test_id);
    return { patient, technician, test, ordersByPatient, ordersByTech, containsByOrder, containsByTest };
  }, [data]);

  const dismissToast = (id: string) => setToasts(prev => prev.filter(t => t.id !== id));
  const showToast = useCallback((message: string, type: ToastMessage['type'] = 'success') => {
    const id = crypto.randomUUID();
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => dismissToast(id), 4000);
  }, []);

  const runWrite = useCallback(async (action: () => Promise<void>, successMessage: string): Promise<boolean> => {
    try {
      await action();
      await refreshSnapshot();
      showToast(successMessage, 'success');
      return true;
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'הפעולה נכשלה במסד הנתונים', 'error');
      return false;
    }
  }, [refreshSnapshot, showToast]);

  const addPatient = useCallback((patient: Patient) => runWrite(async () => {
    const id = Number(patient.patient_id);
    if (!Number.isInteger(id)) throw new Error('מזהה מטופל חייב להיות מספר שלם');
    await apiJson('/api/lab/patients/create', 'POST', {
      values: {
        patient_id: id,
        full_name: patient.full_name,
        birth_date: patient.birth_date,
        phone: patient.phone?.trim() || null,
        insurance_provider: patient.insurance_provider?.trim() || null,
      },
    });
  }, 'המטופל נוסף בהצלחה למסד הנתונים'), [runWrite]);

  const addOrder = useCallback((order: LabOrder, selectedTestIds: string[]) => runWrite(async () => {
    const orderId = Number(order.order_id);
    const patientId = Number(order.patient_id);
    const techId = Number(order.technician_id);
    if (!Number.isInteger(orderId) || !Number.isInteger(patientId) || !Number.isInteger(techId)) {
      throw new Error('מזהי הזמנה, מטופל וטכנאי חייבים להיות מספרים שלמים');
    }
    const testIds = selectedTestIds.map(id => {
      const n = Number(id);
      if (!Number.isInteger(n)) throw new Error('מזהה בדיקה חייב להיות מספר שלם');
      return n;
    });
    await apiJson('/api/lab/orders/create-with-tests', 'POST', {
      order: {
        order_id: orderId,
        ordered_at: timestampToDb(order.ordered_at),
        priority: priorityToDb(order.priority),
        order_status: order.order_status,
        requested_department: order.requested_department?.trim() || null,
        patient_id: patientId,
        technician_id: techId,
      },
      testIds,
    });
  }, 'ההזמנה והבדיקות נשמרו בטרנזקציה במסד הנתונים'), [runWrite]);

  const addTest = useCallback((test: LabTest) => runWrite(async () => {
    const id = Number(test.test_id);
    if (!Number.isInteger(id)) throw new Error('מזהה בדיקה חייב להיות מספר שלם');
    await apiJson('/api/lab/tests/create', 'POST', {
      values: {
        test_id: id,
        test_name: test.test_name,
        category: test.category,
        specimen_type: test.specimen_type,
        standard_price: test.standard_price ?? null,
        active: test.active ? 1 : 0,
      },
    });
  }, 'הבדיקה נוספה לקטלוג במסד הנתונים'), [runWrite]);

  const updateTest = useCallback((test: LabTest) => runWrite(async () => {
    const id = Number(test.test_id);
    if (!Number.isInteger(id)) throw new Error('מזהה בדיקה חייב להיות מספר שלם');
    await apiJson('/api/lab/tests/record', 'PUT', {
      key: { test_id: id },
      values: {
        test_name: test.test_name,
        category: test.category,
        specimen_type: test.specimen_type,
        standard_price: test.standard_price ?? null,
        active: test.active ? 1 : 0,
      },
    });
  }, 'פרטי הבדיקה עודכנו במסד הנתונים'), [runWrite]);

  const updateOrderStatus = useCallback((order_id: string, newStatus: OrderStatus) => runWrite(async () => {
    const order = data.orders.find(o => o.order_id === order_id);
    if (!order) throw new Error('הזמנה לא נמצאה');
    await apiJson('/api/lab/orders/record', 'PUT', {
      key: { order_id: Number(order_id) },
      values: {
        ordered_at: timestampToDb(order.ordered_at),
        priority: priorityToDb(order.priority),
        order_status: newStatus,
        requested_department: order.requested_department ?? null,
        patient_id: Number(order.patient_id),
        technician_id: Number(order.technician_id),
      },
    });
  }, 'סטטוס ההזמנה עודכן במסד הנתונים'), [data.orders, runWrite]);

  const updateContainsResult = useCallback((order_id: string, test_id: string, newStatus: TestStatus, resultSummary: string) => runWrite(async () => {
    if (!resultSummary.trim()) throw new Error('חובה להזין סיכום תוצאה');
    await apiJson('/api/lab/contains/record', 'PUT', {
      key: { order_id: Number(order_id), test_id: Number(test_id) },
      values: {
        test_status: testStatusToDb(newStatus),
        result_summary: resultSummary.trim(),
      },
    });
  }, 'תוצאת הבדיקה נשמרה במסד הנתונים'), [runWrite]);

  if (!snapshot) return (
    <div dir="rtl" className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
      <div className="max-w-lg bg-white border rounded-xl p-8 text-center space-y-4 shadow-sm">
        <h1 className="text-xl font-bold">Hospital Lab Management</h1>
        {error ? <>
          <p role="alert" className="text-red-700">{error}</p>
          <p className="text-sm text-slate-600">יש להפעיל את שרת ה-API ואת PostgreSQL ולוודא שהגיבוי שוחזר. אין מעבר אוטומטי לנתוני דוגמה.</p>
          <button className="bg-sky-600 text-white rounded px-4 py-2" onClick={reload}>נסה שוב</button>
        </> : <p role="status">טוען נתונים אמיתיים ממסד המעבדה...</p>}
      </div>
    </div>
  );

  return <LabDataContext.Provider value={{
    ...data, readOnly: false, health, reload, refreshSnapshot,
    addPatient, addOrder, addTest, updateTest,
    updateOrderStatus, updateContainsResult,
    getPatient: id => idx.patient.get(id),
    getTechnician: id => idx.technician.get(Number(id)),
    getTest: id => idx.test.get(id),
    getOrderTests: id => (idx.containsByOrder.get(id) ?? []).map(c => ({ ...c, test: idx.test.get(c.test_id) })),
    getPatientOrders: id => idx.ordersByPatient.get(id) ?? [],
    getTechnicianOrders: id => idx.ordersByTech.get(Number(id)) ?? [],
    getTestOrdersCount: id => idx.containsByTest.get(id)?.length ?? 0,
    toasts, dismissToast, showToast, isSchemaModalOpen, setIsSchemaModalOpen,
  }}>{children}</LabDataContext.Provider>;
};
export const useLabData = () => {
  const value = useContext(LabDataContext);
  if (!value) throw new Error('useLabData must be used within a LabDataProvider');
  return value;
};
