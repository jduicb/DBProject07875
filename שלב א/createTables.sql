-- Hospital Lab Management
-- PostgreSQL: create the five tables from the approved ERD/DSD.
-- Four base entities and one junction table (CONTAINS).
-- IDs are provided explicitly; no auto-generated IDs are added.

BEGIN;

-- Store each patient's identity, contact details and insurance provider for use across orders.
CREATE TABLE PATIENT
(
  patient_id INT NOT NULL,
  full_name VARCHAR(100) NOT NULL,
  birth_date DATE NOT NULL,
  phone VARCHAR(20),
  insurance_provider VARCHAR(100),
  PRIMARY KEY (patient_id)
);

-- Track laboratory technicians, their specialties and whether they are active.
CREATE TABLE LAB_TECHNICIAN
(
  technician_id INT NOT NULL,
  employee_id INT,
  full_name VARCHAR(100) NOT NULL,
  specialty VARCHAR(100),
  active INT NOT NULL,
  PRIMARY KEY (technician_id)
);

-- Assign each patient order to a technician and track its priority and progress.
CREATE TABLE LAB_ORDER
(
  order_id INT NOT NULL,
  ordered_at TIMESTAMP NOT NULL,
  priority INT NOT NULL,
  order_status VARCHAR(30) NOT NULL,
  requested_department VARCHAR(100),
  patient_id INT NOT NULL,
  technician_id INT NOT NULL,
  PRIMARY KEY (order_id),
  FOREIGN KEY (patient_id) REFERENCES PATIENT(patient_id),
  FOREIGN KEY (technician_id) REFERENCES LAB_TECHNICIAN(technician_id)
);

-- Catalog the available test types, required specimens and standard prices.
CREATE TABLE LAB_TEST
(
  test_id INT NOT NULL,
  test_name VARCHAR(100) NOT NULL,
  category VARCHAR(50) NOT NULL,
  specimen_type VARCHAR(50) NOT NULL,
  standard_price DECIMAL(10,2),
  active INT NOT NULL,
  PRIMARY KEY (test_id)
);

-- Record the status and result of each distinct test assigned to an order.
CREATE TABLE CONTAINS
(
  test_status VARCHAR(30) NOT NULL,
  result_summary TEXT NOT NULL,
  order_id INT NOT NULL,
  test_id INT NOT NULL,
  PRIMARY KEY (order_id, test_id),
  FOREIGN KEY (order_id) REFERENCES LAB_ORDER(order_id),
  FOREIGN KEY (test_id) REFERENCES LAB_TEST(test_id)
);

COMMIT;
