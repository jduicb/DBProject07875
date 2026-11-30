# צילומי מסך — שלוש שיטות האכלוס ובדיקת הנתונים

> חזרה ל־[README הראשי](../../../README.md) · [דוח שלב א׳](../../דוח%20שלב%20א.md)

הצילומים הבאים מתעדים את שלוש שיטות האכלוס ואת בדיקת השלמות והכמויות ב־PostgreSQL.

## שיטה 1 — הכנסת נתונים ידנית

תיעוד פקודות `INSERT` ידניות בטבלאות הפרויקט (מתחילת העבודה, לפני ההתאמה לאנגלית).

![קובץ פקודות INSERT ידניות](01-manual-inserts.png)

## שיטה 2 — יצירת נתונים ב־Python

צילום הרצת `02_generate_python_data.py` והפקת הקובץ `02_python_generated.sql` הכולל 5,940 רשומות.

![פלט יצירת נתונים ב־Python](02-python-generated.png)

## שיטה 3 — יצירה מובנית ב־PostgreSQL

צילום מקטע הקוד של `INSERT ... SELECT` ו־`generate_series`, המשמש ליצירת 19,000 הזמנות ו־38,000 שיוכי בדיקות.

![קוד generate_series](03-postgres-generate-series.png)

## בדיקת האכלוס והשלמות

הרצת `validateCounts.sql` מול PostgreSQL הראתה:

| טבלה | מספר שורות | תוצאה |
|---|---:|---|
| `PATIENT` | 2,000 | PASS |
| `LAB_TECHNICIAN` | 500 | PASS |
| `LAB_TEST` | 500 | PASS |
| `LAB_ORDER` | 20,000 | PASS |
| `CONTAINS` | 40,000 | PASS |

ארבע בדיקות לשלמות הקשרים החזירו אפס הפרות.

![תוצאות validateCounts.sql](04-validate-counts.png)

> **הערה:** הצילום של שיטה 1 מציג קטע מקובץ ה־`INSERT` הידני, הצילום של שיטה 2 מציג את הרצת מחולל ה־Python, הצילום של שיטה 3 מציג את קטע ה־`generate_series`, והצילום הרביעי מתעד את תוצאות הרצת `validateCounts.sql` בפועל על PostgreSQL. תיעוד הגיבוי והשחזור מופיע ב־[דוח שלב א׳](../../דוח%20שלב%20א.md#גיבוי-ושחזור) וב־[תיקיית הגיבוי](../../Backup/README.md).
