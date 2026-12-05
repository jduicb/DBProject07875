/**
 * Relational Database Schema Definitions for Hospital Lab Management
 * Defines the 5 core entities and relationship structures for the DB course.
 */

export type OrderPriority = 'routine' | 'urgent' | 'stat';
export type OrderStatus = 'pending' | 'in_progress' | 'completed' | 'cancelled';
export type TestStatus = 'pending' | 'processing' | 'completed' | 'cancelled';

/**
 * PATIENT Entity
 * Primary Key: patient_id
 */
export interface Patient {
  patient_id: string; // PK (e.g., "032849182")
  full_name: string;
  birth_date: string; // YYYY-MM-DD
  phone?: string;
  insurance_provider?: string; // קופת חולים: כללית, מכבי, מאוחדת, לאומית, פרטי
}

/**
 * LAB_TECHNICIAN Entity
 * Primary Key: technician_id (INT)
 */
export interface LabTechnician {
  technician_id: number; // PK (INT, e.g., 101)
  employee_id?: number; // מזהה עובד בית חולים (INT, e.g., 8941)
  full_name: string;
  specialty?: string; // התמחות: המטולוגיה, ביוכימיה, מיקרוביולוגיה, וכו'
  active: boolean; // סטטוס פעיל במעבדה
}

/**
 * LAB_ORDER Entity
 * Primary Key: order_id
 * Foreign Keys: patient_id -> PATIENT, technician_id -> LAB_TECHNICIAN (INT)
 */
export interface LabOrder {
  order_id: string; // PK (e.g., "ORD-2026-001")
  ordered_at: string; // תאריך ושעת הזמנה (ISO)
  priority: OrderPriority; // עדיפות: שגרתי, דחוף, חירום STAT
  order_status: OrderStatus; // סטטוס: ממתינה, בביצוע, הושלמה, בוטלה
  requested_department?: string; // מחלקה מפנה: מלר"ד / מיון, פנימית א', טיפול נמרץ, וכו'
  patient_id: string; // FK -> PATIENT(patient_id)
  technician_id: number; // FK -> LAB_TECHNICIAN(technician_id) (INT, e.g., 101)
}

/**
 * LAB_TEST Entity (Catalog of available laboratory tests)
 * Primary Key: test_id
 */
export interface LabTest {
  test_id: string; // PK (e.g., "TEST-CBC")
  test_name: string; // שם הבדיקה
  category: string; // קטגוריה: המטולוגיה, ביוכימיה, מיקרוביולוגיה, אימונולוגיה, שתן
  specimen_type: string; // סוג דגימה: דם ורידי (EDTA), סרום, שתן, נוזל מוח שדרה
  standard_price?: number; // מחיר סטנדרטי בש"ח
  active: boolean; // פעיל בקטלוג
}

/**
 * CONTAINS Entity (Junction table linking LAB_ORDER and LAB_TEST)
 * Composite Primary Key: (order_id, test_id)
 * Foreign Keys: order_id -> LAB_ORDER, test_id -> LAB_TEST
 */
export interface Contains {
  order_id: string; // FK & Composite PK Part 1
  test_id: string; // FK & Composite PK Part 2
  test_status: TestStatus; // ממתין לדגימה, בתהליך בדיקה, הושלם, בוטל
  result_summary: string; // סיכום תוצאה / ערכי מעבדה
}

/**
 * Extended View for UI Display (Joined CONTAINS with LAB_TEST)
 */
export interface OrderTestDetail extends Contains {
  test?: LabTest;
}

/**
 * Helper labels and color configurations for Hebrew display
 */
export const PRIORITY_CONFIG: Record<OrderPriority, { label: string; bg: string; text: string; badge: string }> = {
  routine: {
    label: 'שגרתי',
    bg: 'bg-slate-100',
    text: 'text-slate-700',
    badge: 'bg-slate-100 text-slate-700 border-slate-200',
  },
  urgent: {
    label: 'דחוף',
    bg: 'bg-amber-50',
    text: 'text-amber-700',
    badge: 'bg-amber-100 text-amber-800 border-amber-300',
  },
  stat: {
    label: 'חירום STAT',
    bg: 'bg-rose-50',
    text: 'text-rose-700',
    badge: 'bg-rose-100 text-rose-800 border-rose-300 font-semibold animate-pulse',
  },
};

export const ORDER_STATUS_CONFIG: Record<OrderStatus, { label: string; bg: string; text: string; dot: string }> = {
  pending: {
    label: 'ממתינה לדגימה',
    bg: 'bg-amber-50 text-amber-700 border-amber-200',
    text: 'text-amber-700',
    dot: 'bg-amber-400',
  },
  in_progress: {
    label: 'בביצוע במעבדה',
    bg: 'bg-sky-50 text-sky-700 border-sky-200',
    text: 'text-sky-700',
    dot: 'bg-sky-500',
  },
  completed: {
    label: 'הושלמה',
    bg: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    text: 'text-emerald-700',
    dot: 'bg-emerald-500',
  },
  cancelled: {
    label: 'בוטלה',
    bg: 'bg-slate-100 text-slate-600 border-slate-200',
    text: 'text-slate-500',
    dot: 'bg-slate-400',
  },
};

export const TEST_STATUS_CONFIG: Record<TestStatus, { label: string; badge: string; color: string }> = {
  pending: {
    label: 'ממתין לדגימה',
    badge: 'bg-amber-50 text-amber-700 border border-amber-200',
    color: 'amber',
  },
  processing: {
    label: 'בתהליך בדיקה',
    badge: 'bg-sky-50 text-sky-700 border border-sky-200',
    color: 'sky',
  },
  completed: {
    label: 'הושלם בהצלחה',
    badge: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
    color: 'emerald',
  },
  cancelled: {
    label: 'בוטל / נפסל',
    badge: 'bg-rose-50 text-rose-700 border border-rose-200',
    color: 'rose',
  },
};
