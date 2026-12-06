import { InputError } from './crud.mjs';

const CONSTRAINT_MESSAGES = Object.freeze({
  chk_lab_order_priority_b: 'Priority must be 1 (STAT), 2 (Urgent), or 3 (Routine)',
  chk_lab_test_nonnegative_price_b: 'Standard price cannot be negative',
  chk_lab_technician_active_b: 'Active status must be 0 or 1',
  chk_manual_verification_note: 'Manual verification requires a non-empty verification note',
  chk_surgery_status_fields: 'Surgery actual_date, start_time, and end_time must match the selected status',
  chk_surgery_actual: 'Actual date must be on or after scheduled date and not in the future',
  chk_surgery_times: 'End time must be after start time',
  chk_patient_national_id: 'National ID must be exactly 9 digits',
  chk_staff_national_id: 'Staff national ID must be exactly 9 digits',
  chk_patient_phone: 'Phone must match format 0XX-XXXXXXX',
  chk_staff_phone: 'Phone must match format 0XX-XXXXXXX',
  chk_patient_email: 'Invalid email format',
  chk_staff_email: 'Invalid email format',
  chk_patient_dob: 'Date of birth must be between 1900-01-01 and today',
  chk_staff_hire: 'Hire date must be between 1970-01-01 and today',
  chk_equipment_purchase: 'Purchase date must be between 1990-01-01 and today',
  chk_service_date: 'Service date cannot be in the future',
  chk_service_cost: 'Service cost cannot be negative',
  chk_service_seq: 'Service sequence must be a positive integer',
  chk_room_number: 'Room number must be positive',
  chk_room_floor: 'Floor must be between 0 and 20',
  chk_surgeon_years: 'Years of experience must be between 0 and 60',
  chk_patient_weight: 'Weight must be between 0 and 400 kg',
  chk_patient_height: 'Height must be between 30 and 250 cm',
  uq_equipment_serial: 'An equipment item with this serial number already exists',
  uq_staff_email: 'A medical staff member with this email already exists',
  uq_staff_license: 'A medical staff member with this license number already exists',
  uq_staff_national_id: 'A medical staff member with this national ID already exists',
  uq_room_number: 'An operating room with this room number already exists',
  uq_patient_national_id: 'A patient with this national ID already exists',
});

const SAFE_TRIGGER_PREFIXES = [
  'staff_type cannot be changed',
  'staff ',
  'cannot schedule a surgery in an inactive room',
  'cannot assign an inactive lead surgeon',
  'cannot assign inactive staff to a surgery',
  'this role requires a surgeon',
  'a scrub nurse must be marked scrub-capable',
  'this role requires a nurse',
  'the lead on the team must match surgery.lead_surgeon_id',
];

function safeTriggerMessage(message) {
  if (typeof message !== 'string') return 'Database business rule rejected this operation';
  const trimmed = message.trim();
  if (SAFE_TRIGGER_PREFIXES.some(prefix => trimmed.startsWith(prefix))) return trimmed;
  return 'Database business rule rejected this operation';
}

export function mapDatabaseError(error) {
  if (error instanceof InputError) return { status: error.status, error: error.message };
  if (error?.type === 'entity.parse.failed') return { status: 400, error: 'Invalid JSON' };
  if (error?.type === 'entity.too.large') return { status: 413, error: 'Request too large' };
  if (error?.code === 'P0002') return { status: 404, error: 'Record not found' };
  if (error?.code === 'P0001') return { status: 400, error: safeTriggerMessage(error.message) };
  if (error?.code === '22023') return { status: 400, error: 'Invalid program parameters' };
  if (error?.code === '23505') {
    return { status: 409, error: CONSTRAINT_MESSAGES[error.constraint] ?? 'Duplicate primary key or unique value' };
  }
  if (error?.code === '23503') {
    return { status: 409, error: 'Foreign key conflict: verify references or remove dependent records first' };
  }
  if (['23514', '23502', '22001', '22003', '22007', '22008', '22P02'].includes(error?.code)) {
    return { status: 400, error: CONSTRAINT_MESSAGES[error.constraint] ?? 'Value violates a database constraint' };
  }
  return null;
}
