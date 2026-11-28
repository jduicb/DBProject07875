-- New administrative metadata only; original medical records are unchanged.
BEGIN;
ALTER TABLE public.lab_order ADD COLUMN IF NOT EXISTS review_state varchar(20) NOT NULL DEFAULT 'not_reviewed';
ALTER TABLE public.lab_order ADD COLUMN IF NOT EXISTS reviewed_at timestamptz;
CREATE TABLE IF NOT EXISTS public.stage_d_surgery_review (
    surgery_id integer PRIMARY KEY,
    scheduled_date date NOT NULL,
    surgery_status text NOT NULL,
    lab_patient_id integer REFERENCES public.patient(patient_id) ON DELETE SET NULL,
    lab_order_count bigint NOT NULL,
    completed_lab_orders bigint NOT NULL,
    review_reason text NOT NULL,
    checked_at timestamptz NOT NULL
);
CREATE TABLE IF NOT EXISTS public.stage_d_order_review_audit (
    audit_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    order_id integer NOT NULL,
    old_state text NOT NULL,
    new_state text NOT NULL,
    old_reviewed_at timestamptz,
    new_reviewed_at timestamptz,
    changed_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    changed_by text NOT NULL DEFAULT current_user
);
COMMIT;
