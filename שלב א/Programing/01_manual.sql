-- Method 1: Hand-authored INSERT statements (illustrative, fictional data).
-- Adds: 10 patients, 10 technicians, 10 tests, 10 orders, 20 order/test links.

INSERT INTO PATIENT (patient_id, full_name, birth_date, phone, insurance_provider) VALUES
(1, 'Sample Patient A', '1984-03-12', '000-000-0001', 'Clalit'),
(2, 'Sample Patient B', '1990-06-24', '000-000-0002', 'Maccabi'),
(3, 'Sample Patient C', '1977-11-09', '000-000-0003', 'Meuhedet'),
(4, 'Sample Patient D', '2001-02-18', NULL, 'Leumit'),
(5, 'Sample Patient E', '1968-08-30', '000-000-0005', 'Clalit'),
(6, 'Sample Patient F', '1998-05-17', '000-000-0006', 'Maccabi'),
(7, 'Sample Patient G', '1989-12-03', '000-000-0007', NULL),
(8, 'Sample Patient H', '1955-01-21', '000-000-0008', 'Meuhedet'),
(9, 'Sample Patient I', '2005-09-15', '000-000-0009', 'Leumit'),
(10, 'Sample Patient J', '1993-04-07', '000-000-0010', 'Clalit');

INSERT INTO LAB_TECHNICIAN (technician_id, employee_id, full_name, specialty, active) VALUES
(1, 5001, 'Sample Technician A', 'Hematology', 1),
(2, 5002, 'Sample Technician B', 'Biochemistry', 1),
(3, 5003, 'Sample Technician C', 'Microbiology', 1),
(4, 5004, 'Sample Technician D', 'Immunology', 1),
(5, 5005, 'Sample Technician E', 'Clinical Chemistry', 1),
(6, 5006, 'Sample Technician F', 'Hematology', 1),
(7, 5007, 'Sample Technician G', 'Biochemistry', 1),
(8, 5008, 'Sample Technician H', 'Microbiology', 1),
(9, 5009, 'Sample Technician I', 'Immunology', 1),
(10, 5010, 'Sample Technician J', 'Clinical Chemistry', 1);

INSERT INTO LAB_TEST (test_id, test_name, category, specimen_type, standard_price, active) VALUES
(1, 'Complete Blood Count', 'Hematology', 'Blood', 48.00, 1),
(2, 'Glucose', 'Biochemistry', 'Blood', 35.00, 1),
(3, 'Creatinine', 'Biochemistry', 'Blood', 42.00, 1),
(4, 'Sodium', 'Biochemistry', 'Blood', 30.00, 1),
(5, 'Potassium', 'Biochemistry', 'Blood', 30.00, 1),
(6, 'CRP', 'Immunology', 'Blood', 60.00, 1),
(7, 'TSH', 'Endocrinology', 'Blood', 95.00, 1),
(8, 'Vitamin D', 'Biochemistry', 'Blood', 110.00, 1),
(9, 'Liver Enzymes', 'Biochemistry', 'Blood', 75.00, 1),
(10, 'Urine Culture', 'Microbiology', 'Urine', 85.00, 1);

INSERT INTO LAB_ORDER
  (order_id, ordered_at, priority, order_status, requested_department, patient_id, technician_id) VALUES
(1, '2026-09-01 08:00:00', 1, 'completed', 'Emergency', 1, 1),
(2, '2026-09-01 08:30:00', 2, 'in_progress', 'Internal Medicine', 2, 2),
(3, '2026-09-01 09:00:00', 3, 'pending', 'Cardiology', 3, 3),
(4, '2026-09-01 09:30:00', 1, 'completed', 'Emergency', 4, 4),
(5, '2026-09-01 10:00:00', 2, 'in_progress', 'Internal Medicine', 5, 5),
(6, '2026-09-01 10:30:00', 3, 'pending', NULL, 6, 6),
(7, '2026-09-01 11:00:00', 1, 'completed', 'Surgery', 7, 7),
(8, '2026-09-01 11:30:00', 2, 'in_progress', 'Pediatrics', 8, 8),
(9, '2026-09-01 12:00:00', 3, 'pending', 'Internal Medicine', 9, 9),
(10, '2026-09-01 12:30:00', 1, 'completed', 'Emergency', 10, 10);

INSERT INTO CONTAINS (order_id, test_id, test_status, result_summary) VALUES
(1, 1, 'completed', 'Sample result within normal range'),
(1, 2, 'completed', 'Sample result within normal range'),
(2, 2, 'completed', 'Sample result within normal range'),
(2, 3, 'in_progress', 'Result not yet available'),
(3, 3, 'pending', 'Result not yet available'),
(3, 4, 'pending', 'Result not yet available'),
(4, 4, 'completed', 'Sample result within normal range'),
(4, 5, 'completed', 'Sample result within normal range'),
(5, 5, 'completed', 'Sample result within normal range'),
(5, 6, 'in_progress', 'Result not yet available'),
(6, 6, 'pending', 'Result not yet available'),
(6, 7, 'pending', 'Result not yet available'),
(7, 7, 'completed', 'Sample result within normal range'),
(7, 8, 'completed', 'Sample result within normal range'),
(8, 8, 'completed', 'Sample result within normal range'),
(8, 9, 'in_progress', 'Result not yet available'),
(9, 9, 'pending', 'Result not yet available'),
(9, 10, 'pending', 'Result not yet available'),
(10, 10, 'completed', 'Sample result within normal range'),
(10, 1, 'completed', 'Sample result within normal range');
