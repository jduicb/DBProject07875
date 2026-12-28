"""Method 2: deterministic, standard-library-only synthetic hospital lab data.

Creates 02_python_generated.sql beside this script. All names, contacts and
results are fictional. The output can be submitted and run without Python.

Contributions:
  PATIENT         1990 (IDs 11..2000)
  LAB_TECHNICIAN   490 (IDs 11..500)
  LAB_TEST         490 (IDs 11..500)
  LAB_ORDER        990 (IDs 11..1000)
  CONTAINS        1980 (two distinct tests per order)
"""

from __future__ import annotations

from datetime import date, datetime, timedelta
from decimal import Decimal
from pathlib import Path
import random


OUTPUT = Path(__file__).with_name("02_python_generated.sql")
RNG = random.Random(20261019)

FIRST_NAMES = (
    "Uri", "Daniel", "Noam", "Itay", "Yael", "Tamar", "Shahar", "Ilan",
    "Michael", "Eyal", "Roni", "Adi", "Yuval", "Dafna", "Omer", "Lior",
)
LAST_NAMES = (
    "Cohen", "Levi", "Mizrahi", "Friedman", "Ben David", "Rosen", "Avraham",
    "Shapira", "Israeli", "Barak", "Goldstein", "Edri", "Yitzhak", "Refaeli",
)
PROVIDERS = ("Clalit", "Maccabi", "Meuhedet", "Leumit")
SPECIALTIES = ("Hematology", "Biochemistry", "Microbiology", "Immunology", "Clinical Chemistry")
DEPARTMENTS = ("Emergency", "Internal Medicine", "Surgery", "Pediatrics", "Cardiology", "Orthopedics")
CATEGORIES = ("Hematology", "Biochemistry", "Microbiology", "Immunology", "Endocrinology")
SPECIMENS = ("Blood", "Urine", "Saliva")


# Format a sample value as an SQL literal, preserving numbers and mapping None to NULL.
def sql_literal(value: object) -> str:
    """Escape every text literal; do not interpolate unescaped names into SQL."""
    if value is None:
        return "NULL"
    if isinstance(value, (int, Decimal)):
        return str(value)
    return "'" + str(value).replace("'", "''") + "'"


# Write each batch of rows as a single INSERT statement for the specified columns.
def emit_insert(out, table: str, columns: tuple[str, ...], rows: list[tuple], batch: int = 500) -> None:
    for start in range(0, len(rows), batch):
        part = rows[start : start + batch]
        out.write(f"INSERT INTO {table} ({', '.join(columns)}) VALUES\n")
        out.write(",\n".join("  (" + ", ".join(map(sql_literal, row)) + ")" for row in part))
        out.write(";\n\n")


# Combine a first and last name using the seeded random generator.
def make_name() -> str:
    return f"{RNG.choice(FIRST_NAMES)} {RNG.choice(LAST_NAMES)}"


# Cycle through three order statuses by order ID for a reproducible mix of cases.
def order_state(order_id: int) -> str:
    return ("completed", "in_progress", "pending")[order_id % 3]


# Derive each test status from the order status and its position within the order.
def test_state(order_status: str, ordinal: int) -> str:
    if order_status == "completed":
        return "completed"
    if order_status == "in_progress":
        return "completed" if ordinal == 0 else "in_progress"
    return "pending"


# Generate and validate the sample records, then export them in foreign key dependency order.
def main() -> None:
    patients = []
    for pid in range(11, 2001):
        birth = date(1945, 1, 1) + timedelta(days=RNG.randrange(24000))
        phone = None if pid % 13 == 0 else f"000-{pid:07d}"
        provider = None if pid % 37 == 0 else RNG.choice(PROVIDERS)
        patients.append((pid, make_name(), birth.isoformat(), phone, provider))

    technicians = []
    for tid in range(11, 501):
        technicians.append((tid, 5000 + tid, make_name(), RNG.choice(SPECIALTIES), 1))

    tests = []
    for test_id in range(11, 501):
        category = CATEGORIES[(test_id - 11) % len(CATEGORIES)]
        specimen = SPECIMENS[(test_id - 11) % len(SPECIMENS)]
        price = None if test_id % 29 == 0 else Decimal(25 + (test_id * 7) % 155) + Decimal("0.50")
        tests.append((test_id, f"Test {category} {test_id:03d}", category, specimen, price, 1))

    orders = []
    contains = []
    start_time = datetime(2025, 1, 1, 7, 30)
    for oid in range(11, 1001):
        status = order_state(oid)
        ordered_at = start_time + timedelta(minutes=oid * 73)
        department = None if oid % 17 == 0 else RNG.choice(DEPARTMENTS)
        orders.append((oid, ordered_at.isoformat(sep=" "), (oid % 3) + 1,
                       status, department, RNG.randint(1, 2000), RNG.randint(1, 500)))
        for ordinal in (0, 1):
            test_id = ((oid * 13 + ordinal) % 500) + 1
            status_for_test = test_state(status, ordinal)
            summary = "Fictional result within normal range" if status_for_test == "completed" else "Result not yet available"
            contains.append((oid, test_id, status_for_test, summary))

    assert len(patients) == 1990
    assert len(technicians) == 490
    assert len(tests) == 490
    assert len(orders) == 990
    assert len(contains) == 1980
    assert len({(r[0], r[1]) for r in contains}) == 1980, "Duplicate order/test links"

    with OUTPUT.open("w", encoding="utf-8", newline="\n") as out:
        out.write("-- Method 2: Python-generated INSERT data, deterministic seed 20261019.\n")
        out.write("-- Regenerate with: python 02_generate_python_data.py\n")
        out.write("-- Fictional data only. No schema changes.\n\n")
        emit_insert(out, "PATIENT",
                    ("patient_id", "full_name", "birth_date", "phone", "insurance_provider"), patients)
        emit_insert(out, "LAB_TECHNICIAN",
                    ("technician_id", "employee_id", "full_name", "specialty", "active"), technicians)
        emit_insert(out, "LAB_TEST",
                    ("test_id", "test_name", "category", "specimen_type", "standard_price", "active"), tests)
        emit_insert(out, "LAB_ORDER",
                    ("order_id", "ordered_at", "priority", "order_status", "requested_department", "patient_id", "technician_id"), orders)
        emit_insert(out, "CONTAINS",
                    ("order_id", "test_id", "test_status", "result_summary"), contains)

    print(f"Wrote {OUTPUT.name}: 1990 patients, 490 technicians, 490 tests, 990 orders, 1980 links")


if __name__ == "__main__":
    main()
