-- Reject invalid states, timestamps on unreviewed orders and missing timestamps on reviewed orders.
CREATE OR REPLACE FUNCTION public.validate_order_review()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF NEW.review_state IS NULL
       OR NEW.review_state NOT IN ('not_reviewed','needs_review','consistent') THEN
        RAISE EXCEPTION 'Invalid review_state: %', NEW.review_state USING ERRCODE = '23514';
    END IF;
    IF (NEW.review_state = 'not_reviewed' AND NEW.reviewed_at IS NOT NULL)
       OR (NEW.review_state <> 'not_reviewed' AND NEW.reviewed_at IS NULL) THEN
        RAISE EXCEPTION 'Review state and timestamp disagree' USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_validate_order_review ON public.lab_order;
-- Validate each new order and any update that targets its review fields before writing the row.
CREATE TRIGGER trg_validate_order_review BEFORE INSERT OR UPDATE OF review_state, reviewed_at
ON public.lab_order FOR EACH ROW EXECUTE FUNCTION public.validate_order_review();
