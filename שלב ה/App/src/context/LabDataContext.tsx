import React, { createContext, useContext, useState, useEffect } from 'react';
import {
  Patient,
  LabTechnician,
  LabTest,
  LabOrder,
  Contains,
  OrderTestDetail,
  OrderStatus,
  TestStatus,
} from '../types/database';
import {
  INITIAL_PATIENTS,
  INITIAL_TECHNICIANS,
  INITIAL_TESTS,
  INITIAL_ORDERS,
  INITIAL_CONTAINS,
} from '../data/mockData';

export interface ToastMessage {
  id: string;
  message: string;
  type: 'success' | 'info' | 'error' | 'warning';
}

interface LabDataContextType {
  // Database Tables State
  patients: Patient[];
  technicians: LabTechnician[];
  tests: LabTest[];
  orders: LabOrder[];
  contains: Contains[];

  // Mutator actions
  addPatient: (patient: Patient) => boolean;
  addOrder: (order: LabOrder, selectedTestIds: string[]) => boolean;
  addTest: (test: LabTest) => boolean;
  updateTest: (test: LabTest) => boolean;
  updateOrderStatus: (order_id: string, newStatus: OrderStatus) => void;
  updateContainsResult: (
    order_id: string,
    test_id: string,
    newStatus: TestStatus,
    resultSummary: string
  ) => void;
  resetToMockData: () => void;

  // Relational Lookup Helpers
  getPatient: (patient_id: string) => Patient | undefined;
  getTechnician: (technician_id: number | string) => LabTechnician | undefined;
  getTest: (test_id: string) => LabTest | undefined;
  getOrderTests: (order_id: string) => OrderTestDetail[];
  getPatientOrders: (patient_id: string) => LabOrder[];
  getTechnicianOrders: (technician_id: number | string) => LabOrder[];
  getTestOrdersCount: (test_id: string) => number;

  // Toast System
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
  showToast: (message: string, type?: ToastMessage['type']) => void;

  // ERD / Schema Modal
  isSchemaModalOpen: boolean;
  setIsSchemaModalOpen: (open: boolean) => void;
}

const STORAGE_KEY = 'hospital_lab_management_store_v1';

const LabDataContext = createContext<LabDataContextType | undefined>(undefined);

