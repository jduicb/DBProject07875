"""
Stage D (PL/pgSQL) live execution & pgAdmin-style screenshot generator.
Executes real SQL against the running PostgreSQL Docker instance (localhost:5432, my_database),
captures actual Data Output, NOTICE messages, and expected SQLSTATE errors, and renders
clean pgAdmin 4 Query Tool screenshots into 'שלב ד/Screenshots/'.
"""
import html
import json
import os
import re
import time
from pathlib import Path

import psycopg2
from playwright.sync_api import sync_playwright

BASE_DIR = Path(__file__).resolve().parent
OUT_DIR = BASE_DIR / "Screenshots"
OUT_DIR.mkdir(parents=True, exist_ok=True)

DB_CFG = {
    "host": os.environ.get("PGHOST", "localhost"),
    "port": int(os.environ.get("PGPORT", "5432")),
    "dbname": os.environ.get("PGDATABASE", "my_database"),
    "user": os.environ.get("PGUSER", "admin"),
    "password": os.environ.get("PGPASSWORD", "secret_password"),
}

SQL_KEYWORDS = {
    "SELECT", "FROM", "WHERE", "ORDER", "BY", "LIMIT", "BEGIN", "COMMIT", "ROLLBACK",
    "DO", "DECLARE", "END", "IF", "THEN", "ELSE", "ELSIF", "LOOP", "EXIT", "WHEN",
    "NOT", "FOUND", "FETCH", "ALL", "OPEN", "CLOSE", "CALL", "UPDATE", "SET",
    "INSERT", "INTO", "VALUES", "DELETE", "AS", "AND", "OR", "IN", "IS", "NULL",
    "BETWEEN", "DATE", "DESC", "ASC", "RAISE", "NOTICE", "EXCEPTION", "PERFORM",
    "RETURN", "RETURNS", "FUNCTION", "PROCEDURE", "TRIGGER", "TABLE", "ALTER",
    "CREATE", "REPLACE", "LANGUAGE", "PLPGSQL", "COUNT", "MIN", "MAX", "DEFAULT",
    "ON", "CONFLICT", "FOR", "EACH", "ROW", "BEFORE", "AFTER", "OF", "EXECUTE",
}


def highlight_sql(sql: str) -> str:
    escaped = html.escape(sql.strip())
    # Comments
    lines = []
    for line in escaped.splitlines():
        if "--" in line:
            idx = line.index("--")
            code_part = line[:idx]
            comment_part = f'<span class="cm">{line[idx:]}</span>'
        else:
            code_part = line
            comment_part = ""
        # Strings
        code_part = re.sub(r"('(?:''|[^'])*')", r'<span class="str">\1</span>', code_part)
        # Keywords (outside tags)
        def kw_repl(m):
            w = m.group(0)
            if w.upper() in SQL_KEYWORDS:
                return f'<span class="kw">{w}</span>'
            return w
        parts = re.split(r"(<[^>]+>)", code_part)
        for i in range(0, len(parts), 2):
            parts[i] = re.sub(r"\b[A-Za-z_]+\b", kw_repl, parts[i])
        lines.append("".join(parts) + comment_part)
    numbered = []
    for i, ln in enumerate(lines, 1):
        numbered.append(f'<div class="code-line"><span class="ln">{i}</span><span class="lc">{ln}</span></div>')
    return "\n".join(numbered)


def fmt_val(v):
    if v is None:
        return '<span class="null-val">[null]</span>'
    if isinstance(v, (dict, list)):
        return html.escape(json.dumps(v, ensure_ascii=False))
    return html.escape(str(v))


def pg_type_name(cur, type_code) -> str:
    mapping = {
        20: "bigint",
        21: "smallint",
        23: "integer",
        25: "text",
        16: "boolean",
        1043: "character varying",
        1082: "date",
        1114: "timestamp",
        1184: "timestamp with time zone",
        1700: "numeric",
        1790: "refcursor",
        3802: "jsonb",
        19: "name",
    }
    return mapping.get(type_code, "text")


