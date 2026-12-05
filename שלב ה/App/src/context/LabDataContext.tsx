import React, { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react';
import type { Patient, LabTechnician, LabTest, LabOrder, Contains, OrderTestDetail, OrderStatus, TestStatus } from '../types/database';
import { loadLabSnapshot, loadHealth, type LabSnapshot, type Health } from '../api/labApi';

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
  addPatient: (patient: Patient) => boolean;
  addOrder: (order: LabOrder, selectedTestIds: string[]) => boolean;
  addTest: (test: LabTest) => boolean;
  updateTest: (test: LabTest) => boolean;
  updateOrderStatus: (order_id: string, newStatus: OrderStatus) => void;
  updateContainsResult: (order_id: string, test_id: string, newStatus: TestStatus, resultSummary: string) => void;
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
  const showToast = (message: string, type: ToastMessage['type'] = 'success') => {
    const id = crypto.randomUUID();
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => dismissToast(id), 4000);
  };
  // All writes deliberately fail closed until the CRUD PR. No local fake writes.
  const rejectWrite = () => { showToast('פעולות כתיבה זמינות במסך ניהול נתוני מעבדה', 'warning'); return false; };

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
    ...data, readOnly: true, health, reload, refreshSnapshot,
    addPatient: rejectWrite, addOrder: rejectWrite, addTest: rejectWrite, updateTest: rejectWrite,
    updateOrderStatus: rejectWrite, updateContainsResult: rejectWrite,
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
