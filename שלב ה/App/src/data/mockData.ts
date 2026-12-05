import { Patient, LabTechnician, LabTest, LabOrder, Contains } from '../types/database';

export const INITIAL_PATIENTS: Patient[] = [
  {
    patient_id: '028475912',
    full_name: 'ישראל ישראלי',
    birth_date: '1982-05-14',
    phone: '052-7718934',
    insurance_provider: 'כללית',
  },
  {
    patient_id: '034981247',
    full_name: 'שרה אהרונוביץ׳',
    birth_date: '1965-11-23',
    phone: '054-9921845',
    insurance_provider: 'מכבי',
  },
  {
    patient_id: '059231876',
    full_name: 'מוחמד מסארווה',
    birth_date: '1990-03-08',
    phone: '050-3341890',
    insurance_provider: 'מאוחדת',
  },
  {
    patient_id: '041289456',
    full_name: 'מרים כהן-לוי',
    birth_date: '1978-08-19',
    phone: '053-6129845',
    insurance_provider: 'כללית',
  },
  {
    patient_id: '018923451',
    full_name: 'דוד אליהו',
    birth_date: '1954-12-01',
    phone: '052-4418902',
    insurance_provider: 'לאומית',
  },
  {
    patient_id: '067123984',
    full_name: 'נועה ברקוביץ׳',
    birth_date: '2001-07-30',
    phone: '058-7213490',
    insurance_provider: 'מכבי',
  },
  {
    patient_id: '033451872',
    full_name: 'יוסף חדאד',
    birth_date: '1988-02-15',
    phone: '054-2198734',
    insurance_provider: 'כללית',
  },
  {
    patient_id: '024519873',
    full_name: 'רוני שפירא',
    birth_date: '1995-09-04',
    phone: '050-8812395',
    insurance_provider: 'מאוחדת',
  },
];

export const INITIAL_TECHNICIANS: LabTechnician[] = [
  {
    technician_id: 101,
    employee_id: 8941,
    full_name: 'מירב לוי',
    specialty: 'המטולוגיה ובנק הדם',
    active: true,
  },
  {
    technician_id: 102,
    employee_id: 7320,
    full_name: 'ד״ר יוסף ברק',
    specialty: 'ביוכימיה קלינית',
    active: true,
  },
  {
    technician_id: 103,
    employee_id: 9104,
    full_name: 'רונית שטרן',
    specialty: 'מיקרוביולוגיה וסרולוגיה',
    active: true,
  },
  {
    technician_id: 104,
    employee_id: 6452,
    full_name: 'אביעד כהן',
    specialty: 'מעבדת חירום (STAT)',
    active: true,
  },
  {
    technician_id: 105,
    employee_id: 5198,
    full_name: 'שירה דגן',
    specialty: 'אימונולוגיה ואנדוקרינולוגיה',
    active: false,
  },
];

