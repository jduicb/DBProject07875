<div dir="rtl" align="center">

# שלב א׳ · תכנון מסד המעבדה ואכלוסו

[עמוד הפרויקט](../README.md) · **[דוח שלב א׳](דוח%20שלב%20א.md)** · [תג הגשה](https://github.com/jduicb/DBProject07875/tree/שלב_א)

[מודל הנתונים](#model) · [הקמה](#setup) · [בדיקת התוצאה](#verify) · [שחזור](#restore)

</div>

<div dir="rtl">

מטופל מגיע למעבדה עם הזמנה לשתי בדיקות. איפה שומרים את התוצאה של כל אחת מהן? ההזמנה נשמרת פעם אחת ב־`lab_order`, וכל בדיקה בה מקבלת שורה משלה ב־`contains`. כך אפשר לסיים בדיקה אחת בזמן שהשנייה עדיין ממתינה.

<a name="model"></a>

## מהמסכים למודל הנתונים

[אפיון המערכת](אפיון%20המערכת.md) · [אב־טיפוס ב־Google AI Studio](https://ai.studio/apps/15de2613-f77b-432a-8c01-6b9e2d9af1bd) · [מילון נתונים ונרמול ל־3NF](מילון%20נתונים.md)

| טבלה | הנתונים במסכי אב־הטיפוס | רשומות |
| ---: | ---: | ---: |
| `patient` | [פרטי המטופל](Screenshots/AIStudio/01-patients.png), תאריך לידה וספק ביטוח | 2,000 |
| `lab_technician` | [פרטי הטכנאי](Screenshots/AIStudio/03-technicians.png), התמחות ומצב פעילות | 500 |
| `lab_test` | [סוג הבדיקה](Screenshots/AIStudio/02-tests.png), הדגימה והמחיר התקני | 500 |
| `lab_order` | [פרטי ההזמנה](Screenshots/AIStudio/04-orders.png), המטופל, הטכנאי, המועד והקדימות | 20,000 |
| `contains` | [סטטוס ותוצאה](Screenshots/AIStudio/03-technicians.png) של בדיקה בהזמנה מסוימת | 40,000 |

**למה יש חמש טבלאות לארבע ישויות?** הזמנה יכולה לכלול כמה סוגי בדיקות, ואותו סוג בדיקה יכול להופיע בהזמנות רבות. טבלת הקשר `contains` מממשת את הקשר רבים־לרבים. המפתח המורכב `(order_id, test_id)` מונע רישום כפול של אותו סוג בדיקה באותה הזמנה.

<details>
<summary><strong>תרשימי ERD ו־DSD וההתאמות ל־PostgreSQL</strong></summary>

[תרשים ישויות וקשרים](ERD.png) · [מקור ERDPlus](hospital_laboratory.erdplus) · [תרשים הטבלאות](DSD.png) · [מקור הסכמה היחסית](hospital_laboratory-Relational%20Schema.erdplus)

![ארבע ישויות המעבדה והקשר בין הזמנה לסוג בדיקה](ERD.png)

תרשימי המקור נשמרו כפי שהופקו. [קובץ יצירת הטבלאות](createTables.sql) מגדיר את טיפוסי הנתונים והאילוצים בפועל. לדוגמה, `result_summary` סומן כאופציונלי ב־ERD ומוגדר `TEXT NOT NULL` במימוש. לבדיקות שטרם הושלמו הוזן הטקסט `Result not yet available`.

</details>

<a name="setup"></a>

## הקמה במסד ריק

אם בחרתם [לשחזר גיבוי](#restore), דלגו על היצירה והאכלוס. לבנייה מהמקור, פתחו PowerShell בשורש המאגר והפעילו את [שירות המעבדה](../compose.yaml).

<div dir="ltr">

```powershell
docker compose up -d postgres
docker exec postgres_db pg_isready -U admin -d my_database
```

</div>

כשהשרת מחזיר `accepting connections`, ודאו שהיעד הוא מסד ריק. העתיקו את התיקייה כולה. פקודות <code dir="ltr">\ir</code> בסקריפט האכלוס טוענות קבצים לפי נתיבים יחסיים, ולכן יש להריץ אותו ב־`psql`.

<div dir="ltr">

```powershell
docker exec postgres_db mkdir -p /tmp/stage_a
docker cp "./שלב א/." postgres_db:/tmp/stage_a/
docker exec postgres_db psql -U admin -d my_database -v ON_ERROR_STOP=1 -f /tmp/stage_a/createTables.sql -f /tmp/stage_a/insertTables.sql
```

</div>

[סקריפט האכלוס](insertTables.sql) בודק שכל חמש הטבלאות ריקות ומפעיל את שלוש השיטות בטרנזקציה אחת. קובץ הפלט של Python כבר כלול במאגר.

| שיטת אכלוס | תרומה לנתוני הדוגמה | רשומות |
| ---: | ---: | ---: |
| [פקודות ידניות](Programing/01_manual/01_manual.sql) | דוגמאות לכל חמש הטבלאות | 60 |
| [מחולל Python](Programing/02_python/02_generate_python_data.py) | [קובץ SQL מוכן לטעינה](Programing/02_python/02_python_generated.sql) | 5,940 |
| [יצירה במסד](Programing/03_postgres_native/03_postgres_native.sql) | יצירת 19,000 הזמנות ו־38,000 שיוכים עם `generate_series` | 57,000 |
| **סך הכול** | **נתוני דוגמה** | **63,000** |

<a name="verify"></a>

## איך בודקים שהאכלוס הצליח?

<div dir="ltr">

```powershell
docker exec postgres_db psql -U admin -d my_database -v ON_ERROR_STOP=1 -f /tmp/stage_a/Programing/validateCounts.sql
```

</div>

[בדיקת הכמויות והקשרים](Programing/validateCounts.sql) אמורה להחזיר **חמש תוצאות `PASS`** ו־**אפס הפרות בכל אחת מארבע בדיקות הקשרים**. לדוגמה, כל שיוך בדיקה צריך להפנות להזמנה קיימת ולסוג בדיקה קיים.

[צילום התוצאה](Screenshots/DataLoad/04-validate-counts.png) · [שלבי הטעינה בתמונות](Screenshots/DataLoad/README.md) · [מדריך האכלוס](Programing/README.md) · [שליפת כל הרשומות](selectAll.sql)

<a name="restore"></a>

## שחזור מגיבוי

[גיבוי המעבדה](Backup/backup_2026-11-02_pgadmin.backup) כולל את המבנה ואת הנתונים באנגלית. [מדריך השחזור](Backup/README.md) מדגים שחזור באמצעות `pg_restore` למסד בדיקה נפרד בשם `hospital_restore_test`. בשחזור שתועד במחשב נוסף התקבלו כל 63,000 הרשומות.

להמשך לשלב ב׳, התחברו למסד שבו טענתם את הנתונים. אם בחרתם במסד הבדיקה, השתמשו בשמו במקום `my_database`.

</div>

---

<div dir="rtl" align="center">

[כל שלבי הפרויקט](../README.md#stages) · [שלב ב׳ · שאילתות וביצועים](../שלב%20ב/README.md)

</div>
