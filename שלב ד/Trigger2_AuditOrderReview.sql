-- Append the previous and current review values to the audit log only if at least one changed.
CREATE OR REPLACE FUNCTION public.audit_order_review()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF OLD.review_state IS DISTINCT FROM NEW.review_state
       OR OLD.reviewed_at IS DISTINCT FROM NEW.reviewed_at THEN
        INSERT INTO public.stage_d_order_review_audit
            (order_id, old_state, new_state, old_reviewed_at, new_reviewed_at)
        VALUES (NEW.order_id, OLD.review_state, NEW.review_state, OLD.reviewed_at, NEW.reviewed_at);
    END IF;
    RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_audit_order_review ON public.lab_order;
-- Run the audit function after an update targets the review state or timestamp of an order.
CREATE TRIGGER trg_audit_order_review AFTER UPDATE OF review_state, reviewed_at
ON public.lab_order FOR EACH ROW EXECUTE FUNCTION public.audit_order_review();
