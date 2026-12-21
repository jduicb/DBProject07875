# Hospital Lab Management — פרויקט מסדי נתונים

מערכת לניהול פעילות מעבדת בית חולים — רישום מטופלים, ניהול טכנאים, קטלוג בדיקות והזמנות מעבדה — שנבנתה והורחבה בחמישה שלבים: מעיצוב ואכלוס מסד הנתונים, דרך שאילתות ואופטימיזציה, אינטגרציה עם אגף חדרי הניתוח באמצעות `postgres_fdw`, שכבת לוגיקה ב־`PL/pgSQL`, ועד ממשק Web מלא ב־React ו־Express.

| פרט | ערך |
| --- | --- |
| **מגישים** | יוסף כהן (216077875) · שלום זוהר (214337081) |
| **מערכת ויחידה** | `Hospital Lab Management` — מעבדת בית החולים (משולבת עם חדרי ניתוח) |
| **מסדי נתונים** | שני מסדי `PostgreSQL 18` (`my_database`, `operating_rooms`) מחוברים ב־`postgres_fdw` |
| **שכבת אפליקציה** | `React 19` · `TypeScript 7` · `Vite 8` · `Tailwind CSS 4` · `Express 4` · `node-postgres` |
| **אב־טיפוס (שלב א׳)** | [Google AI Studio](https://ai.studio/apps/15de2613-f77b-432a-8c01-6b9e2d9af1bd) |

---

## סיכום השלבים במבט אחד

| שלב | נושא | עיקרי העבודה | תג Git | דוח ומדריך |
| --- | --- | --- | --- | --- |
| **א׳** | עיצוב, בנייה ואכלוס | 5 טבלאות (`3NF`), 63,000 רשומות, גיבוי ושחזור | `שלב_א` | [דוח](שלב%20א/דוח%20שלב%20א.md) · [אפיון](שלב%20א/אפיון%20המערכת.md) · [מילון נתונים](שלב%20א/מילון%20נתונים.md) |
| **ב׳** | שאילתות, אילוצים ואינדקסים | 8 שאילתות `SELECT` (4 בשתי חלופות), 6 DML, 3 `CHECK`, 3 אינדקסי `B-tree` | `שלב_ב` | [דוח](שלב%20ב/דוח%20הפרויקט%20שלב%20ב.md) · [מדריך](שלב%20ב/README.md) |
| **ג׳** | אינטגרציה (`postgres_fdw`) | 2 מסדים נפרדים, 9 טבלאות זרות, קישור זהויות מאומת, 2 מבטים דו־כיווניים | `שלב_ג` | [דוח](שלב%20ג/דוח%20הפרויקט%20שלב%20ג.md) · [מדריך](שלב%20ג/README.md) |
| **ד׳** | תכנות `PL/pgSQL` | 2 פונקציות, 2 פרוצדורות, 2 טריגרים, 2 תוכניות ראשיות, 16 צילומי מסך | `שלב_ד` | [דוח](שלב%20ד/דוח%20הפרויקט%20שלב%20ד.md) · [מדריך](שלב%20ד/README.md) |
| **ה׳** | ממשק גרפי מלא (PR #1–#6) | אפליקציית Web מול שני המסדים, CRUD ל־15 טבלאות + 2 בקרה, 31/31 בדיקות, 14 צילומי מסך | ממתין לאישור תג `שלב_ה` | [דוח ומדריך](שלב%20ה/README.md) · [סקירת המשך](שלב%20ה/PR6_REVIEW.md) |

---

## ארכיטקטורת המערכת

```mermaid
flowchart LR
    UI["ממשק Web (React 19 + Vite)"] --> API["שרת REST API (Express 4)"]
    API --> LAB[("my_database\nמעבדה + PL/pgSQL\nקישור זהויות ובקרה")]
    API --> OR[("operating_rooms\nחדרי ניתוח (9 טבלאות)")]
    LAB -. "postgres_fdw\n(קריאה בלבד)" .-> OR
```

- **כתיבה למעבדה, קישור זהויות ובקרות:** מתבצעת ישירות מול `my_database`.
- **כתיבה לחדרי ניתוח:** מתבצעת ישירות מול `operating_rooms`; סכמת `operating_fdw` והמבטים המשולבים נשארים לקריאה בלבד (`operating_reader`).
- **תאום זהות בין מסדים:** נאכף באמצעות טריגר קישור בשלב ג׳ ונעילת `pg_advisory_xact_lock` בשכבת ה־API.

---

## תקציר שלבי הפרויקט

### שלב א׳ — עיצוב, בנייה ואכלוס

- **מטרה:** אפיון, מידול ואכלוס מסד נתונים מנורמל (`3NF`) למעבדת בית החולים.
- **מה בוצע:** 4 ישויות בסיס (`PATIENT`, `LAB_TECHNICIAN`, `LAB_ORDER`, `LAB_TEST`) וטבלת קשר M:N (`CONTAINS`); אכלוס של **63,000 רשומות** (60 ידנית, 5,940 ב־Python ו־57,000 ב־`generate_series`); גיבוי בפורמט `custom` ושחזור מאומת למסד `hospital_restore_test`.
- **תוצרים:** [דוח שלב א׳](שלב%20א/דוח%20שלב%20א.md) · [אפיון](שלב%20א/אפיון%20המערכת.md) · [מילון נתונים](שלב%20א/מילון%20נתונים.md) · [ERD](שלב%20א/ERD.png) · [DSD](שלב%20א/DSD.png) · [`createTables.sql`](שלב%20א/createTables.sql) · [`validateCounts.sql`](שלב%20א/Programing/validateCounts.sql) · [גיבוי](שלב%20א/Backup/backup_2026-11-02_pgadmin.backup) · **תג:** `שלב_א` (וגם `שלב-א`).

### שלב ב׳ — שאילתות, אילוצים, טרנזקציות ואינדקסים

- **מטרה:** פיתוח שאילתות עסקיות, אכיפת תקינות נתונים ומדידת ביצועים.
- **מה בוצע:** 8 שאילתות `SELECT` (4 מהן בשתי חלופות שקולות עם `EXPLAIN (ANALYZE, BUFFERS)`), 3 פקודות `UPDATE` ו־3 `DELETE` בטרנזקציות מבודדות (`BEGIN ... ROLLBACK`), 3 אילוצי `CHECK` חדשים, הדגמות `COMMIT`/`ROLLBACK` ו־3 אינדקסי `B-tree` עם מדידות לפני/אחרי.
- **תוצרים:** [דוח שלב ב׳](שלב%20ב/דוח%20הפרויקט%20שלב%20ב.md) · [מדריך](שלב%20ב/README.md) · [`Queries.sql`](שלב%20ב/Queries.sql) · [`Constraints.sql`](שלב%20ב/Constraints.sql) · [`RollbackCommit.sql`](שלב%20ב/RollbackCommit.sql) · [`Index.sql`](שלב%20ב/Index.sql) · [`backup2.dump`](שלב%20ב/backup2.dump) · **תג:** `שלב_ב`.

### שלב ג׳ — אינטגרציה באמצעות `postgres_fdw` ומבטים

- **מטרה:** שילוב מסד המעבדה עם מסד חדרי הניתוח (9 טבלאות, 20,000 ניתוחים) תוך שמירה על שני מסדים נפרדים.
- **מה בוצע:** יבוא 9 טבלאות זרות לסכמה `operating_fdw`, טבלת קישור זהויות מאומתת (`public.patient_identity_link`) עם טריגר בקרה, 2 מבטים דו־כיווניים (`v_lab_orders_with_surgical_history`, `v_surgeries_with_lab_context`), 4 שאילתות עסקיות, בדיקות רגרסיה ל־Q1–Q8 והדגמת קישור סינתטי ב־`ROLLBACK`.
- **תוצרים:** [דוח שלב ג׳](שלב%20ג/דוח%20הפרויקט%20שלב%20ג.md) · [מדריך](שלב%20ג/README.md) · [ERD משולב](שלב%20ג/images/combined_erd.png) · [DSD משולב](שלב%20ג/images/integrated_dsd.png) · [`Integrate.sql`](שלב%20ג/Integrate.sql) · [`Views.sql`](שלב%20ג/Views.sql) · [`RegressionCheck_StageB.sql`](שלב%20ג/RegressionCheck_StageB.sql) · [גיבוי מעבדה](שלב%20ג/backup3_lab.sql) · [גיבוי חדרי ניתוח](שלב%20ג/backup3_operating.dump) · **תג:** `שלב_ג` (וגם `stage-c-fdw`).

### שלב ד׳ — תכנות `PL/pgSQL`

- **מטרה:** הוספת שכבת בקרה מנהלית ותפעולית בתוך מסד הנתונים.
- **מה בוצע:** 2 פונקציות (`get_surgery_review` עם `REFCURSOR`, `get_patient_lab_summary` עם `JSONB`), 2 פרוצדורות (`refresh_surgery_review`, `review_patient_orders`), 2 טריגרים (`trg_validate_order_review`, `trg_audit_order_review`), 2 תוכניות ראשיות ו־16 צילומי מסך אמיתיים מ־`pgAdmin 4` (כולל 4 מצבי סיווג ב־`ROLLBACK`).
- **תוצרים:** [דוח שלב ד׳](שלב%20ד/דוח%20הפרויקט%20שלב%20ד.md) · [מדריך](שלב%20ד/README.md) · [`AlterTable.sql`](שלב%20ד/AlterTable.sql) · [`Install.sql`](שלב%20ד/Install.sql) · [`Verify.sql`](שלב%20ד/Verify.sql) · [`MainSurgeryReview.sql`](שלב%20ד/MainSurgeryReview.sql) · [`MainPatientReview.sql`](שלב%20ד/MainPatientReview.sql) · [גיבוי מעבדה](שלב%20ד/backup4/backup4_lab.sql) · [גיבוי חדרי ניתוח](שלב%20ד/backup4/backup4_operating.dump) · **תג:** `שלב_ד`.

### שלב ה׳ — ממשק גרפי וחיבור מקצה לקצה ל־PostgreSQL

- **מטרה:** בניית אפליקציית Web מלאה בעברית (`RTL`) מעל שני המסדים — ללא `mockData` וללא כתיבות מדומות.
- **מה בוצע (PR #1–#6 מוזגו ל־`main`):** מסך בית ו־10 מסכי עבודה (4 מסכי המעבדה המקוריים מחוברים לכתיבה אמיתית ויצירת הזמנה אטומית עם בדיקות, CRUD ל־5 טבלאות המעבדה ו־9 טבלאות חדרי הניתוח, קישור זהויות מאומת, שאילתות והדגמות שלב ב׳, ותוכניות/בקרות שלב ד׳), הצגת שמות במקום מזהי FK, טעינה לפי מפתח ועמודון שרת.
- **סטטוס אימות:** עברו כל הבדיקות המקומיות גם לאחר תיקוני ההמשך (`f1ea46b`): `npm ci` נקי (196 חבילות), **31/31** בדיקות יחידה ב־Node `v22.17.1`, `tsc --noEmit`, `vite build` ו־`vite preview`; שחזור `backup4` לשני מסדי `PostgreSQL 18` מבודדים ו־`Verify.sql` (שלבים ב׳–ד׳); וכן אימות E2E ב־Playwright (Chrome) של עדכון סטטוס נקודתי (`PATCH /api/lab/orders/status`) תחת שינוי מקבילי ושל כשל רענון מוזרק (`503`) לאחר `COMMIT`, בנוסף ל־14 צילומי המסך שנשמרו ב־PR #6 (`e212f37`). נותר לאשר מול המרצה את הניהול העקיף של טבלת `Audit` (ללא עריכה/מחיקה שרירותית) וליצור את תג `שלב_ה` לאחר אישור סופי.
- **תוצרים:** [דוח ומדריך שלב ה׳](שלב%20ה/README.md) · [קוד האפליקציה](שלב%20ה/App/) · [צילומי מסך (14)](שלב%20ה/Screenshots/) · [סקירת המשך PR #6](שלב%20ה/PR6_REVIEW.md).

---

## תצוגה מקדימה — המערכת הפעילה (שלב ה׳)

דוגמאות מצילומי המסך האמיתיים בתיקיית [`שלב ה/Screenshots/`](שלב%20ה/Screenshots/) (כל הנתונים פיקטיביים):

| מסך הבית וניווט ראשי | קישור מטופלים מאומת (שלב ג׳) | תוכניות ובקרות (שלב ד׳) |
| :---: | :---: | :---: |
| ![מסך הבית](שלב%20ה/Screenshots/01_home.png) | ![קישור מטופלים](שלב%20ה/Screenshots/08_identity_link_verified.png) | ![תוכנית ניתוחים](שלב%20ה/Screenshots/11_stage_d_surgery_program.png) |

---

## הוראות הפעלה מהירות

הסביבה הנוכחית מבוססת Docker Compose עם `PostgreSQL 18` ו־`pgAdmin 4`:

- **מסד המעבדה ([`compose.yaml`](compose.yaml)):** קונטיינר `postgres_db`, פורט `5432`, מסד `my_database`, משתמש `admin`.
- **ממשק ניהול (`pgAdmin 4`):** קונטיינר `pgadmin_web`, פורט `5050`.
- **מסד חדרי הניתוח ([`שלב ג/compose.stage_c.yaml`](שלב%20ג/compose.stage_c.yaml)):** שירות `operating_db`, פורט `5433`, מסד `operating_rooms`, משתמש `operating_admin` (ראו [`.env.example`](.env.example)).

### 1. הפעלת בסיסי הנתונים (PowerShell משורש המאגר)

```powershell
# מסד המעבדה ו-pgAdmin (שלבים א-ב)
docker compose up -d

# שני המסדים יחד (שלבים ג-ה)
$env:OPERATING_DB_PASSWORD = 'YOUR_STRONG_PRIVATE_PASSWORD'
docker compose -f compose.yaml -f ".\שלב ג\compose.stage_c.yaml" up -d
```

### 2. הפעלת ממשק שלב ה׳

לאחר יצירת `שלב ה/App/.env` מתוך [`שלב ה/App/.env.example`](שלב%20ה/App/.env.example) (ושחזור גיבויי שלב ד׳ אם המסדים ריקים — ראו [מדריך שלב ה׳](שלב%20ה/README.md)):

```powershell
# טרמינל 1 — שרת ה-API (פורט 3001)
cd "שלב ה/App"
npm ci
npm run api

# טרמינל 2 — ממשק Vite (פורט 3000)
cd "שלב ה/App"
npm run dev
```

פתחו `http://127.0.0.1:3000`. לפירוט בדיקות קבלה ו־`npm run preview` ראו את [מדריך שלב ה׳](שלב%20ה/README.md).

> **הערות סביבה ואבטחה:** הרצות המקור של שלבים א׳–ב׳ בוצעו היסטורית על `PostgreSQL 17` (`hospital-postgres`, מסד `hospital`). קובצי סודות מקומיים (`.env`, `*.local.sql`) מוחרגים ממעקב Git באמצעות [`.gitignore`](.gitignore) ו־[`שלב ג/.gitignore`](שלב%20ג/.gitignore).

---

<details>
<summary><strong>צילומי מסך מאב־הטיפוס ההיסטורי (שלב א׳ — Google AI Studio)</strong></summary>

נתונים פיקטיביים להדגמת התכנון הראשוני בלבד:

**ניהול הזמנות**

![מסך ניהול הזמנות](שלב%20א/Screenshots/AIStudio/04-orders.png)

**ניהול מטופלים**

![מסך ניהול מטופלים](שלב%20א/Screenshots/AIStudio/01-patients.png)

**קטלוג בדיקות**

![מסך קטלוג בדיקות](שלב%20א/Screenshots/AIStudio/02-tests.png)

**עובדי מעבדה וביצוע בדיקות**

![מסך עובדי מעבדה](שלב%20א/Screenshots/AIStudio/03-technicians.png)

</details>
