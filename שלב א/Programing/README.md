# Hospital Lab Management — אכלוס נתונים ב־PostgreSQL

החבילה מיועדת לסכמה שאושרה והוקמה: ארבע ישויות (`PATIENT`, `LAB_TECHNICIAN`, `LAB_TEST`, `LAB_ORDER`) וטבלת קשר N:M אחת (`CONTAINS`). **אין בקבצים שינויי סכמה.** כל הנתונים פיקטיביים.

## שלוש שיטות האכלוס

| שיטה | קובץ | פירוט |
|---|---|---|
| 1. כתיבה ידנית | `01_manual.sql` | פקודות `INSERT` שנכתבו ידנית ל־10 מטופלים, 10 טכנאים, 10 סוגי בדיקות, 10 הזמנות ו־20 קשרי בדיקה להזמנה |
| 2. Python | `02_generate_python_data.py` ו־`02_python_generated.sql` | יצירת 5,940 רשומות פיקטיביות באופן דטרמיניסטי באמצעות Python והפקת SQL |
| 3. PostgreSQL מובנה | `03_postgres_native.sql` | שימוש ב־`generate_series` וב־`INSERT ... SELECT` ליצירת 19,000 הזמנות ו־38,000 קשרי בדיקה להזמנה |

שיטה 3 היא שיטה עצמאית ליצירה בתוך מסד הנתונים, **לא** נתונים שהופקו ב־Mockaroo. יש להציג אותה במפורש למרצה כ־PostgreSQL native generation, ולוודא שהיא מתקבלת במסגרת האפשרות להשתמש בשיטה עצמאית.

## מספרי הרשומות הצפויים

| טבלה | ידני | Python | PostgreSQL | סה״כ |
|---|---:|---:|---:|---:|
| PATIENT | 10 | 1,990 | 0 | 2,000 |
| LAB_TECHNICIAN | 10 | 490 | 0 | 500 |
| LAB_TEST | 10 | 490 | 0 | 500 |
| LAB_ORDER | 10 | 990 | 19,000 | 20,000 |
| CONTAINS | 20 | 1,980 | 38,000 | 40,000 |
| **סה״כ** | **60** | **5,940** | **57,000** | **63,000** |

## הרצה ב־Windows PowerShell עם Docker

**לפני הרצה:** לוודא שהטבלאות קיימות וריקות. הקובץ `insertTables.sql` בודק זאת ועוצר אם הוא מוצא נתונים. לא להריץ `dropTables.sql` כדי לעקוף את הבדיקה.

1. חלץ את ה־ZIP. פתח PowerShell בתיקייה שמכילה את התיקייה `HospitalLab_Data_Load`.
2. העתק את כל התיקייה לקונטיינר:

   ```powershell
   docker cp .\HospitalLab_Data_Load hospital-postgres:/tmp/
   ```

3. הרץ את כל שלוש השיטות, בתוך טרנזקציה אחת:

   ```powershell
   docker exec hospital-postgres psql -U postgres -d hospital -v ON_ERROR_STOP=1 -f /tmp/HospitalLab_Data_Load/insertTables.sql
   ```

4. בדוק כמויות וקשרים:

   ```powershell
   docker exec hospital-postgres psql -U postgres -d hospital -v ON_ERROR_STOP=1 -f /tmp/HospitalLab_Data_Load/validateCounts.sql
   ```

5. ודא שכל חמש השורות מסומנות `PASS` ושבכל בדיקות היתמות הערך הוא `0`.

## תוכן הקבצים

- `insertTables.sql` — סקריפט ראשי הכולל את שלוש השיטות. משתמש בפקודת `\ir` של `psql`, ולכן יש להריץ באמצעות `psql -f`.
- `01_manual.sql` — שיטה 1.
- `02_generate_python_data.py` — קוד מקור ליצירת שיטה 2 באמצעות ספריית Python הסטנדרטית בלבד.
- `02_python_generated.sql` — תוצר מוכן להפעלה של שיטה 2. אין חובה להריץ Python אצלך כי התוצר כבר כלול.
- `03_postgres_native.sql` — שיטה 3.
- `validateCounts.sql` — בדיקות כמות, מפתחות זרים והיעדר רשומות יתומות.
- `check_data_before_postgres.py` — בדיקה מקומית אופציונלית של נתוני השיטות 1–2 ושל חישובי המזהים בשיטה 3. אינה מחליפה בדיקה אמיתית ב־PostgreSQL.

## תיעוד להגשה

צלם מסך של שלוש השיטות בנפרד: קוד ה־INSERT הידני, הרצת Python עם הודעת יצירת הקובץ, וקוד `generate_series` של PostgreSQL. צלם גם את תוצאות `validateCounts.sql`, שמור את הקבצים בתיקיות המתאימות להגשה, והסבר בדוח כיצד עובדת כל שיטה.

הנתונים לא נלקחו ממערכת בית חולים אמיתית. ה־`result_summary` עבור בדיקה שטרם הושלמה מכיל טקסט זמני ולא `NULL`, כדי לכבד את אילוץ `NOT NULL` בסכמה המאושרת.