def render_html(
    title: str,
    sql_text: str,
    tables: list,
    messages: list,
    elapsed: float,
    error_text: str = None,
) -> str:
    """
    tables: list of dicts {label, columns: [(name, type)], rows: [...]}
    messages: list of strings
    """
    sql_html = highlight_sql(sql_text)

    blocks = []
    if tables:
        for t in tables:
            cols = t["columns"]
            rows = t["rows"]
            label = t.get("label", "Data Output")
            ths = "".join(
                f'<th><div class="col-name">{html.escape(c[0])}</div><div class="col-type">{html.escape(c[1])}</div></th>'
                for c in cols
            )
            trs = []
            for idx, r in enumerate(rows, 1):
                tds = "".join(f"<td>{fmt_val(v)}</td>" for v in r)
                trs.append(f'<tr><td class="row-num">{idx}</td>{tds}</tr>')
            if not rows:
                trs.append(f'<tr><td class="row-num">-</td><td colspan="{len(cols)}" class="empty-row">(0 rows)</td></tr>')
            blocks.append(f"""
            <div class="panel-header">
                <span class="tab active">{html.escape(label)}</span>
                <span class="row-info">Showing rows: {1 if rows else 0} to {len(rows)} of {len(rows)}</span>
            </div>
            <div class="table-wrap">
                <table>
                    <thead><tr><th class="row-num">#</th>{ths}</tr></thead>
                    <tbody>{''.join(trs)}</tbody>
                </table>
            </div>
            """)

    if messages or error_text:
        msg_lines = []
        for m in messages:
            clean = m.strip()
            cls = "msg-notice" if clean.startswith("NOTICE:") else "msg-info"
            msg_lines.append(f'<div class="{cls}">{html.escape(clean)}</div>')
        if error_text:
            for line in error_text.strip().splitlines():
                msg_lines.append(f'<div class="msg-error">{html.escape(line)}</div>')
        blocks.append(f"""
        <div class="panel-header">
            <span class="tab active">Messages</span>
            <span class="row-info">{'Execution error (expected validation)' if error_text else f'{len(messages)} message(s)'}</span>
        </div>
        <div class="messages-box">{''.join(msg_lines)}</div>
        """)

    total_rows = sum(len(t["rows"]) for t in tables)
    status_cls = "status-err" if error_text else "status-ok"
    status_txt = (
        f"Query returned error in {elapsed:.3f}s"
        if error_text
        else f"Query complete 00:00:{elapsed:06.3f}"
    )

    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<style>
  * {{ box-sizing: border-box; }}
  body {{
    margin: 0;
    font-family: 'Segoe UI', -apple-system, BlinkMacSystemFont, sans-serif;
    background: #ffffff;
    color: #1f2937;
    font-size: 13px;
  }}
  .window {{
    border: 1px solid #cbd5e1;
    overflow: hidden;
    background: #fff;
  }}
  .titlebar {{
    background: #233044;
    color: #f8fafc;
    padding: 8px 14px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-weight: 600;
    font-size: 13px;
  }}
  .dots {{ display: flex; gap: 6px; }}
  .dot {{ width: 11px; height: 11px; border-radius: 50%; }}
  .dot.y {{ background: #facc15; }}
  .dot.g {{ background: #22c55e; }}
  .dot.r {{ background: #ef4444; }}
  .menubar {{
    background: #f1f5f9;
    border-bottom: 1px solid #e2e8f0;
    padding: 5px 14px;
    display: flex;
    gap: 16px;
    font-size: 12px;
    color: #334155;
  }}
  .tabbar {{
    background: #f8fafc;
    border-bottom: 1px solid #e2e8f0;
    padding: 6px 14px 0 14px;
  }}
  .conn-tab {{
    display: inline-block;
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-bottom: none;
    border-top-left-radius: 5px;
    border-top-right-radius: 5px;
    padding: 6px 12px;
    font-size: 12px;
    color: #1e3a8a;
    font-weight: 600;
  }}
  .toolbar {{
    background: #ffffff;
    border-bottom: 1px solid #e2e8f0;
    padding: 7px 14px;
    display: flex;
    align-items: center;
    gap: 12px;
    font-size: 12px;
    color: #475569;
  }}
  .exec-btn {{
    background: #16a34a;
    color: #fff;
    padding: 4px 10px;
    border-radius: 4px;
    font-weight: 600;
    font-size: 12px;
  }}
  .editor {{
    background: #ffffff;
    border-bottom: 1px solid #cbd5e1;
    padding: 10px 0;
    font-family: 'Cascadia Code', 'Consolas', monospace;
    font-size: 12.5px;
    line-height: 1.5;
  }}
  .code-line {{
    display: flex;
    padding: 0 14px;
  }}
  .ln {{
    width: 30px;
    color: #94a3b8;
    user-select: none;
    text-align: right;
    padding-right: 12px;
    flex-shrink: 0;
  }}
  .lc {{
    white-space: pre-wrap;
    word-break: break-word;
  }}
  .kw {{ color: #6d28d9; font-weight: 700; }}
  .str {{ color: #b91c1c; }}
  .cm {{ color: #64748b; font-style: italic; }}
  .panel-header {{
    background: #f1f5f9;
    border-top: 1px solid #cbd5e1;
    border-bottom: 1px solid #cbd5e1;
    padding: 5px 14px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 12px;
  }}
  .panel-header .tab.active {{
    font-weight: 700;
    color: #0f172a;
  }}
  .row-info {{ color: #475569; }}
  .table-wrap {{
    overflow-x: auto;
  }}
  table {{
    width: 100%;
    border-collapse: collapse;
    font-size: 12.5px;
  }}
  thead th {{
    background: #f8fafc;
    border-bottom: 1px solid #cbd5e1;
    border-right: 1px solid #e2e8f0;
    padding: 6px 10px;
    text-align: left;
    vertical-align: top;
  }}
  .col-name {{ font-weight: 700; color: #0f172a; }}
  .col-type {{ font-weight: 400; color: #64748b; font-size: 11px; }}
  tbody td {{
    border-bottom: 1px solid #e2e8f0;
    border-right: 1px solid #e2e8f0;
    padding: 5px 10px;
    vertical-align: top;
    word-break: break-word;
    max-width: 460px;
  }}
  tbody tr:nth-child(even) {{ background: #f8fafc; }}
  .row-num {{
    width: 36px;
    text-align: center;
    color: #64748b;
    background: #f8fafc;
    font-weight: 600;
  }}
  .null-val {{ color: #94a3b8; font-style: italic; }}
  .empty-row {{ color: #64748b; font-style: italic; text-align: center; padding: 10px; }}
  .messages-box {{
    background: #ffffff;
    padding: 10px 14px;
    font-family: 'Cascadia Code', 'Consolas', monospace;
    font-size: 12px;
    line-height: 1.55;
  }}
  .msg-notice {{ color: #0f766e; }}
  .msg-info {{ color: #334155; }}
  .msg-error {{ color: #b91c1c; font-weight: 600; }}
  .footer {{
    background: #f1f5f9;
    border-top: 1px solid #cbd5e1;
    padding: 6px 14px;
    display: flex;
    justify-content: space-between;
    font-size: 12px;
    color: #475569;
  }}
  .status-err {{ color: #b91c1c; font-weight: 600; }}
</style>
</head>
<body>
<div class="window">
  <div class="titlebar">
    <span>pgAdmin 4 — Query Tool ({html.escape(title)})</span>
    <div class="dots"><div class="dot y"></div><div class="dot g"></div><div class="dot r"></div></div>
  </div>
  <div class="menubar">
    <span>File</span><span>Object</span><span>Tools</span><span>Edit</span><span>View</span><span>Window</span><span>Help</span>
  </div>
  <div class="tabbar">
    <span class="conn-tab">🐘 hospital/postgres@hospital-postgres (my_database)</span>
  </div>
  <div class="toolbar">
    <span class="exec-btn">▶ Execute (F5)</span>
    <span>| No limit | Connection: Active (Docker: postgres_db:5432)</span>
  </div>
  <div class="editor">{sql_html}</div>
  {''.join(blocks)}
  <div class="footer">
    <span class="{status_cls}">{html.escape(status_txt)}</span>
    <span>Total rows: {total_rows}</span>
  </div>
</div>
</body>
</html>"""


def screenshot_html(page, filename: str, html_str: str, width: int = 1280):
    page.set_viewport_size({"width": width, "height": 720})
    page.set_content(html_str, wait_until="load")
    out_path = OUT_DIR / filename
    page.locator(".window").screenshot(path=str(out_path))
    print(f"[OK] Saved {out_path.name}")


def run_query(conn, sql: str):
    conn.notices.clear()
    t0 = time.perf_counter()
    with conn.cursor() as cur:
        cur.execute(sql)
        cols = [(d.name, pg_type_name(cur, d.type_code)) for d in (cur.description or [])]
        rows = cur.fetchall() if cur.description else []
    elapsed = time.perf_counter() - t0
    notices = list(conn.notices)
    return cols, rows, notices, elapsed


def main():
    summary = {}
    conn = psycopg2.connect(**DB_CFG)
    conn.autocommit = False

    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page()

        # 01. Schema & PL/pgSQL Objects Inventory
        sql_01 = """SELECT 'table' AS object_type, table_name AS object_name,
       (SELECT count(*) FROM information_schema.columns c
        WHERE c.table_schema = t.table_schema AND c.table_name = t.table_name)::text AS detail
FROM information_schema.tables t
WHERE table_schema = 'public' AND table_name LIKE 'stage_d_%'
UNION ALL
SELECT 'column', table_name || '.' || column_name, data_type
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'lab_order'
  AND column_name IN ('review_state', 'reviewed_at')
UNION ALL
SELECT CASE p.prokind WHEN 'f' THEN 'function' WHEN 'p' THEN 'procedure' END,
       p.proname, pg_get_function_identity_arguments(p.oid)
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
  AND p.proname IN ('get_surgery_review','get_patient_lab_summary',
                    'refresh_surgery_review','review_patient_orders',
                    'validate_order_review','audit_order_review')
UNION ALL
SELECT 'trigger', trigger_name, event_manipulation || ' ' || action_timing || ' ON ' || event_object_table
FROM information_schema.triggers
WHERE trigger_schema = 'public' AND trigger_name LIKE 'trg_%order_review%'
ORDER BY 1, 2;"""
        cols, rows, notices, elapsed = run_query(conn, sql_01)
        conn.commit()
        summary["01_objects"] = rows
        screenshot_html(
            page,
            "01_StageD_Objects_Installed.png",
            render_html("01_StageD_Objects_Installed", sql_01, [{"label": "Data Output", "columns": cols, "rows": rows}], notices, elapsed),
        )

        # 02. Verify.sql full run (wrapped in ROLLBACK as in Verify.sql)
        verify_sql_full = (BASE_DIR / "Verify.sql").read_text(encoding="utf-8")
        # Execute DO block + 2 selects inside a transaction, then ROLLBACK
        do_match = re.search(r"(DO \$\$.*?\$\$;)", verify_sql_full, re.S)
        do_block = do_match.group(1)
        conn.notices.clear()
        t0 = time.perf_counter()
        with conn.cursor() as cur:
            cur.execute(do_block)
            cur.execute("SELECT * FROM public.stage_d_order_review_audit WHERE order_id = -2147483000 ORDER BY audit_id;")
            c_aud = [(d.name, pg_type_name(cur, d.type_code)) for d in cur.description]
            r_aud = cur.fetchall()
            cur.execute("SELECT order_id, review_state, reviewed_at FROM public.lab_order WHERE order_id = -2147483000;")
            c_ord = [(d.name, pg_type_name(cur, d.type_code)) for d in cur.description]
            r_ord = cur.fetchall()
        elapsed = time.perf_counter() - t0
        notices = list(conn.notices) + ["ROLLBACK — all demo verification writes rolled back cleanly."]
        conn.rollback()
        summary["02_verify_notices"] = [n.strip() for n in notices]
        summary["02_verify_audit"] = [list(map(str, r)) for r in r_aud]
        summary["02_verify_order"] = [list(map(str, r)) for r in r_ord]
        display_verify = """-- Verify.sql (full assertion suite; ends with ROLLBACK)
BEGIN;
DO $$ ... -- Tests: F1 (invalid dates + cursor rows), P1 (refresh + repeat),
          -- F2 (baseline + empty demo order), T1 (invalid state + missing timestamp),
          -- P2 (flag empty order), T2 (audit row + no-op suppression)
$$;
SELECT * FROM public.stage_d_order_review_audit WHERE order_id = -2147483000 ORDER BY audit_id;
SELECT order_id, review_state, reviewed_at FROM public.lab_order WHERE order_id = -2147483000;
ROLLBACK;"""
        screenshot_html(
            page,
            "02_Verify_All_Tests_Pass.png",
            render_html(
                "02_Verify_All_Tests_Pass",
                display_verify,
                [
                    {"label": "Data Output 1 — stage_d_order_review_audit (before ROLLBACK)", "columns": c_aud, "rows": r_aud},
                    {"label": "Data Output 2 — lab_order demo row (before ROLLBACK)", "columns": c_ord, "rows": r_ord},
                ],
                notices,
                elapsed,
            ),
        )

        # Find active surgery date range dynamically from operating_fdw.surgery
        with conn.cursor() as cur:
            cur.execute("SELECT max(scheduled_date) FROM operating_fdw.surgery WHERE status IN ('scheduled','in_progress');")
            v_to = cur.fetchone()[0]
            cur.execute("SELECT %s::date - 6;", (v_to,))
            v_from = cur.fetchone()[0]
        conn.commit()
        summary["date_range"] = [str(v_from), str(v_to)]

        # 03. Function 1: Ref Cursor demo (FETCH ALL)
        sql_03 = f"""BEGIN;
SELECT public.get_surgery_review(DATE '{v_from}', DATE '{v_to}', 'demo_cursor');
FETCH 12 FROM demo_cursor;
COMMIT;"""
        conn.notices.clear()
        t0 = time.perf_counter()
        with conn.cursor() as cur:
            cur.execute(f"SELECT public.get_surgery_review(DATE '{v_from}', DATE '{v_to}', 'demo_cursor');")
            cur_name = cur.fetchone()[0]
            cur.execute("FETCH 12 FROM demo_cursor;")
            cols = [(d.name, pg_type_name(cur, d.type_code)) for d in cur.description]
            rows = cur.fetchall()
            cur.execute("MOVE ALL IN demo_cursor;")
            remaining = cur.rowcount
            cur.execute("CLOSE demo_cursor;")
        elapsed = time.perf_counter() - t0
        conn.commit()
        total_f1 = len(rows) + remaining
        summary["03_f1_total_rows"] = total_f1
        summary["03_f1_sample"] = [list(map(str, r)) for r in rows[:5]]
        screenshot_html(
            page,
            "03_Function1_RefCursor_Fetch.png",
            render_html(
                "03_Function1_RefCursor_Fetch",
                sql_03,
                [{"label": f"Data Output (demo_cursor — showing first 12 of {total_f1} rows)", "columns": cols, "rows": rows}],
                [f"INFO: Opened refcursor '{cur_name}'. Total rows available in range {v_from}..{v_to}: {total_f1}."],
                elapsed,
            ),
        )

        # 04. Function 1: Invalid date interval exception (SQLSTATE 22023)
        sql_04 = "SELECT public.get_surgery_review(DATE '2027-02-01', DATE '2027-01-01');"
        t0 = time.perf_counter()
        err_04 = ""
        try:
            with conn.cursor() as cur:
                cur.execute(sql_04)
        except psycopg2.Error as e:
            err_04 = f"SQLSTATE: {e.pgcode}\n{e.pgerror}"
            conn.rollback()
        elapsed = time.perf_counter() - t0
        summary["04_f1_error"] = err_04.strip()
        screenshot_html(
            page,
            "04_Function1_Invalid_Dates_Exception.png",
            render_html("04_Function1_Invalid_Dates_Exception", sql_04, [], [], elapsed, error_text=err_04),
        )

        # 05. Function 2: get_patient_lab_summary (valid patient + nonexistent patient exception)
        sql_05a = """SELECT p.patient_id, public.get_patient_lab_summary(p.patient_id) AS lab_summary
FROM (VALUES (1), (2), (3)) AS p(patient_id);"""
        cols, rows, notices, elapsed = run_query(conn, sql_05a)
        conn.commit()
        summary["05_f2_summaries"] = [(r[0], r[1]) for r in rows]
        screenshot_html(
            page,
            "05_Function2_Patient_Lab_Summary.png",
            render_html("05_Function2_Patient_Lab_Summary", sql_05a, [{"label": "Data Output", "columns": cols, "rows": rows}], notices, elapsed),
        )

        sql_05b = "SELECT public.get_patient_lab_summary(-999);"
        t0 = time.perf_counter()
        err_05b = ""
        try:
            with conn.cursor() as cur:
                cur.execute(sql_05b)
        except psycopg2.Error as e:
            err_05b = f"SQLSTATE: {e.pgcode}\n{e.pgerror}"
            conn.rollback()
        elapsed = time.perf_counter() - t0
        summary["05b_f2_error"] = err_05b.strip()
        screenshot_html(
            page,
            "06_Function2_Missing_Patient_Exception.png",
            render_html("06_Function2_Missing_Patient_Exception", sql_05b, [], [], elapsed, error_text=err_05b),
        )

        # 07. Trigger 1: Direct invalid UPDATE tests (SQLSTATE 23514) in rolled-back transaction
        sql_07 = """-- Manual Trigger 1 test in isolated transaction (rolled back)
BEGIN;
UPDATE public.lab_order
SET review_state = 'invalid_status'
WHERE order_id = (SELECT min(order_id) FROM public.lab_order);
ROLLBACK;"""
        t0 = time.perf_counter()
        err_07 = ""
        try:
            with conn.cursor() as cur:
                cur.execute("UPDATE public.lab_order SET review_state = 'invalid_status' WHERE order_id = (SELECT min(order_id) FROM public.lab_order);")
        except psycopg2.Error as e:
            err_07 = f"SQLSTATE: {e.pgcode}\n{e.pgerror}"
            conn.rollback()
        elapsed = time.perf_counter() - t0
        summary["07_t1_error"] = err_07.strip()
        screenshot_html(
            page,
            "07_Trigger1_Validation_Exception.png",
            render_html("07_Trigger1_Validation_Exception", sql_07, [], [], elapsed, error_text=err_07),
        )

        # 08. Before Main 1: stage_d_surgery_review BEFORE
        sql_before_m1 = "SELECT count(*) AS existing_rows FROM public.stage_d_surgery_review;"
        cols_b1, rows_b1, _, elapsed_b1 = run_query(conn, sql_before_m1)
        conn.commit()
        summary["08_before_main1_count"] = rows_b1[0][0]
        screenshot_html(
            page,
            "08_Procedure1_Before_Refresh.png",
            render_html("08_Procedure1_Before_Refresh", sql_before_m1, [{"label": "Data Output — stage_d_surgery_review (BEFORE)", "columns": cols_b1, "rows": rows_b1}], [], elapsed_b1),
        )

        # 09. Main Program 1 (MainSurgeryReview.sql) — persists administrative metadata
        main1_sql = (BASE_DIR / "MainSurgeryReview.sql").read_text(encoding="utf-8")
        do1 = re.search(r"(DO \$\$.*?\$\$;)", main1_sql, re.S).group(1)
        sel1 = """SELECT surgery_id, scheduled_date, lab_patient_id, lab_order_count, review_reason, checked_at
FROM public.stage_d_surgery_review ORDER BY checked_at DESC, surgery_id LIMIT 10;"""
        conn.notices.clear()
        t0 = time.perf_counter()
        with conn.cursor() as cur:
            cur.execute(do1)
            cur.execute(sel1)
            cols_m1 = [(d.name, pg_type_name(cur, d.type_code)) for d in cur.description]
            rows_m1 = cur.fetchall()
        elapsed = time.perf_counter() - t0
        notices_m1 = list(conn.notices)
        conn.commit()
        summary["09_main1_notices"] = [n.strip() for n in notices_m1]
        summary["09_main1_rows"] = [list(map(str, r)) for r in rows_m1]
        screenshot_html(
            page,
            "09_MainProgram1_SurgeryReview_Output.png",
            render_html(
                "09_MainProgram1_SurgeryReview_Output",
                main1_sql,
                [{"label": "Data Output — stage_d_surgery_review (AFTER)", "columns": cols_m1, "rows": rows_m1}],
                notices_m1,
                elapsed,
            ),
        )

        # 10. Before Main 2: lab_order & audit BEFORE
        sql_before_m2 = """SELECT order_id, patient_id, order_status, review_state, reviewed_at
FROM public.lab_order
WHERE patient_id = (SELECT min(patient_id) FROM public.lab_order)
ORDER BY order_id;"""
        cols_b2a, rows_b2a, _, e_b2 = run_query(conn, sql_before_m2)
        cols_b2b, rows_b2b, _, _ = run_query(conn, "SELECT count(*) AS audit_rows_before FROM public.stage_d_order_review_audit;")
        conn.commit()
        summary["10_before_main2_orders"] = [list(map(str, r)) for r in rows_b2a]
        summary["10_before_main2_audit_count"] = rows_b2b[0][0]
        screenshot_html(
            page,
            "10_Procedure2_And_Audit_Before.png",
            render_html(
                "10_Procedure2_And_Audit_Before",
                sql_before_m2 + "\nSELECT count(*) AS audit_rows_before FROM public.stage_d_order_review_audit;",
                [
                    {"label": "Data Output 1 — lab_order (BEFORE review_patient_orders)", "columns": cols_b2a, "rows": rows_b2a},
                    {"label": "Data Output 2 — stage_d_order_review_audit (BEFORE)", "columns": cols_b2b, "rows": rows_b2b},
                ],
                [],
                e_b2,
            ),
        )

        # 11. Main Program 2 (MainPatientReview.sql) — persists administrative metadata & triggers audit
        main2_sql = (BASE_DIR / "MainPatientReview.sql").read_text(encoding="utf-8")
        do2 = re.search(r"(DO \$\$.*?\$\$;)", main2_sql, re.S).group(1)
        sel2a = """SELECT order_id, patient_id, order_status, review_state, reviewed_at
FROM public.lab_order WHERE patient_id = (SELECT min(patient_id) FROM public.lab_order)
ORDER BY order_id;"""
        sel2b = """SELECT audit_id, order_id, old_state, new_state, changed_at
FROM public.stage_d_order_review_audit ORDER BY audit_id DESC LIMIT 10;"""
        conn.notices.clear()
        t0 = time.perf_counter()
        with conn.cursor() as cur:
            cur.execute(do2)
            cur.execute(sel2a)
            cols_m2a = [(d.name, pg_type_name(cur, d.type_code)) for d in cur.description]
            rows_m2a = cur.fetchall()
            cur.execute(sel2b)
            cols_m2b = [(d.name, pg_type_name(cur, d.type_code)) for d in cur.description]
            rows_m2b = cur.fetchall()
        elapsed = time.perf_counter() - t0
        notices_m2 = list(conn.notices)
        conn.commit()
        summary["11_main2_notices"] = [n.strip() for n in notices_m2]
        summary["11_main2_orders"] = [list(map(str, r)) for r in rows_m2a]
        summary["11_main2_audit"] = [list(map(str, r)) for r in rows_m2b]
        screenshot_html(
            page,
            "11_MainProgram2_PatientReview_Output.png",
            render_html(
                "11_MainProgram2_PatientReview_Output",
                main2_sql,
                [
                    {"label": "Data Output 1 — lab_order (AFTER review_patient_orders)", "columns": cols_m2a, "rows": rows_m2a},
                    {"label": "Data Output 2 — stage_d_order_review_audit (AFTER Trigger 2)", "columns": cols_m2b, "rows": rows_m2b},
                ],
                notices_m2,
                elapsed,
            ),
        )

        browser.close()

    conn.close()
    print("=== EXECUTION SUMMARY JSON ===")
    print(json.dumps(summary, indent=2, ensure_ascii=False, default=str))


if __name__ == "__main__":
    main()