export const INITIAL_TESTS: LabTest[] = [
  {
    test_id: 'TEST-CBC',
    test_name: 'ספירת דם מלאה (CBC & Differential)',
    category: 'המטולוגיה',
    specimen_type: 'דם ורידי (מבחנת EDTA סגולה)',
    standard_price: 85,
    active: true,
  },
  {
    test_id: 'TEST-CMP',
    test_name: 'פרופיל ביוכימי מורחב (אלקטרוליטים, גלוקוז, תפקודי כליה)',
    category: 'ביוכימיה',
    specimen_type: 'סרום דם (מבחנת ג׳ל צהובה)',
    standard_price: 140,
    active: true,
  },
  {
    test_id: 'TEST-TROPONIN',
    test_name: 'טרופונין רגיש גבוה (High Sensitivity Troponin I)',
    category: 'ביוכימיה',
    specimen_type: 'פלזמת הפרין (מבחנה ירוקה)',
    standard_price: 195,
    active: true,
  },
  {
    test_id: 'TEST-COAG',
    test_name: 'תפקודי קרישה (PT, INR, PTT)',
    category: 'המטולוגיה',
    specimen_type: 'דם ורידי בנתרן ציטראט (מבחנה תכולה)',
    standard_price: 110,
    active: true,
  },
  {
    test_id: 'TEST-URINE-CUL',
    test_name: 'תרבית שתן ובדיקת רגישות לאנטיביוטיקה (Urine Culture & Sensitivity)',
    category: 'מיקרוביולוגיה',
    specimen_type: 'שתן אמצע זרם סטרילי',
    standard_price: 125,
    active: true,
  },
  {
    test_id: 'TEST-URINALYSIS',
    test_name: 'בדיקת שתן כללית ומשקע מיקרוסקופי',
    category: 'שתן ונוזלים',
    specimen_type: 'כוסית שתן נקייה',
    standard_price: 60,
    active: true,
  },
  {
    test_id: 'TEST-LIVER',
    test_name: 'תפקודי כבד מלאים (ALT, AST, ALP, Bilirubin)',
    category: 'ביוכימיה',
    specimen_type: 'סרום דם (מבחנת ג׳ל צהובה)',
    standard_price: 130,
    active: true,
  },
  {
    test_id: 'TEST-LIPID',
    test_name: 'פרופיל שומנים בדם (כולסטרול, טריגליצרידים, HDL, LDL)',
    category: 'ביוכימיה',
    specimen_type: 'סרום דם בצום 12 שעות',
    standard_price: 95,
    active: true,
  },
  {
    test_id: 'TEST-CRP',
    test_name: 'חלבון תגובתי C רגיש (hs-CRP)',
    category: 'אימונולוגיה',
    specimen_type: 'סרום דם',
    standard_price: 90,
    active: true,
  },
  {
    test_id: 'TEST-HBA1C',
    test_name: 'המוגלובין מסוכר (HbA1c)',
    category: 'ביוכימיה',
    specimen_type: 'דם שלם (מבחנת EDTA)',
    standard_price: 105,
    active: true,
  },
  {
    test_id: 'TEST-ABG',
    test_name: 'גזים בדם עורקי (Arterial Blood Gases - pH, pCO2, pO2)',
    category: 'מעבדה דחופה',
    specimen_type: 'דם עורקי במזרק הפרין מקורר',
    standard_price: 210,
    active: true,
  },
  {
    test_id: 'TEST-THYROID',
    test_name: 'תפקודי בלוטת התריס (TSH + Free T4)',
    category: 'אימונולוגיה',
    specimen_type: 'סרום דם',
    standard_price: 160,
    active: false,
  },
];

export const INITIAL_ORDERS: LabOrder[] = [
  {
    order_id: 'ORD-2026-001',
    ordered_at: '2026-10-19T06:15:00',
    priority: 'stat',
    order_status: 'in_progress',
    requested_department: 'מלר״ד (מיון כללי)',
    patient_id: '028475912',
    technician_id: 104,
  },
  {
    order_id: 'ORD-2026-002',
    ordered_at: '2026-10-19T05:30:00',
    priority: 'urgent',
    order_status: 'in_progress',
    requested_department: 'מחלקה פנימית ב׳',
    patient_id: '034981247',
    technician_id: 101,
  },
  {
    order_id: 'ORD-2026-003',
    ordered_at: '2026-10-18T18:45:00',
    priority: 'routine',
    order_status: 'completed',
    requested_department: 'מרפאות חוץ - סוכרת',
    patient_id: '059231876',
    technician_id: 102,
  },
  {
    order_id: 'ORD-2026-004',
    ordered_at: '2026-10-19T07:10:00',
    priority: 'urgent',
    order_status: 'pending',
    requested_department: 'מחלקת כירורגיה כללית',
    patient_id: '041289456',
    technician_id: 101,
  },
  {
    order_id: 'ORD-2026-005',
    ordered_at: '2026-10-18T14:20:00',
    priority: 'routine',
    order_status: 'completed',
    requested_department: 'מחלקה גריאטרית',
    patient_id: '018923451',
    technician_id: 103,
  },
  {
    order_id: 'ORD-2026-006',
    ordered_at: '2026-10-19T08:00:00',
    priority: 'stat',
    order_status: 'pending',
    requested_department: 'טיפול נמרץ כללי (ICU)',
    patient_id: '067123984',
    technician_id: 104,
  },
  {
    order_id: 'ORD-2026-007',
    ordered_at: '2026-10-18T09:15:00',
    priority: 'routine',
    order_status: 'completed',
    requested_department: 'מכון הלב וקרדיולוגיה',
    patient_id: '033451872',
    technician_id: 102,
  },
];

