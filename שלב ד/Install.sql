-- psql only; execute from the Stage D directory. pgAdmin users run the seven
-- referenced files individually, in the same order.
\set ON_ERROR_STOP on
\ir AlterTable.sql
\ir Function1_GetSurgeryReview.sql
\ir Function2_GetPatientLabSummary.sql
\ir Procedure1_RefreshSurgeryReview.sql
\ir Procedure2_ReviewPatientOrders.sql
\ir Trigger1_ValidateOrderReview.sql
\ir Trigger2_AuditOrderReview.sql
