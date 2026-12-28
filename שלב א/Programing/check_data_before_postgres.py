"""Lightweight offline sanity check (not a PostgreSQL execution test).

Tests the real hand-written and Python-generated INSERT statements against an
in-memory SQLite database with foreign keys enabled. Checks the ID arithmetic
used by the PostgreSQL-native portion without claiming to execute its syntax.
"""

from pathlib import Path
import sqlite3


HERE = Path(__file__).resolve().parent
SCHEMA = HERE.parent / "createTables.sql"


# Check sample row counts and foreign keys in SQLite, then verify the IDs for the PostgreSQL load.
def main() -> None:
    conn = sqlite3.connect(":memory:")
    conn.execute("PRAGMA foreign_keys = ON")
    for source in (
        SCHEMA,
        HERE / "01_manual" / "01_manual.sql",
        HERE / "02_python" / "02_python_generated.sql",
    ):
        conn.executescript(source.read_text(encoding="utf-8"))

    expected = {
        "PATIENT": 2000,
        "LAB_TECHNICIAN": 500,
        "LAB_TEST": 500,
        "LAB_ORDER": 1000,
        "CONTAINS": 2000,
    }
    for table, count in expected.items():
        actual = conn.execute(f"SELECT COUNT(*) FROM {table}").fetchone()[0]
        assert actual == count, (table, actual, count)

    problems = conn.execute("PRAGMA foreign_key_check").fetchall()
    assert not problems, f"Foreign-key problems: {problems[:5]}"

    native_ids = set()
    for oid in range(1001, 20001):
        pid = ((oid * 37) % 2000) + 1
        tid = ((oid * 11) % 500) + 1
        assert 1 <= pid <= 2000 and 1 <= tid <= 500
        first = ((oid * 17) % 500) + 1
        second = ((oid * 17 + 1) % 500) + 1
        assert first != second
        native_ids.add((oid, first))
        native_ids.add((oid, second))

    assert len(native_ids) == 38000
    print("PASS: manual + Python SQL loaded; FK checks passed; PostgreSQL-native IDs validated")
    print("Expected PostgreSQL totals after method 3: 2000 / 500 / 500 / 20000 / 40000")


if __name__ == "__main__":
    main()
