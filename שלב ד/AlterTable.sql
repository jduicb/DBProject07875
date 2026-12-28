-- New administrative metadata only; original medical records are unchanged.
BEGIN;
-- Track the review outcome separately from the operational status of the order.
ALTER TABLE public.lab_order ADD COLUMN IF NOT EXISTS review_state varchar(20) NOT NULL DEFAULT 'not_reviewed';
-- Leave the timestamp empty until the order receives its first review classification.
ALTER TABLE public.lab_order ADD COLUMN IF NOT EXISTS reviewed_at timestamptz;
-- Keep one saved review per surgery for comparison with the next refresh.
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
-- Record the old and new review values, the database user and the time of each change.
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
-- F2 (preview) and P2 (write) must agree, including orders without tests.
-- Group before classifying so a single order contributes exactly one reason.
-- Derive the target review state from the order status and the number of completed tests.
CREATE OR REPLACE VIEW public.stage_d_order_diagnostics AS
WITH counts AS (
    SELECT o.order_id, o.patient_id, o.order_status, o.review_state,
           count(c.test_id) AS tests,
           count(c.test_id) FILTER (WHERE c.test_status = 'completed') AS done,
           count(c.test_id) FILTER (WHERE t.standard_price IS NULL) AS missing_price,
           coalesce(sum(t.standard_price), 0) AS cost
    FROM public.lab_order o
    LEFT JOIN public.contains c ON c.order_id = o.order_id
    LEFT JOIN public.lab_test t ON t.test_id = c.test_id
    GROUP BY o.order_id
), classified AS (
    SELECT counts.*,
           CASE
               WHEN tests = 0 THEN 'empty_order'
               WHEN order_status = 'completed' AND done < tests THEN 'premature_completion'
               WHEN order_status IN ('pending', 'in_progress') AND done = tests THEN 'awaiting_closure'
           END AS issue
    FROM counts
)
SELECT classified.*, CASE WHEN issue IS NULL THEN 'consistent' ELSE 'needs_review' END AS target_state
FROM classified;
COMMIT;
