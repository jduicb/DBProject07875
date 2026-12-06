import type { Patient, LabTechnician, LabTest, LabOrder, Contains, OrderPriority, OrderStatus, TestStatus } from '../types/database';

// PostgreSQL boundary types. Numeric IDs and flags remain native on the wire.
// The legacy UI uses string identifiers and display enums; normalize only at this boundary.
type Nullable<T> = T | null;
type DbPatient = { patient_id: number; full_name: string; birth_date: string; phone: Nullable<string>; insurance_provider: Nullable<string> };
type DbTechnician = { technician_id: number; employee_id: Nullable<number>; full_name: string; specialty: Nullable<string>; active: number };
type DbTest = { test_id: number; test_name: string; category: string; specimen_type: string; standard_price: Nullable<string | number>; active: number };
type DbOrder = { order_id: number; ordered_at: string; priority: number; order_status: string; requested_department: Nullable<string>; patient_id: number; technician_id: number; patient_name: string; technician_name: string };
type DbContains = { order_id: number; test_id: number; test_status: string; result_summary: string; test_name: string };
type DbSnapshot = { patients: DbPatient[]; technicians: DbTechnician[]; tests: DbTest[]; orders: DbOrder[]; contains: DbContains[] };
export type LabSnapshot = { patients: Patient[]; technicians: LabTechnician[]; tests: LabTest[]; orders: LabOrder[]; contains: Contains[] };
export type Health = { laboratory: boolean; operating: boolean };

function priority(value: number): OrderPriority {
  if (value === 1) return 'stat';
  if (value === 2) return 'urgent';
  if (value === 3) return 'routine';
  throw new Error('Unsupported database priority: ' + value);
}
function orderStatus(value: string): OrderStatus {
  if (value === 'pending' || value === 'in_progress' || value === 'completed' || value === 'cancelled') return value;
  throw new Error('Unsupported order status: ' + value);
}
function testStatus(value: string): TestStatus {
  if (value === 'in_progress') return 'processing';
  if (value === 'pending' || value === 'completed' || value === 'cancelled') return value;
  throw new Error('Unsupported test status: ' + value);
}
export function normalizeSnapshot(raw: DbSnapshot): LabSnapshot {
  return {
    patients: raw.patients.map(r => ({ ...r, patient_id: String(r.patient_id), phone: r.phone ?? undefined, insurance_provider: r.insurance_provider ?? undefined })),
    technicians: raw.technicians.map(r => ({ ...r, employee_id: r.employee_id ?? undefined, specialty: r.specialty ?? undefined, active: r.active === 1 })),
    tests: raw.tests.map(r => ({ ...r, test_id: String(r.test_id), standard_price: r.standard_price == null ? undefined : Number(r.standard_price), active: r.active === 1 })),
    orders: raw.orders.map(r => ({ ...r, order_id: String(r.order_id), patient_id: String(r.patient_id), ordered_at: r.ordered_at.replace(' ', 'T'), priority: priority(r.priority), order_status: orderStatus(r.order_status), requested_department: r.requested_department ?? undefined })),
    contains: raw.contains.map(r => ({ ...r, order_id: String(r.order_id), test_id: String(r.test_id), test_status: testStatus(r.test_status) })),
  };
}

export function priorityToDb(value: OrderPriority): number {
  if (value === 'stat') return 1;
  if (value === 'urgent') return 2;
  if (value === 'routine') return 3;
  throw new Error('Unsupported priority: ' + value);
}
export function testStatusToDb(value: TestStatus): 'pending' | 'in_progress' | 'completed' | 'cancelled' {
  return value === 'processing' ? 'in_progress' : value;
}
export function timestampToDb(isoOrLocal: string): string {
  const d = new Date(isoOrLocal);
  if (!Number.isFinite(d.getTime())) return isoOrLocal.replace(' ', 'T').slice(0, 19);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}
export async function apiJson<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const response = await fetch(path, {
    method,
    cache: 'no-store',
    ...(body === undefined ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
  });
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.error || 'HTTP ' + response.status);
  return payload as T;
}
export async function loadLabSnapshot(signal?: AbortSignal): Promise<LabSnapshot> {
  const response = await fetch('/api/lab/snapshot', { signal, cache: 'no-store' });
  if (!response.ok) throw new Error('לא ניתן לקרוא את מסד המעבדה (HTTP ' + response.status + ')');
  return normalizeSnapshot(await response.json() as DbSnapshot);
}
export async function loadHealth(signal?: AbortSignal): Promise<Health> {
  const response = await fetch('/api/health', { signal, cache: 'no-store' });
  if (response.status !== 200 && response.status !== 503) throw new Error('Health endpoint unavailable');
  const data = await response.json();
  if (typeof data.laboratory !== 'boolean' || typeof data.operating !== 'boolean') throw new Error('Invalid health response');
  return data;
}
