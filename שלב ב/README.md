# שלב ב׳ — שאילתות, אילוצים, טרנזקציות ואינדקסים

> חזרה ל־[README הראשי](../README.md) · 👉 **[לקריאת דוח הפרויקט המלא של שלב ב׳ (כולל מטרה ותועלת מורחבת)](דוח%20הפרויקט%20שלב%20ב.md)**

## שער

- **שמות המגישים:** יוסף כהן; שלום זוהר
- **תעודות זהות:** יוסף כהן — 216077875; שלום זוהר — 214337081
- **שם המערכת:** `Hospital Lab Management` — מערכת לניהול מעבדת בית חולים
- **היחידה הנבחרת:** מעבדת בית החולים
- **סביבת עבודה:** `PostgreSQL 17` / `PostgreSQL 18` / `pgAdmin 4` / `Docker`
- **מועד תיעוד ההרצות:** 03.11.2026
- **מקור הנתונים:** מסד שלב א׳ (נתונים פיקטיביים — 63,000 רשומות)
- **תג הגשה:** `שלב_ב`
- **קישור לאב הטיפוס ב־Google AI Studio:** [Hospital Lab Management](https://ai.studio/apps/15de2613-f77b-432a-8c01-6b9e2d9af1bd)

> כל הצילומים במסמך זה נלקחו מתוך סביבת `PostgreSQL` / `pgAdmin 4` ומאומתים מול הנתונים. קובץ הגיבוי המעודכן `backup2.dump` (כ־424KB) נמצא בתיקיית שלב ב׳, נבדק ושוחזר בהצלחה מלאה.
> לפירוט המלא של המטרות העסקיות וההסברים המורחבים ראו את [**דוח הפרויקט המלא של שלב ב׳**](דוח%20הפרויקט%20שלב%20ב.md).

## תוכן עניינים

- [מטרת השלב והסכמה](#1-מטרת-השלב-והסכמה)
- [8 שאילתות SELECT והשוואות](#2-שאילתות-select)
- [3 שאילתות UPDATE ו־3 DELETE](#3-שאילתות-update-וdelete)
- [3 אילוצים חדשים](#4-אילוצים-חדשים--constraintssql)
- [טרנזקציות ROLLBACK ו־COMMIT](#5-טרנזקציות--rollbackcommitsql)
- [3 אינדקסים ומדידות](#6-שלושה-אינדקסים--indexsql)
- [קובץ הגיבוי](#7-גיבוי-שלב-ב--backup2dump)
- [התאמה למסכי המערכת](#8-התאמה-למסכי-המערכת-וסיכום)

## 1. מטרת השלב והסכמה

בשלב זה ביצענו תשאול עסקי של נתוני מעבדת בית החולים, בדקנו דרכי ניסוח חלופיות, הוספנו אילוצי איכות נתונים ואינדקסים ובחנו טרנזקציות. בסיס הנתונים כולל `PATIENT`, `LAB_TECHNICIAN`, `LAB_ORDER`, `LAB_TEST`, וטבלת הקשר `CONTAINS`. ספירות המסד שנבדקו בפועל, וגם אומתו לאחר שחזור הגיבוי, הן: 2,000 מטופלים, 500 טכנאים, 500 סוגי בדיקות, 20,000 הזמנות ו־40,000 שיוכי בדיקות (63,000 רשומות בסך הכול).

![ספירת רשומות במסד הנתונים](Screenshots/00_Database_Row_Counts.png)

השאילתות תוכננו להשתלב במסכי המערכת: ניהול מטופלים, ניהול הזמנות, קטלוג בדיקות וניהול עובדי מעבדה.

## 2. שאילתות SELECT

להלן 8 שאילתות עסקיות; ארבע הראשונות ממומשות בשתי צורות שקולות. `LIMIT 5` משמש לתיעוד הצילום בלבד; ב־GUI ניתן להחליף זאת בעימוד או בסינון.

### שאילתה Q1 — מטופלים עם לפחות חמש הזמנות

**מסך יעד:** ניהול מטופלים.

**דרך א׳ — `JOIN` + `LEFT JOIN` + `GROUP BY` + `HAVING`:**

```sql
SELECT p.patient_id, p.full_name,
       COUNT(DISTINCT o.order_id) AS order_count,
       COUNT(c.test_id) AS test_count
FROM patient p
JOIN lab_order o ON o.patient_id = p.patient_id
LEFT JOIN contains c ON c.order_id = o.order_id
GROUP BY p.patient_id, p.full_name
HAVING COUNT(DISTINCT o.order_id) >= 5
ORDER BY order_count DESC, p.patient_id
LIMIT 5;
```

**דרך ב׳ — תתי־שאילתות מתואמות:**

```sql
SELECT p.patient_id, p.full_name,
       (SELECT COUNT(*) FROM lab_order o
        WHERE o.patient_id = p.patient_id) AS order_count,
       (SELECT COUNT(*) FROM lab_order o
        JOIN contains c ON c.order_id = o.order_id
        WHERE o.patient_id = p.patient_id) AS test_count
FROM patient p
WHERE (SELECT COUNT(*) FROM lab_order o
       WHERE o.patient_id = p.patient_id) >= 5
ORDER BY order_count DESC, p.patient_id
LIMIT 5;
```

**הבדל בין הדרכים ושקילות:** בצורה א׳ מצרפים הזמנות למטופל ומצרפים את `contains` באמצעות `LEFT JOIN` (כדי לספור גם הזמנות ללא בדיקות משויכות ולהבטיח שקילות מלאה לצורה ב׳ לפי הסכמה). בצורה ב׳ מפעילים תתי־שאילתות מתואמות לחישוב שתי הספירות. א׳ נמנעת מחישובים חוזרים; ב׳ סורקת תת־שאילתה עבור כל מטופל. אין לקבוע מי יעילה יותר לפני `EXPLAIN ANALYZE`.

**תוצאות אמת:** A (`LEFT JOIN`, נמדדה על `PostgreSQL 18`) = **70.102 ms**; B (נמדדה על `PostgreSQL 17` ב־03.11.2026) = **1953.078 ms**. במדידה זו דרך A מהירה משמעותית. התוצאות המצולמות של שתי החלופות זהות, והשקילות אומתה גם עבור הזמנה ללא בדיקות בטרנזקציית `ROLLBACK`. זהו ניסוי יחיד, ואין להכליל ממנו לכל מסד או להרצה אחרת.

**תיעוד מצולם:**

**תוצאה A**

![תוצאה A](Screenshots/Q1_A_Result.png)

**תוצאה B**

![תוצאה B](Screenshots/Q1_B_Result.png)

**EXPLAIN A**

![EXPLAIN A](Screenshots/Q1_A_Explain_Analyze.png)

**EXPLAIN B**

![EXPLAIN B](Screenshots/Q1_B_Explain_Analyze.png)



### שאילתה Q2 — סוגי בדיקות פעילות שמופיעים בהזמנות שהושלמו

**מסך יעד:** קטלוג בדיקות.

**דרך א׳ — EXISTS:**

```sql
SELECT t.test_id, t.test_name, t.category, t.standard_price
FROM lab_test t
WHERE t.active = 1
  AND EXISTS (
    SELECT 1
    FROM contains c
    JOIN lab_order o ON o.order_id = c.order_id
    WHERE c.test_id = t.test_id
      AND c.test_status = 'completed'
      AND o.order_status = 'completed'
  )
ORDER BY t.test_id
LIMIT 5;
```

**דרך ב׳ — JOIN + DISTINCT:**

```sql
SELECT DISTINCT t.test_id, t.test_name, t.category, t.standard_price
FROM lab_test t
JOIN contains c ON c.test_id = t.test_id
JOIN lab_order o ON o.order_id = c.order_id
WHERE t.active = 1
  AND c.test_status = 'completed'
  AND o.order_status = 'completed'
ORDER BY t.test_id
LIMIT 5;
```

**הבדל בין הדרכים:** EXISTS בודקת קיום של התאמה בלבד, בלי צורך להפיק כפילויות. JOIN עשוי להרחיב כל סוג בדיקה לכמה שורות ולכן מחייב DISTINCT. לרוב EXISTS מועמד טבעי לבדיקת קיום, אך תוכנית הביצוע בפועל היא הקובעת.

**תוצאות אמת ב־03.11.2026:** A = **0.113 ms**; B = **20.192 ms**. במדידה זו דרך A מהירה יותר (יחס הזמנים ≈178.7). התוצאות המצולמות זהות. זהו ניסוי יחיד, ואין להכליל ממנו לכל מסד או להרצה אחרת.

**תיעוד מצולם:**

**תוצאה A**

![תוצאה A](Screenshots/Q2_A_Result_EXISTS.png)

**תוצאה B**

![תוצאה B](Screenshots/Q2_B_Result_JOIN_DISTINCT.png)

**EXPLAIN A**

![EXPLAIN A](Screenshots/Q2_A_Explain_Analyze_EXISTS.png)

**EXPLAIN B**

![EXPLAIN B](Screenshots/Q2_B_Explain_Analyze_JOIN_DISTINCT.png)



### שאילתה Q3 — טכנאים עם לפחות עשרים הזמנות ומספר המטופלים השונים שטופלו

**מסך יעד:** עובדי מעבדה.

**דרך א׳ — צירוף ואז קיבוץ:**

```sql
SELECT tech.technician_id, tech.full_name, tech.specialty,
       COUNT(*) AS order_count,
       COUNT(DISTINCT p.patient_id) AS patient_count
FROM lab_technician tech
JOIN lab_order o ON o.technician_id = tech.technician_id
JOIN patient p ON p.patient_id = o.patient_id
GROUP BY tech.technician_id, tech.full_name, tech.specialty
HAVING COUNT(*) >= 20
ORDER BY order_count DESC, tech.technician_id
LIMIT 5;
```

**דרך ב׳ — קיבוץ בתת־שאילתה ואז צירוף:**

```sql
SELECT tech.technician_id, tech.full_name, tech.specialty,
       s.order_count, s.patient_count
FROM lab_technician tech
JOIN (
    SELECT o.technician_id, COUNT(*) AS order_count,
           COUNT(DISTINCT p.patient_id) AS patient_count
    FROM lab_order o
    JOIN patient p ON p.patient_id = o.patient_id
    GROUP BY o.technician_id
    HAVING COUNT(*) >= 20
) s ON s.technician_id = tech.technician_id
ORDER BY s.order_count DESC, tech.technician_id
LIMIT 5;
```

**הבדל בין הדרכים:** בשתי הדרכים מבוצעים קיבוץ וספירת הזמנות ומטופלים שונים. בדרך ב׳ מתבצע הקיבוץ לפני הצירוף החיצוני לטבלת הטכנאים; האופטימייזר יכול לפעמים להגיע לתוכנית דומה בשתיהן.

**תוצאות אמת ב־03.11.2026:** A = **17.921 ms**; B = **11.160 ms**. במדידה זו דרך B מהירה יותר (יחס הזמנים ≈1.61). התוצאות המצולמות זהות. זהו ניסוי יחיד, ואין להכליל ממנו לכל מסד או להרצה אחרת.

**תיעוד מצולם:**

**תוצאה A**

![תוצאה A](Screenshots/Q3_A_Result_JOIN_GROUP_BY.png)

**תוצאה B**

![תוצאה B](Screenshots/Q3_B_Result_Derived_Subquery.png)

**EXPLAIN A**

![EXPLAIN A](Screenshots/Q3_A_Explain_Analyze_JOIN_GROUP_BY.png)

**EXPLAIN B**

![EXPLAIN B](Screenshots/Q3_B_Explain_Analyze_Derived_Subquery.png)



### שאילתה Q4 — הזמנות שמחירן הכולל גדול מהממוצע של מחירי ההזמנות

**מסך יעד:** ניהול הזמנות.

**דרך א׳ — CTE ותת־שאילתה לממוצע:**

```sql
WITH order_totals AS (
    SELECT o.order_id, o.ordered_at, p.full_name AS patient_name,
           SUM(COALESCE(t.standard_price, 0)) AS total_price
    FROM lab_order o
    JOIN patient p ON p.patient_id = o.patient_id
    JOIN contains c ON c.order_id = o.order_id
    JOIN lab_test t ON t.test_id = c.test_id
    GROUP BY o.order_id, o.ordered_at, p.full_name
)
SELECT order_id, ordered_at, patient_name,
       ROUND(total_price, 2) AS total_price
FROM order_totals
WHERE total_price > (SELECT AVG(total_price) FROM order_totals)
ORDER BY total_price DESC, order_id
LIMIT 5;
```

**דרך ב׳ — פונקציית חלון לממוצע:**

```sql
SELECT order_id, ordered_at, patient_name,
       ROUND(total_price, 2) AS total_price
FROM (
    SELECT totals.*, AVG(total_price) OVER () AS avg_order_price
    FROM (
        SELECT o.order_id, o.ordered_at, p.full_name AS patient_name,
               SUM(COALESCE(t.standard_price, 0)) AS total_price
        FROM lab_order o
        JOIN patient p ON p.patient_id = o.patient_id
        JOIN contains c ON c.order_id = o.order_id
        JOIN lab_test t ON t.test_id = c.test_id
        GROUP BY o.order_id, o.ordered_at, p.full_name
    ) totals
) scored
WHERE total_price > avg_order_price
ORDER BY total_price DESC, order_id
LIMIT 5;
```

**הבדל בין הדרכים:** הדרך הראשונה מחשבת סכום הזמנה ומסננת מול AVG של כלל סכומי ההזמנות מתוך CTE. השנייה מחשבת את הממוצע בעזרת חלון OVER(). לא להניח איזו מהירה יותר ללא מדידת תוכנית הביצוע.

**תוצאות אמת ב־03.11.2026:** A = **52.908 ms**; B = **51.856 ms**. במדידה זו דרך B מהירה יותר (יחס הזמנים ≈1.02). התוצאות המצולמות זהות. זהו ניסוי יחיד, ואין להכליל ממנו לכל מסד או להרצה אחרת.

**תיעוד מצולם:**

**תוצאה A**

![תוצאה A](Screenshots/Q4_A_Result_CTE.png)

**תוצאה B**

![תוצאה B](Screenshots/Q4_B_Result_Window.png)

**EXPLAIN A**

![EXPLAIN A](Screenshots/Q4_A_Explain_Analyze_CTE.png)

**EXPLAIN B**

![EXPLAIN B](Screenshots/Q4_B_Explain_Analyze_Window.png)



### שאילתה Q5 — התפלגות הזמנות ובדיקות לפי שנה, חודש וסטטוס

**מסך יעד:** ניהול הזמנות.

```sql
SELECT EXTRACT(YEAR FROM o.ordered_at)::int AS order_year,
       EXTRACT(MONTH FROM o.ordered_at)::int AS order_month,
       o.order_status,
       COUNT(DISTINCT o.order_id) AS order_count,
       COUNT(c.test_id) AS test_count
FROM lab_order o
JOIN patient p ON p.patient_id = o.patient_id
JOIN contains c ON c.order_id = o.order_id
WHERE p.insurance_provider IS NOT NULL
GROUP BY EXTRACT(YEAR FROM o.ordered_at),
         EXTRACT(MONTH FROM o.ordered_at), o.order_status
ORDER BY order_year DESC, order_month DESC, order_status
LIMIT 5;
```

**הסבר:** השאילתה מחברת בין הזמנות, מטופלים ושיוכי בדיקות, סופרת הזמנות ייחודיות ובדיקות, ומקבצת לפי השנה, החודש והסטטוס. נכללות הזמנות של מטופלים שספק הביטוח שלהם ידוע.

**תוצאת ההרצה — חמש שורות:**

![צילום הרצה ותוצאה](Screenshots/Q5_Result_Monthly_Orders.png)


### שאילתה Q6 — פירוט הזמנות בימים 1–7 בכל חודש, כולל מטופל, טכנאי, כמות בדיקות ומחיר

**מסך יעד:** ניהול הזמנות.

```sql
SELECT o.order_id, o.ordered_at,
       p.full_name AS patient_name,
       tech.full_name AS technician_name,
       COUNT(c.test_id) AS test_count,
       ROUND(SUM(COALESCE(t.standard_price, 0)), 2) AS total_price
FROM lab_order o
JOIN patient p ON p.patient_id = o.patient_id
JOIN lab_technician tech ON tech.technician_id = o.technician_id
JOIN contains c ON c.order_id = o.order_id
JOIN lab_test t ON t.test_id = c.test_id
WHERE EXTRACT(DAY FROM o.ordered_at) BETWEEN 1 AND 7
GROUP BY o.order_id, o.ordered_at, p.full_name, tech.full_name
ORDER BY o.ordered_at DESC, o.order_id
LIMIT 5;
```

**הסבר:** השאילתה משלבת חמש טבלאות כדי להציג למשתמש את פרטי ההזמנה, שם המטופל והטכנאי, מספר הבדיקות והסכום המחושב. `EXTRACT(DAY...)` מגביל להזמנות שנוצרו בימים 1–7 בחודש.

**תוצאת ההרצה — חמש שורות:**

![צילום הרצה ותוצאה](Screenshots/Q6_Result_Order_Details.png)


### שאילתה Q7 — בדיקות נפוצות לפי מחלקה וכמות הבדיקות שהושלמו

**מסך יעד:** קטלוג בדיקות.

```sql
SELECT COALESCE(o.requested_department, 'Unknown') AS department,
       t.test_name, t.category,
       COUNT(*) AS requested_count,
       COUNT(*) FILTER (WHERE c.test_status = 'completed') AS completed_count
FROM lab_order o
JOIN contains c ON c.order_id = o.order_id
JOIN lab_test t ON t.test_id = c.test_id
WHERE o.order_status IN ('completed', 'in_progress')
GROUP BY COALESCE(o.requested_department, 'Unknown'),
         t.test_id, t.test_name, t.category
ORDER BY requested_count DESC, department, t.test_name
LIMIT 5;
```

**הסבר:** מחברים הזמנות לסוגי הבדיקות, מסכמים ביקוש לפי מחלקה וסוג בדיקה, וסופרים בנפרד כמה בדיקות הושלמו באמצעות `FILTER`. המידע מסייע לזהות עומסים ובדיקות נפוצות במחלקות.

**תוצאת ההרצה — חמש שורות:**

![צילום הרצה ותוצאה](Screenshots/Q7_Result_Tests_By_Department.png)


### שאילתה Q8 — אחוז השלמת בדיקות לכל טכנאי

**מסך יעד:** עובדי מעבדה.

```sql
SELECT tech.technician_id, tech.full_name, tech.specialty,
       COUNT(c.test_id) AS total_tests,
       COUNT(c.test_id) FILTER (WHERE c.test_status = 'completed') AS completed_tests,
       COALESCE(ROUND(
           100.0 * COUNT(c.test_id) FILTER (WHERE c.test_status = 'completed')
           / NULLIF(COUNT(c.test_id), 0), 2), 0) AS completion_pct
FROM lab_technician tech
LEFT JOIN lab_order o ON o.technician_id = tech.technician_id
LEFT JOIN contains c ON c.order_id = o.order_id
GROUP BY tech.technician_id, tech.full_name, tech.specialty
ORDER BY completion_pct DESC, total_tests DESC, tech.technician_id
LIMIT 5;
```

**הסבר:** מצרפים טכנאים להזמנות ולבדיקות שלהם וסופרים בדיקות שהושלמו. שיעור ההשלמה הוא 100 כפול מספר הבדיקות שהושלמו חלקי כלל הבדיקות; `NULLIF` מונע חלוקה באפס ו־`COALESCE` מחזיר אפס בהיעדר בדיקות.

**תוצאת ההרצה — חמש שורות:**

![צילום הרצה ותוצאה](Screenshots/Q8_Result_Technician_Completion.png)


## 3. שאילתות UPDATE ו־DELETE

כל שש הדוגמאות נמצאות בקובץ `Queries.sql` אחרי שאילתות ה־SELECT. כל דוגמה כוללת `BEGIN`, שאילתת BEFORE, פקודת שינוי עם `RETURNING`, שאילתת AFTER ו־`ROLLBACK`. זו הדגמה שאינה משאירה שינוי קבוע; צילום לפני/אחרי נעשה לפני ה־ROLLBACK.

### עדכון U1 — UPDATE: קביעת עדיפות גבוהה להזמנות דוגמה של מטופלי Maccabi

**התוצאה שנצפתה:** בצילום רואים שעדיפויות הזמנות 2 ו־6 השתנו מ־2 ו־3 ל־1.


```sql
BEGIN;
-- BEFORE
SELECT o.order_id, p.full_name, o.priority
FROM lab_order o JOIN patient p ON p.patient_id = o.patient_id
WHERE o.order_id BETWEEN 1 AND 10 AND p.insurance_provider = 'Maccabi'
ORDER BY o.order_id;
-- UPDATE (expected example matches: orders 2 and 6)
UPDATE lab_order o SET priority = 1
FROM patient p
WHERE o.patient_id = p.patient_id
  AND p.insurance_provider = 'Maccabi'
  AND o.order_id BETWEEN 1 AND 10
  AND o.priority <> 1
RETURNING o.order_id, o.priority AS new_priority;
-- AFTER
SELECT o.order_id, p.full_name, o.priority
FROM lab_order o JOIN patient p ON p.patient_id = o.patient_id
WHERE o.order_id BETWEEN 1 AND 10 AND p.insurance_provider = 'Maccabi'
ORDER BY o.order_id;
ROLLBACK;
```

**תיעוד לפני השינוי, הרצת הפקודה ואחרי השינוי:**

**לפני**

![לפני](Screenshots/U1_Before.png)

**פקודת Update ותוצאת RETURNING**

![פקודת Update ותוצאת RETURNING](Screenshots/U1_Update_Returning.png)

**אחרי**

![אחרי](Screenshots/U1_After.png)

ההרצה בוצעה בתוך טרנזקציה והסתיימה ב־`ROLLBACK`, ולכן השינוי לא נשמר במסד.

### עדכון U2 — UPDATE: העלאת מחיר 10% לבדיקות המשויכות להזמנות 1, 4, 7

**התוצאה שנצפתה:** בתוצאה שש בדיקות התייקרו ב־10% (למשל, 48.00 ל־52.80).


```sql
BEGIN;
-- BEFORE
SELECT test_id, test_name, standard_price
FROM lab_test WHERE test_id IN
(SELECT test_id FROM contains WHERE order_id IN (1, 4, 7))
ORDER BY test_id;
-- UPDATE
UPDATE lab_test t
SET standard_price = ROUND(t.standard_price * 1.10, 2)
WHERE t.standard_price IS NOT NULL
  AND t.test_id IN (
    SELECT c.test_id FROM contains c
    JOIN lab_order o ON o.order_id = c.order_id
    WHERE o.order_id IN (1, 4, 7)
      AND o.order_status = 'completed'
  )
RETURNING t.test_id, t.test_name, t.standard_price AS new_price;
-- AFTER
SELECT test_id, test_name, standard_price
FROM lab_test WHERE test_id IN
(SELECT test_id FROM contains WHERE order_id IN (1, 4, 7))
ORDER BY test_id;
ROLLBACK;
```

**תיעוד לפני השינוי, הרצת הפקודה ואחרי השינוי:**

**לפני**

![לפני](Screenshots/U2_Before.png)

**פקודת Update ותוצאת RETURNING**

![פקודת Update ותוצאת RETURNING](Screenshots/U2_Update_Returning.png)

**אחרי**

![אחרי](Screenshots/U2_After.png)

ההרצה בוצעה בתוך טרנזקציה והסתיימה ב־`ROLLBACK`, ולכן השינוי לא נשמר במסד.

### עדכון U3 — UPDATE: סימון בדיקות בתהליך מתוך הזמנות דוגמה כבוצעו

**התוצאה שנצפתה:** שלוש בדיקות עברו מ־`in_progress` ל־`completed`; שאר הבדיקות שנכללו בצילום נשארו כפי שהיו.


```sql
BEGIN;
-- BEFORE
SELECT order_id, test_id, test_status, result_summary
FROM contains WHERE order_id IN (2, 5, 8)
ORDER BY order_id, test_id;
-- UPDATE
UPDATE contains c
SET test_status = 'completed', result_summary = 'Demo result verified'
WHERE c.order_id IN (2, 5, 8)
  AND c.test_status = 'in_progress'
  AND EXISTS (
    SELECT 1 FROM lab_order o
    WHERE o.order_id = c.order_id AND o.order_status = 'in_progress'
  )
RETURNING c.order_id, c.test_id, c.test_status AS new_status, c.result_summary;
-- AFTER
SELECT order_id, test_id, test_status, result_summary
FROM contains WHERE order_id IN (2, 5, 8)
ORDER BY order_id, test_id;
ROLLBACK;
```

**תיעוד לפני השינוי, הרצת הפקודה ואחרי השינוי:**

**לפני**

![לפני](Screenshots/U3_Before.png)

**פקודת Update ותוצאת RETURNING**

![פקודת Update ותוצאת RETURNING](Screenshots/U3_Update_Returning.png)

**אחרי**

![אחרי](Screenshots/U3_After.png)

ההרצה בוצעה בתוך טרנזקציה והסתיימה ב־`ROLLBACK`, ולכן השינוי לא נשמר במסד.

### מחיקה D1 — DELETE: מחיקת בדיקות ממתינות מהזמנה 3

**התוצאה שנצפתה:** שתי רשומות בדיקה ממתינות נמחקו מהזמנה 3, והחיפוש לאחר המחיקה החזיר אפס שורות.


```sql
BEGIN;
-- BEFORE
SELECT c.order_id, c.test_id, c.test_status
FROM contains c WHERE c.order_id = 3 ORDER BY c.test_id;
-- DELETE
DELETE FROM contains c
WHERE c.order_id = 3
  AND c.test_status = 'pending'
  AND EXISTS (
    SELECT 1 FROM lab_order o
    WHERE o.order_id = c.order_id AND o.order_status = 'pending'
  )
RETURNING c.order_id, c.test_id, c.test_status;
-- AFTER
SELECT c.order_id, c.test_id, c.test_status
FROM contains c WHERE c.order_id = 3 ORDER BY c.test_id;
ROLLBACK;
```

**תיעוד לפני השינוי, הרצת הפקודה ואחרי השינוי:**

**לפני**

![לפני](Screenshots/D1_Before.png)

**פקודת Delete ותוצאת RETURNING**

![פקודת Delete ותוצאת RETURNING](Screenshots/D1_Delete_Returning.png)

**אחרי**

![אחרי](Screenshots/D1_After.png)

ההרצה בוצעה בתוך טרנזקציה והסתיימה ב־`ROLLBACK`, ולכן השינוי לא נשמר במסד.

### מחיקה D2 — DELETE: מחיקת בדיקות ממתינות מהזמנות 6 ו־9

**התוצאה שנצפתה:** ארבע רשומות בדיקה ממתינות נמחקו מהזמנות 6 ו־9, והחיפוש לאחר המחיקה החזיר אפס שורות.


```sql
BEGIN;
-- BEFORE
SELECT c.order_id, c.test_id, c.test_status
FROM contains c WHERE c.order_id IN (6, 9) ORDER BY c.order_id, c.test_id;
-- DELETE with USING join
DELETE FROM contains c
USING lab_order o
WHERE o.order_id = c.order_id
  AND o.order_id IN (6, 9)
  AND o.order_status = 'pending'
  AND c.test_status = 'pending'
RETURNING c.order_id, c.test_id, c.test_status;
-- AFTER
SELECT c.order_id, c.test_id, c.test_status
FROM contains c WHERE c.order_id IN (6, 9) ORDER BY c.order_id, c.test_id;
ROLLBACK;
```

**תיעוד לפני השינוי, הרצת הפקודה ואחרי השינוי:**

**לפני**

![לפני](Screenshots/D2_Before.png)

**פקודת Delete ותוצאת RETURNING**

![פקודת Delete ותוצאת RETURNING](Screenshots/D2_Delete_Returning.png)

**אחרי**

![אחרי](Screenshots/D2_After.png)

ההרצה בוצעה בתוך טרנזקציה והסתיימה ב־`ROLLBACK`, ולכן השינוי לא נשמר במסד.

### מחיקה D3 — DELETE: מחיקת הזמנה ממתינה וישנה ללא בדיקות

**התוצאה שנצפתה:** נוצרה הזמנת דוגמה ללא בדיקות (9000001), היא נמחקה לפי התנאי, והחיפוש לאחר המחיקה החזיר אפס שורות.


```sql
BEGIN;
-- Create a temporary-for-this-transaction demo order with no tests.
-- It will never persist, even if the DELETE matches.
INSERT INTO lab_order
(order_id, ordered_at, priority, order_status, requested_department, patient_id, technician_id)
VALUES (9000001, TIMESTAMP '2025-01-01 08:00:00', 3, 'pending', 'Demo', 1, 1);
-- BEFORE
SELECT o.order_id, o.ordered_at, o.order_status, p.full_name AS patient_name
FROM lab_order o JOIN patient p ON p.patient_id = o.patient_id
WHERE o.order_id = 9000001;
-- DELETE with a correlated NOT EXISTS
DELETE FROM lab_order o
WHERE o.order_id = 9000001
  AND o.order_status = 'pending'
  AND o.ordered_at < DATE '2026-01-01'
  AND NOT EXISTS (SELECT 1 FROM contains c WHERE c.order_id = o.order_id)
RETURNING o.order_id, o.ordered_at, o.order_status;
-- AFTER
SELECT o.order_id, o.ordered_at, o.order_status
FROM lab_order o WHERE o.order_id = 9000001;
ROLLBACK;
```

**תיעוד לפני השינוי, הרצת הפקודה ואחרי השינוי:**

**לפני**

![לפני](Screenshots/D3_Before.png)

**פקודת Delete ותוצאת RETURNING**

![פקודת Delete ותוצאת RETURNING](Screenshots/D3_Delete_Returning.png)

**אחרי**

![אחרי](Screenshots/D3_After.png)

ההרצה בוצעה בתוך טרנזקציה והסתיימה ב־`ROLLBACK`, ולכן השינוי לא נשמר במסד.



## 4. אילוצים חדשים — `Constraints.sql`

שלושת האילוצים נוספו באמצעות `ALTER TABLE ... ADD CONSTRAINT ... CHECK`, בלי לשנות את תרשים ה־ERD, בהתאם לדרישות שלב ב׳. האילוצים משלימים את המפתחות הראשיים, המפתחות הזרים ו־`NOT NULL` שהיו קיימים משלב א׳.

| אילוץ | מוטיבציה ותועלת | דוגמת ערך אסור |
|---|---|---|
| `chk_lab_order_priority_b` | מאפשר רק דחיפות 1–3, לשמירת סדר עדיפות תקין | `priority = 9` |
| `chk_lab_test_nonnegative_price_b` | מונע מחיר שלילי; מחירים `NULL` עדיין מותרים לפי הסכמה | `standard_price = -1` |
| `chk_lab_technician_active_b` | מגביל דגל פעילות ל־0 או 1 | `active = 7` |

**קוד הוספת האילוצים:**

```sql
ALTER TABLE lab_order
ADD CONSTRAINT chk_lab_order_priority_b
CHECK (priority BETWEEN 1 AND 3);

ALTER TABLE lab_test
ADD CONSTRAINT chk_lab_test_nonnegative_price_b
CHECK (standard_price >= 0);

ALTER TABLE lab_technician
ADD CONSTRAINT chk_lab_technician_active_b
CHECK (active IN (0, 1));
```

**תיעוד ביצוע `ALTER TABLE`:**

![הוספת אילוצים ב־ALTER TABLE](Screenshots/C_Constraints_Alter_Table_Executed.png)

### בדיקת הפרה C1 — עדיפות לא חוקית

```sql
INSERT INTO lab_order
(order_id, ordered_at, priority, order_status,
 requested_department, patient_id, technician_id)
VALUES (9000002, NOW(), 9, 'pending', 'Demo', 1, 1);
```

**התוצאה:** PostgreSQL סירב להכניס את הרשומה והחזיר `SQLSTATE 23514`, עם שם האילוץ `chk_lab_order_priority_b`.

![שגיאת CHECK עבור עדיפות 9](Screenshots/C1_Priority_Violation.png)

### בדיקת הפרה C2 — מחיר שלילי

```sql
INSERT INTO lab_test
(test_id, test_name, category, specimen_type, standard_price, active)
VALUES (9000002, 'Demo Test', 'Biochemistry', 'Blood', -1, 1);
```

**התוצאה:** `SQLSTATE 23514`, הפרה של `chk_lab_test_nonnegative_price_b`.

![שגיאת CHECK עבור מחיר שלילי](Screenshots/C2_Negative_Price_Violation.png)

### בדיקת הפרה C3 — דגל פעילות לא תקין

```sql
INSERT INTO lab_technician
(technician_id, employee_id, full_name, specialty, active)
VALUES (9000002, 9999999, 'Demo Technician', 'Hematology', 7);
```

**התוצאה:** `SQLSTATE 23514`, הפרה של `chk_lab_technician_active_b`.

![שגיאת CHECK עבור active=7](Screenshots/C3_Technician_Active_Violation.png)

**מסקנה:** כל שלושת האילוצים מנעו הכנסת נתונים שאינם עומדים בכללי המערכת. הנתונים הפסולים לא נשמרו במסד.

## 5. טרנזקציות — `RollbackCommit.sql`

מטרת ההדגמות היא להראות את ההבדל בין ביטול שינויים שלא אושרו (`ROLLBACK`) ובין אישור השינוי והמשך שמירתו (`COMMIT`).

### 5.1 הדגמת ROLLBACK

הזמנה 1 התחילה עם עדיפות `1`. בתוך טרנזקציה שינינו את העדיפות ל־`3`, ואז ביצענו `ROLLBACK` והעדיפות חזרה ל־`1`.

```sql
SELECT order_id, priority AS priority_before
FROM lab_order WHERE order_id = 1;
BEGIN;
UPDATE lab_order o
SET priority = 3
WHERE o.order_id = 1
  AND EXISTS (SELECT 1 FROM patient p WHERE p.patient_id = o.patient_id)
RETURNING o.order_id, o.priority AS priority_after_update;
SELECT order_id, priority AS priority_in_transaction
FROM lab_order WHERE order_id = 1;
ROLLBACK;
SELECT order_id, priority AS priority_after_rollback
FROM lab_order WHERE order_id = 1;
```

| שלב | ערך עדיפות |
|---|---:|
| לפני UPDATE | 1 |
| לאחר UPDATE ולפני ROLLBACK | 3 |
| לאחר ROLLBACK | **1** |

**לפני העדכון**

![ROLLBACK: לפני עדכון](Screenshots/Rollback_Before.png)

**הרצת UPDATE**

![ROLLBACK: הרצת UPDATE](Screenshots/Rollback_Update_Returning.png)

**מצב במהלך הטרנזקציה**

![ROLLBACK: לפני הפקודה](Screenshots/Rollback_Before_Rollback.png)

**מצב אחרי ROLLBACK**

![ROLLBACK: הערך חזר](Screenshots/Rollback_After_Rollback.png)

### 5.2 הדגמת COMMIT

הזמנה 2 התחילה עם עדיפות `2`. בתוך טרנזקציה שינינו אותה ל־`1`, וביצענו `COMMIT`. בדיקת ה־SELECT לאחר מכן הראתה שהערך נשאר `1`.

```sql
SELECT order_id, priority AS priority_before
FROM lab_order WHERE order_id = 2;
BEGIN;
UPDATE lab_order o
SET priority = CASE WHEN o.priority = 1 THEN 2 ELSE 1 END
WHERE o.order_id = 2
  AND EXISTS (SELECT 1 FROM patient p WHERE p.patient_id = o.patient_id)
RETURNING o.order_id, o.priority AS priority_after_update;
SELECT order_id, priority AS priority_in_transaction
FROM lab_order WHERE order_id = 2;
COMMIT;
SELECT order_id, priority AS priority_after_commit
FROM lab_order WHERE order_id = 2;
```

| שלב | ערך עדיפות |
|---|---:|
| לפני UPDATE | 2 |
| לאחר UPDATE ולפני COMMIT | 1 |
| לאחר COMMIT | **1** |

**לפני העדכון**

![COMMIT: לפני עדכון](Screenshots/Commit_Before.png)

**הרצת UPDATE**

![COMMIT: הרצת UPDATE](Screenshots/Commit_Update_Returning.png)

**מצב במהלך הטרנזקציה**

![COMMIT: לפני הפקודה](Screenshots/Commit_Before_Commit.png)

**מצב אחרי COMMIT**

![COMMIT: השינוי נשמר](Screenshots/Commit_After_Commit.png)

**מסקנה:** `ROLLBACK` מחזיר את מצב הנתונים בתחילת הטרנזקציה, בעוד `COMMIT` מאשר את השינויים ושומר אותם. צילום מצב אחרי COMMIT מוכיח שהשינוי נשאר גם לאחר סיום הטרנזקציה.

## 6. שלושה אינדקסים — `Index.sql`

הוספנו שלושה אינדקסים מסוג B-tree במטרה לייעל חיפושים שמופיעים במסכי המערכת. המדידות נאספו באמצעות `EXPLAIN (ANALYZE, BUFFERS)` על אותן שאילתות לפני ואחרי הוספת האינדקסים (03.11.2026).

**פקודות היצירה:**

```sql
CREATE INDEX idx_lab_order_ordered_at_b
ON lab_order (ordered_at);

CREATE INDEX idx_lab_order_patient_id_b
ON lab_order (patient_id);

CREATE INDEX idx_contains_test_id_b
ON contains (test_id);
```

| אינדקס | מוטיבציה | זמן לפני (ms) | זמן אחרי (ms) | תוצאה במדידה |
|---|---|---:|---:|---|
| I1 — `ordered_at` | איתור הזמנות בטווח תאריכים | 1.745 | 1.915 | איטי בכ־0.170ms (~10%) |
| I2 — `patient_id` | איתור הזמנות של מטופל | 2.426 | 0.145 | מהיר פי ~16.7 |
| I3 — `test_id` | איתור הזמנות הכוללות סוג בדיקה | 5.478 | 0.460 | מהיר פי ~11.9 |

### אינדקס I1 — אינדקס על תאריך הזמנה

```sql
EXPLAIN (ANALYZE, BUFFERS)
SELECT order_id, ordered_at, patient_id
FROM lab_order
WHERE ordered_at >= TIMESTAMP '2025-03-01 00:00:00'
  AND ordered_at < TIMESTAMP '2025-03-02 00:00:00'
ORDER BY ordered_at;
```

האינדקס עשוי לייעל חיפוש הזמנות בתחום תאריכים מסוים, לרבות לפי סדר כרונולוגי. במדידה שלנו לא התקבל שיפור בזמן הביצוע (1.745ms לפני לעומת 1.915ms אחרי). זהו פער קטן בהרצה בודדת; אינו ראיה לכך שהאינדקס מזיק בקביעות.

**לפני יצירת האינדקס**

![I1: EXPLAIN לפני](Screenshots/I1_Before_Explain.png)

**אחרי יצירת האינדקס**

![I1: EXPLAIN אחרי](Screenshots/I1_After_Explain.png)

### אינדקס I2 — אינדקס על מזהה מטופל

```sql
EXPLAIN (ANALYZE, BUFFERS)
SELECT order_id, ordered_at, order_status
FROM lab_order
WHERE patient_id = 1;
```

השאילתה משמשת במסך המטופל להצגת ההזמנות שלו. לפני הוספת האינדקס השרת נדרש לבדוק רשומות רבות, ואחריה נצפה שימוש ב־`Index Cond` ותוצאה מהירה יותר (2.426ms לפני לעומת 0.145ms אחרי).

**לפני יצירת האינדקס**

![I2: EXPLAIN לפני](Screenshots/I2_Before_Explain.png)

**אחרי יצירת האינדקס**

![I2: EXPLAIN אחרי](Screenshots/I2_After_Explain.png)

### אינדקס I3 — אינדקס על מזהה סוג בדיקה

```sql
EXPLAIN (ANALYZE, BUFFERS)
SELECT order_id, test_id, test_status
FROM contains
WHERE test_id = 1;
```

טבלת `contains` מקושרת להזמנות ולבדיקות. המפתח הראשי המורכב שלה הוא `(order_id, test_id)`, ולכן אינדקס נפרד שמתחיל ב־`test_id` מתאים לחיפוש לפי סוג בדיקה לבדו. במדידה נצפה שיפור מ־5.478ms ל־0.460ms.

**לפני יצירת האינדקס**

![I3: EXPLAIN לפני](Screenshots/I3_Before_Explain.png)

**אחרי יצירת האינדקס**

![I3: EXPLAIN אחרי](Screenshots/I3_After_Explain.png)

**הסבר מתודולוגי:** הנתונים מבוססים על הרצה בודדת לכל מצב. ייתכנו הבדלים בשל מטמון, ניהול זיכרון, עומס המערכת ובחירת תוכנית ביצוע שונה. לכן אין להסיק שאינדקס מבטיח שיפור קבוע. לאינדקס יש גם עלות אחסון ותחזוקה בעת `INSERT`, `UPDATE` ו־`DELETE`.

## 7. גיבוי שלב ב׳ — `backup2.dump`

הגיבוי המעודכן נוצר ב־03.11.2026 בפורמט `custom` באמצעות `pg_dump`, לאחר הוספת האילוצים והאינדקסים וביצוע ניסוי ה־COMMIT. קובץ הגיבוי נבדק ונמצא בתיקיית `שלב ב` (גודל: כ־424KB).

**הפקודה ששימשה ליצירת הגיבוי:**

```powershell
docker exec hospital-postgres pg_dump -U postgres -d hospital -Fc -f /tmp/backup2.dump
docker cp hospital-postgres:/tmp/backup2.dump ".\שלב ב\backup2.dump"
```

**יצירת הגיבוי וקריאת התוכן באמצעות `pg_restore --list`:**

![יצירת הגיבוי ובדיקת התוכן](Screenshots/Backup2_Created_And_List.png)

הקובץ נקרא בהצלחה באמצעות `pg_restore --list`. בוצע גם שחזור מלא למסד בדיקה נפרד `hospital_stage_b_check`, וספירות הרשומות לאחר השחזור תאמו במדויק לנתונים המקוריים: 2,000 מטופלים, 500 טכנאים, 500 בדיקות, 20,000 הזמנות ו־40,000 רשומות קשר (סה"כ 63,000 רשומות).

**אימות שחזור הגיבוי ובדיקת ספירות הרשומות במסד הבדיקה:**

![שחזור הגיבוי ואימות כמות הרשומות במסד הבדיקה](Screenshots/Backup2_Restore_Verified.png)

## 8. התאמה למסכי המערכת וסיכום

| מסך במערכת | שאילתות ושימושים |
|---|---|
| ניהול מטופלים | Q1 — מטופלים חוזרים, סיכומי הזמנות ובדיקות; I2 — חיפוש הזמנות מטופל |
| ניהול הזמנות | Q4 — הזמנות מעל לממוצע; Q5 — מגמות לפי חודש ושנה; Q6 — פירוט הזמנות; I1 — סינון לפי תאריך |
| קטלוג בדיקות | Q2 — סוגי בדיקות שבשימוש; Q7 — התפלגות בדיקות לפי מחלקה; I3 — חיפוש שיוכי בדיקות |
| עובדי מעבדה | Q3 — עומסי הזמנות; Q8 — אחוז השלמת בדיקות |

בתמחור שב־Q4 וב־Q6 נעשה שימוש במחיר התקני הנוכחי בקטלוג, ולכן הסכומים נועדו לניתוח ולהדגמה ואינם בהכרח חשבוניות חיוב היסטוריות. הנתונים בפרויקט פיקטיביים.

---

**קובצי שלב ב׳:** [`Queries.sql`](Queries.sql), [`Constraints.sql`](Constraints.sql), [`RollbackCommit.sql`](RollbackCommit.sql), [`Index.sql`](Index.sql), [`backup2.dump`](backup2.dump), [`דוח הפרויקט שלב ב.md`](דוח%20הפרויקט%20שלב%20ב.md) ותיקיית `Screenshots/` עם צילומי ההרצות והתוצאות. אין צורך לעדכן את ה־ERD של שלב א׳.

**תג הגשה:** `שלב_ב`.
