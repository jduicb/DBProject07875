# אכלוס נתונים ב־PostgreSQL — שלב א׳

> חזרה ל־[README הראשי](../../README.md) · [דוח שלב א׳](../דוח%20שלב%20א.md) · [מילון נתונים](../מילון%20נתונים.md)

תיקייה זו מרכזת את שלוש שיטות אכלוס הנתונים עבור הסכמה המאושרת ב־`createTables.sql`: ארבע ישויות בסיס (`PATIENT`, `LAB_TECHNICIAN`, `LAB_TEST`, `LAB_ORDER`) וטבלת קשר M:N אחת (`CONTAINS`). אין בקבצים שינויי סכמה, וכל הנתונים הם נתוני דוגמה פיקטיביים.

## שלוש שיטות האכלוס

| שיטה | תיקייה וקבצים | פירוט |
|---|---|---|
| 1. הזנה ידנית | [`01_manual/01_manual.sql`](01_manual/01_manual.sql) | פקודות `INSERT` ידניות ל־10 מטופלים, 10 טכנאים, 10 סוגי בדיקות, 10 הזמנות ו־20 שיוכי בדיקות |
| 2. יצירה ב־Python | [`02_python/02_generate_python_data.py`](02_python/02_generate_python_data.py), [`02_python/02_python_generated.sql`](02_python/02_python_generated.sql) | יצירה דטרמיניסטית של 5,940 רשומות ב־Python והפקת קובץ SQL מוכן להרצה |
| 3. PostgreSQL מובנה | [`03_postgres_native/03_postgres_native.sql`](03_postgres_native/03_postgres_native.sql) | יצירה בתוך מסד הנתונים באמצעות `generate_series` ו־`INSERT ... SELECT` (19,000 הזמנות ו־38,000 שיוכי בדיקות) |

שיטה 3 ממומשת ביצירה מובנית ישירה בתוך PostgreSQL (PostgreSQL native generation).

## תרומת כל שיטה לכמויות הנתונים

| טבלה | הזנה ידנית | Python | PostgreSQL (`generate_series`) | סה״כ |
|---|---:|---:|---:|---:|
| `PATIENT` | 10 | 1,990 | 0 | 2,000 |
| `LAB_TECHNICIAN` | 10 | 490 | 0 | 500 |
| `LAB_TEST` | 10 | 490 | 0 | 500 |
| `LAB_ORDER` | 10 | 990 | 19,000 | 20,000 |
| `CONTAINS` | 20 | 1,980 | 38,000 | 40,000 |
| **סה״כ** | **60** | **5,940** | **57,000** | **63,000** |

## הרצה ב־Windows PowerShell עם Docker

> **סביבת עבודה:** לפי [`compose.yaml`](../../compose.yaml) העדכני, הקונטיינר נקרא `postgres_db`, המשתמש הוא `admin` ומסד הנתונים הוא `my_database`. בהרצה המקורית של שלב א׳ שימש קונטיינר בשם `hospital-postgres`, המשתמש `postgres` והמסד `hospital`.
>
> **תנאי מוקדם:** הטבלאות קיימות וריקות (לאחר הרצת `שלב א/createTables.sql`). הסקריפט `insertTables.sql` בודק שהטבלאות ריקות ועוצר אם קיימים נתונים.

1. פתחו PowerShell משורש הריפוזיטורי והעתיקו את תיקיית שלב א׳ לקונטיינר:

   ```powershell
   docker cp ".\שלב א" postgres_db:/tmp/stage_a
   ```

2. הריצו את שלוש השיטות בטרנזקציה אחת מתוך `psql` (כדי שפקודות `\ir` יפעלו):

   ```powershell
   docker exec postgres_db psql -U admin -d my_database -v ON_ERROR_STOP=1 -f /tmp/stage_a/insertTables.sql
   ```

3. הריצו את בדיקות הכמות וקשרי המפתחות:

   ```powershell
   docker exec postgres_db psql -U admin -d my_database -v ON_ERROR_STOP=1 -f /tmp/stage_a/Programing/validateCounts.sql
   ```

4. כל חמש השורות צפויות להחזיר `PASS`, וארבע בדיקות הרשומות היתומות צפויות להחזיר `0` (כמתועד בצילום [`04-validate-counts.png`](../Screenshots/DataLoad/04-validate-counts.png)).

## תוכן הקבצים

- **סקריפט אכלוס ראשי:** [`insertTables.sql`](insertTables.sql) — מפעיל את שלוש השיטות בטרנזקציה אחת באמצעות `\ir`.
- **שיטה 1 (הזנה ידנית):** [`01_manual/01_manual.sql`](01_manual/01_manual.sql).
- **שיטה 2 (מחולל Python):** [`02_python/02_generate_python_data.py`](02_python/02_generate_python_data.py) (ספרייה סטנדרטית בלבד).
- **שיטה 2 (פלט SQL):** [`02_python/02_python_generated.sql`](02_python/02_python_generated.sql).
- **שיטה 3 (`generate_series`):** [`03_postgres_native/03_postgres_native.sql`](03_postgres_native/03_postgres_native.sql).
- **בדיקת כמויות וקשרים:** [`validateCounts.sql`](validateCounts.sql) — בדיקות כמות, מפתחות זרים והיעדר רשומות יתומות.
- **בדיקת תקינות מקומית:** [`check_data_before_postgres.py`](check_data_before_postgres.py) — בדיקה על SQLite לשיטות 1–2 ולמזהי שיטה 3.

## הערה על תרגום הנתונים לאנגלית (`04_translate_existing_data_to_english.sql`)

במהלך העבודה הורץ פעם אחת סקריפט המרה חד־פעמי (`04_translate_existing_data_to_english.sql`) להמרת הנתונים במסד הפעיל לאנגלית, ולאחר שכל שלוש שיטות המקור עודכנו ישירות לאנגלית הוסר סקריפט ההמרה מהמאגר. קובץ זה אינו קיים כיום בתיקיית `Programing/`, ובאכלוס מחדש ממסד ריק נעשה שימוש ישיר בשלושת קובצי האכלוס באנגלית.

הערכים בשדה `result_summary` עבור בדיקות שטרם הושלמו מכילים טקסט זמני (`'Result not yet available'`) במקום `NULL`, בהתאם לאילוץ `NOT NULL` בקובץ `createTables.sql`.