export const LabDataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [patients, setPatients] = useState<Patient[]>(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_KEY}_patients`);
      return saved ? JSON.parse(saved) : INITIAL_PATIENTS;
    } catch {
      return INITIAL_PATIENTS;
    }
  });

  const [technicians, setTechnicians] = useState<LabTechnician[]>(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_KEY}_technicians`);
      if (!saved) return INITIAL_TECHNICIANS;
      const parsed = JSON.parse(saved);
      return parsed.map((t: any) => ({
        ...t,
        technician_id:
          typeof t.technician_id === 'number'
            ? t.technician_id
            : Number(String(t.technician_id).replace(/\D/g, '')) || 101,
        employee_id: t.employee_id
          ? typeof t.employee_id === 'number'
            ? t.employee_id
            : Number(String(t.employee_id).replace(/\D/g, '')) || undefined
          : undefined,
      }));
    } catch {
      return INITIAL_TECHNICIANS;
    }
  });

  const [tests, setTests] = useState<LabTest[]>(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_KEY}_tests`);
      return saved ? JSON.parse(saved) : INITIAL_TESTS;
    } catch {
      return INITIAL_TESTS;
    }
  });

  const [orders, setOrders] = useState<LabOrder[]>(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_KEY}_orders`);
      if (!saved) return INITIAL_ORDERS;
      const parsed = JSON.parse(saved);
      return parsed.map((o: any) => ({
        ...o,
        technician_id:
          typeof o.technician_id === 'number'
            ? o.technician_id
            : Number(String(o.technician_id).replace(/\D/g, '')) || 101,
      }));
    } catch {
      return INITIAL_ORDERS;
    }
  });

  const [contains, setContains] = useState<Contains[]>(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_KEY}_contains`);
      return saved ? JSON.parse(saved) : INITIAL_CONTAINS;
    } catch {
      return INITIAL_CONTAINS;
    }
  });

  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [isSchemaModalOpen, setIsSchemaModalOpen] = useState(false);

  // Sync to LocalStorage
  useEffect(() => {
    try {
      localStorage.setItem(`${STORAGE_KEY}_patients`, JSON.stringify(patients));
      localStorage.setItem(`${STORAGE_KEY}_technicians`, JSON.stringify(technicians));
      localStorage.setItem(`${STORAGE_KEY}_tests`, JSON.stringify(tests));
      localStorage.setItem(`${STORAGE_KEY}_orders`, JSON.stringify(orders));
      localStorage.setItem(`${STORAGE_KEY}_contains`, JSON.stringify(contains));
    } catch (e) {
      console.warn('LocalStorage save failed:', e);
    }
  }, [patients, technicians, tests, orders, contains]);

  const showToast = (message: string, type: ToastMessage['type'] = 'success') => {
    const id = `${Date.now()}_${Math.random()}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      dismissToast(id);
    }, 4000);
  };

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const resetToMockData = () => {
    setPatients(INITIAL_PATIENTS);
    setTechnicians(INITIAL_TECHNICIANS);
    setTests(INITIAL_TESTS);
    setOrders(INITIAL_ORDERS);
    setContains(INITIAL_CONTAINS);
    try {
      localStorage.removeItem(`${STORAGE_KEY}_patients`);
      localStorage.removeItem(`${STORAGE_KEY}_technicians`);
      localStorage.removeItem(`${STORAGE_KEY}_tests`);
      localStorage.removeItem(`${STORAGE_KEY}_orders`);
      localStorage.removeItem(`${STORAGE_KEY}_contains`);
    } catch {
      // ignore
    }
    showToast('נתוני הדוגמה אותחלו בהצלחה לברירת המחדל', 'info');
  };

  // Mutators
  const addPatient = (patient: Patient): boolean => {
    if (patients.some((p) => p.patient_id === patient.patient_id)) {
      showToast(`שגיאה: מטופל עם ת"ז ${patient.patient_id} כבר קיים במערכת (הפרת מפתח ראשי)`, 'error');
      return false;
    }
    setPatients((prev) => [patient, ...prev]);
    showToast(`המטופל ${patient.full_name} נוסף בהצלחה למסד הנתונים`);
    return true;
  };

  const addOrder = (order: LabOrder, selectedTestIds: string[]): boolean => {
    if (orders.some((o) => o.order_id === order.order_id)) {
      showToast(`שגיאה: הזמנה שמספרה ${order.order_id} כבר קיימת (הפרת מפתח ראשי)`, 'error');
      return false;
    }
    if (selectedTestIds.length === 0) {
      showToast('שגיאה: חובה לבחור לפחות בדיקה אחת להזמנה (טבלת CONTAINS)', 'error');
      return false;
    }

    // 1. Add order to LAB_ORDER
    setOrders((prev) => [order, ...prev]);

    // 2. Add records to junction table CONTAINS
    const newContainsRecords: Contains[] = selectedTestIds.map((testId) => ({
      order_id: order.order_id,
      test_id: testId,
      test_status: 'pending',
      result_summary: 'ממתין לקבלת דגימה מוסדרת מן המחלקה',
    }));

    setContains((prev) => [...newContainsRecords, ...prev]);
    showToast(`הזמנה ${order.order_id} נפתחה בהצלחה עם ${selectedTestIds.length} בדיקות`);
    return true;
  };

  const addTest = (test: LabTest): boolean => {
    if (tests.some((t) => t.test_id.trim().toLowerCase() === test.test_id.trim().toLowerCase())) {
      showToast(`שגיאה: קוד בדיקה ${test.test_id} כבר קיים בקטלוג (הפרת מפתח ראשי)`, 'error');
      return false;
    }
    setTests((prev) => [test, ...prev]);
    showToast(`סוג הבדיקה "${test.test_name}" נוסף בהצלחה לקטלוג LAB_TEST`);
    return true;
  };

  const updateTest = (updatedTest: LabTest): boolean => {
    setTests((prev) =>
      prev.map((t) => (t.test_id === updatedTest.test_id ? updatedTest : t))
    );
    showToast(`פרטי הבדיקה ${updatedTest.test_name} עודכנו בהצלחה`);
    return true;
  };

  const updateOrderStatus = (order_id: string, newStatus: OrderStatus) => {
    setOrders((prev) =>
      prev.map((ord) => (ord.order_id === order_id ? { ...ord, order_status: newStatus } : ord))
    );
    showToast(`סטטוס הזמנה ${order_id} עודכן`);
  };

  const updateContainsResult = (
    order_id: string,
    test_id: string,
    newStatus: TestStatus,
    resultSummary: string
  ) => {
    let allOthersCompleted = true;

    setContains((prev) =>
      prev.map((item) => {
        if (item.order_id === order_id && item.test_id === test_id) {
          return {
            ...item,
            test_status: newStatus,
            result_summary: resultSummary,
          };
        }
        if (item.order_id === order_id && item.test_status !== 'completed') {
          allOthersCompleted = false;
        }
        return item;
      })
    );

    // If all tests for this order are completed and newStatus is completed, promote order_status
    if (newStatus === 'completed' && allOthersCompleted) {
      setOrders((prev) =>
        prev.map((ord) =>
          ord.order_id === order_id ? { ...ord, order_status: 'completed' } : ord
        )
      );
      showToast(`כל הבדיקות בהזמנה ${order_id} הושלמו! סטטוס ההזמנה עודכן ל'הושלמה'`, 'success');
    } else {
      // If setting to processing, also advance order to in_progress if it was pending
      if (newStatus === 'processing') {
        setOrders((prev) =>
          prev.map((ord) =>
            ord.order_id === order_id && ord.order_status === 'pending'
              ? { ...ord, order_status: 'in_progress' }
              : ord
          )
        );
      }
      showToast(`תוצאת הבדיקה עודכנה בטבלת CONTAINS`);
    }
  };

  // Lookup helpers
  const getPatient = (patient_id: string) => patients.find((p) => p.patient_id === patient_id);

  const getTechnician = (technician_id: number | string) =>
    technicians.find((t) => Number(t.technician_id) === Number(technician_id));

  const getTest = (test_id: string) => tests.find((t) => t.test_id === test_id);

  const getOrderTests = (order_id: string): OrderTestDetail[] => {
    return contains
      .filter((c) => c.order_id === order_id)
      .map((c) => ({
        ...c,
        test: getTest(c.test_id),
      }));
  };

  const getPatientOrders = (patient_id: string) =>
    orders.filter((o) => o.patient_id === patient_id);

  const getTechnicianOrders = (technician_id: number | string) =>
    orders.filter((o) => Number(o.technician_id) === Number(technician_id));

  const getTestOrdersCount = (test_id: string) =>
    contains.filter((c) => c.test_id === test_id).length;

  return (
    <LabDataContext.Provider
      value={{
        patients,
        technicians,
        tests,
        orders,
        contains,
        addPatient,
        addOrder,
        addTest,
        updateTest,
        updateOrderStatus,
        updateContainsResult,
        resetToMockData,
        getPatient,
        getTechnician,
        getTest,
        getOrderTests,
        getPatientOrders,
        getTechnicianOrders,
        getTestOrdersCount,
        toasts,
        dismissToast,
        showToast,
        isSchemaModalOpen,
        setIsSchemaModalOpen,
      }}
    >
      {children}
    </LabDataContext.Provider>
  );
};

export const useLabData = () => {
  const context = useContext(LabDataContext);
  if (!context) {
    throw new Error('useLabData must be used within a LabDataProvider');
  }
  return context;
};