export const INITIAL_CONTAINS: Contains[] = [
  // Order ORD-2026-001 (STAT - Chest Pain)
  {
    order_id: 'ORD-2026-001',
    test_id: 'TEST-TROPONIN',
    test_status: 'completed',
    result_summary: 'טרופונין: 48.2 ng/L (נורמה < 14) - חריג, עדות לנזק שריר לב',
  },
  {
    order_id: 'ORD-2026-001',
    test_id: 'TEST-CBC',
    test_status: 'completed',
    result_summary: 'WBC: 11.4 K/uL (מוגבר קלות), Hb: 13.8 g/dL, PLT: 230 K/uL',
  },
  {
    order_id: 'ORD-2026-001',
    test_id: 'TEST-ABG',
    test_status: 'processing',
    result_summary: 'ממתין לפענוח במכשיר גזים מהיר',
  },

  // Order ORD-2026-002 (Urgent Internal)
  {
    order_id: 'ORD-2026-002',
    test_id: 'TEST-CBC',
    test_status: 'completed',
    result_summary: 'WBC: 7.2 K/uL, RBC: 4.1 M/uL, Hb: 10.4 g/dL (אנמיה קלה), PLT: 185 K/uL',
  },
  {
    order_id: 'ORD-2026-002',
    test_id: 'TEST-CMP',
    test_status: 'processing',
    result_summary: 'דגימה בסרכוז במכשיר Cobas c501',
  },
  {
    order_id: 'ORD-2026-002',
    test_id: 'TEST-CRP',
    test_status: 'pending',
    result_summary: 'דגימה נקלטה במעבדה, ממתינה לתור הרצה',
  },

  // Order ORD-2026-003 (Completed Routine Outpatient)
  {
    order_id: 'ORD-2026-003',
    test_id: 'TEST-HBA1C',
    test_status: 'completed',
    result_summary: 'HbA1c: 6.8% (איזון גליקמי טוב למטופל סוכרתי)',
  },
  {
    order_id: 'ORD-2026-003',
    test_id: 'TEST-LIPID',
    test_status: 'completed',
    result_summary: 'כולסטרול כללי: 182 mg/dL, LDL: 94 mg/dL, HDL: 48 mg/dL, טריגליצרידים: 150 mg/dL',
  },

  // Order ORD-2026-004 (Pending Surgical Pre-op)
  {
    order_id: 'ORD-2026-004',
    test_id: 'TEST-COAG',
    test_status: 'pending',
    result_summary: 'ממתין לדגימת דם ממחלקת כירורגיה',
  },
  {
    order_id: 'ORD-2026-004',
    test_id: 'TEST-CBC',
    test_status: 'pending',
    result_summary: 'ממתין לדגימת דם ממחלקת כירורגיה',
  },

  // Order ORD-2026-005 (Geriatric Fever - Completed)
  {
    order_id: 'ORD-2026-005',
    test_id: 'TEST-URINALYSIS',
    test_status: 'completed',
    result_summary: 'לויקוציטים: רבים, ניטריטים: חיובי, חלבון: עקבות',
  },
  {
    order_id: 'ORD-2026-005',
    test_id: 'TEST-URINE-CUL',
    test_status: 'completed',
    result_summary: 'צמיחה משמעותית של E. coli (>100,000 CFU/mL). רגיש לצפטריאקסון ולציפרופלוקסצין.',
  },

  // Order ORD-2026-006 (ICU STAT)
  {
    order_id: 'ORD-2026-006',
    test_id: 'TEST-ABG',
    test_status: 'pending',
    result_summary: 'ממתין לקבלת מזרק עורקי מקורר',
  },
  {
    order_id: 'ORD-2026-006',
    test_id: 'TEST-CMP',
    test_status: 'pending',
    result_summary: 'ממתין לקבלת דגימה',
  },

  // Order ORD-2026-007 (Cardiology Clinic)
  {
    order_id: 'ORD-2026-007',
    test_id: 'TEST-LIPID',
    test_status: 'completed',
    result_summary: 'LDL: 62 mg/dL (יעד טיפולי הושג עם סטטינים), HDL: 52 mg/dL',
  },
  {
    order_id: 'ORD-2026-007',
    test_id: 'TEST-LIVER',
    test_status: 'completed',
    result_summary: 'ALT: 24 U/L, AST: 21 U/L, בילירובין כללי: 0.8 mg/dL - תקין',
  },
];
