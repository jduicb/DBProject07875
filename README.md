# פרויקט מסדי נתונים — Hospital Lab Management

## ניווט מהיר לשלבי הפרויקט

- **שלב א׳ — תכנון, בנייה ואכלוס:** [דוח שלב א׳](שלב%20א/דוח%20שלב%20א.md) · [אפיון המערכת](שלב%20א/אפיון%20המערכת.md) · [מילון נתונים ונרמול](שלב%20א/מילון%20נתונים.md)
- **שלב ב׳ — שאילתות, אילוצים ואינדקסים:** [מבוא שלב ב׳](שלב%20ב/README.md) · [דוח הפרויקט שלב ב׳](שלב%20ב/דוח%20הפרויקט%20שלב%20ב.md)
- **שלב ג׳ — אינטגרציה באמצעות `postgres_fdw` ומבטים:** [מדריך ההרצה שלב ג׳](שלב%20ג/README.md) · [דוח הפרויקט שלב ג׳](שלב%20ג/דוח%20הפרויקט%20שלב%20ג.md)
- **שלב ד׳ — תכנות `PL/pgSQL`:** [מדריך שלב ד׳](שלב%20ד/README.md) · [דוח הפרויקט שלב ד׳](שלב%20ד/דוח%20הפרויקט%20שלב%20ד.md)

- **שלב ה׳ — ממשק גרפי (בתהליך):** [תיעוד והוראות חיבור ל-PostgreSQL](שלב%20ה/README.md)

---

## שער

- **שמות המגישים:** יוסף כהן; שלום זוהר
- **תעודות זהות:** יוסף כהן — 216077875; שלום זוהר — 214337081
- **שם המערכת:** `Hospital Lab Management` — מערכת לניהול מעבדת בית חולים
- **היחידה הנבחרת:** מעבדת בית החולים
- **אב טיפוס ב־Google AI Studio:** [Hospital Lab Management](https://ai.studio/apps/15de2613-f77b-432a-8c01-6b9e2d9af1bd)

## תוכן עניינים

1. [מבוא ומטרת המערכת](#מבוא-ומטרת-המערכת)
2. [מסכי אב הטיפוס](#מסכי-אב-הטיפוס)
3. [תקציר שלבי הפרויקט](#תקציר-שלבי-הפרויקט)
4. [סביבת העבודה והוראות הפעלה](#סביבת-העבודה-והוראות-הפעלה)

---

## מבוא ומטרת המערכת

מערכת **Hospital Lab Management** מנהלת את הפעילות התפעולית של מעבדת בית חולים: רישום מטופלים, ניהול עובדי מעבדה (טכנאים), תחזוקת קטלוג סוגי הבדיקות ומעקב אחר הזמנות לבדיקות מעבדה. לכל הזמנה משויכים מטופל וטכנאי אחראי, וכל הזמנה יכולה לכלול כמה סוגי בדיקות שעבורם נשמרים סטטוס הביצוע וסיכום התוצאה.

בהמשך הפרויקט שולבה המערכת עם אגף חדרי הניתוח באמצעות `postgres_fdw` והורחבה בשכבת `PL/pgSQL` לבקרה מנהלית ותפעולית.

---

## מסכי אב הטיפוס

להלן ארבעת מסכי אב הטיפוס שנבנו ב־Google AI Studio (כל הנתונים המוצגים במסכים הם נתוני דוגמה פיקטיביים):

**ניהול הזמנות**

![מסך ניהול הזמנות](שלב%20א/Screenshots/AIStudio/04-orders.png)

**ניהול מטופלים**

![מסך ניהול מטופלים](שלב%20א/Screenshots/AIStudio/01-patients.png)

**קטלוג בדיקות**

![מסך קטלוג בדיקות](שלב%20א/Screenshots/AIStudio/02-tests.png)

**עובדי מעבדה וביצוע בדיקות**

![מסך עובדי מעבדה](שלב%20א/Screenshots/AIStudio/03-technicians.png)

---

## תקציר שלבי הפרויקט

### שלב א׳ — עיצוב, בנייה ואכלוס

- **מודל נתונים ותרשימים:** 4 ישויות בסיס (`PATIENT`, `LAB_TECHNICIAN`, `LAB_ORDER`, `LAB_TEST`) וטבלת קשר M:N אחת (`CONTAINS`), מאושרות לנרמול `3NF`. התרשימים המקוריים הופקו ב־ERDPlus (`ERD.png`, `DSD.png`), ולאחר מכן הותאמו טיפוסי PostgreSQL בקובץ [`createTables.sql`](שלב%20א/createTables.sql).
- **אכלוס נתונים (63,000 רשומות):** שילוב של הזנה ידנית (60 רשומות), יצירה דטרמיניסטית ב־Python (5,940 רשומות) ויצירה מובנית ב־PostgreSQL באמצעות `generate_series` (57,000 רשומות), המאומתות ב־`validateCounts.sql`.
- **גיבוי ושחזור:** בוצעו גיבוי שורת פקודה (`pg_dump`) וגיבוי `pgAdmin 4` בפורמט `custom` ([`backup_2026-11-02_pgadmin.backup`](שלב%20א/Backup/backup_2026-11-02_pgadmin.backup)), וכן שחזור מלא למסד `hospital_restore_test`.
- **תג הגשה:** `שלב_א` (וכן `שלב-א`).

**[לדוח המלא של שלב א׳](שלב%20א/דוח%20שלב%20א.md)** · [אפיון המערכת](שלב%20א/אפיון%20המערכת.md) · [מילון נתונים ונרמול](שלב%20א/מילון%20נתונים.md)

### שלב ב׳ — שאילתות, אילוצים, טרנזקציות ואינדקסים

- **שאילתות `SELECT` ושינוי נתונים:** 8 שאילתות `SELECT` עסקיות (4 מהן בשתי חלופות שקולות עם השוואת `EXPLAIN (ANALYZE, BUFFERS)`), לצד 3 פקודות `UPDATE` ו־3 פקודות `DELETE` בטרנזקציות מבודדות (`BEGIN ... ROLLBACK`) בקובץ [`Queries.sql`](שלב%20ב/Queries.sql).
- **אילוצים, טרנזקציות ואינדקסים:** 3 אילוצי `CHECK` חדשים ובדיקות הפרה ([`Constraints.sql`](שלב%20ב/Constraints.sql)), הדגמות `ROLLBACK` ו־`COMMIT` ([`RollbackCommit.sql`](שלב%20ב/RollbackCommit.sql)), ו־3 אינדקסי `B-tree` עם מדידות ביצועים לפני ואחרי ([`Index.sql`](שלב%20ב/Index.sql)).
- **גיבוי ושחזור:** גיבוי מעודכן [`backup2.dump`](שלב%20ב/backup2.dump) ושחזור מלא מאומת למסד הבדיקה `hospital_stage_b_check`.
- **תג הגשה:** `שלב_ב`.

**[לדוח הפרויקט המלא של שלב ב׳](שלב%20ב/דוח%20הפרויקט%20שלב%20ב.md)** · [מסמך שלב ב׳](שלב%20ב/README.md)

### שלב ג׳ — אינטגרציה באמצעות Foreign Tables ומבטים

- **שיטת האינטגרציה (שיטה ב׳ — `postgres_fdw`):** שמירת מסד המעבדה ומסד חדרי הניתוח (9 טבלאות, 20,000 ניתוחים) כשני מסדים נפרדים, יבוא 9 טבלאות זרות לסכמה `operating_fdw` והוספת טבלת קישור זהויות מאומתת (`public.patient_identity_link`) עם טריגר בקרה ([`Integrate.sql`](שלב%20ג/Integrate.sql)).
- **תרשימים, מבטים ורגרסיה:** תרשימי ERD משולב (13 ישויות) ו־DSD משולב (15 טבלאות), 2 מבטים דו־כיווניים (`v_lab_orders_with_surgical_history`, `v_surgeries_with_lab_context`), 4 שאילתות עסקיות ([`Views.sql`](שלב%20ג/Views.sql)), בדיקות רגרסיה ל־Q1–Q8 ([`RegressionCheck_StageB.sql`](שלב%20ג/RegressionCheck_StageB.sql)) והדגמת קישור סינתטי מבוקר ב־`ROLLBACK` ([`DemoLinkSeed.sql`](שלב%20ג/DemoLinkSeed.sql)).
- **גיבוי כפול (`backup3`):** [`backup3_lab.sql`](שלב%20ג/backup3_lab.sql) (ללא `USER MAPPING` למניעת חשיפת סיסמאות) ו־[`backup3_operating.dump`](שלב%20ג/backup3_operating.dump), מאומתים בשחזור.
- **תג הגשה:** `שלב_ג` (וכן `stage-c-fdw`).

**[לדוח הפרויקט המלא של שלב ג׳](שלב%20ג/דוח%20הפרויקט%20שלב%20ג.md)** · [מדריך ההרצה שלב ג׳](שלב%20ג/README.md)

### שלב ד׳ — תכנות PL/pgSQL

- **שכבת `PL/pgSQL` מלאה:** שינויי סכמה מבוקרים ([`AlterTable.sql`](שלב%20ד/AlterTable.sql)), 2 פונקציות (`get_surgery_review` עם `REFCURSOR`, סינון אופציונלי ותיעדוף מנהלי ו־`get_patient_lab_summary` עם `JSONB`), 2 פרוצדורות (`refresh_surgery_review`, `review_patient_orders`), 2 טריגרים (`trg_validate_order_review`, `trg_audit_order_review`), 2 תוכניות ראשיות ([`MainSurgeryReview.sql`](שלב%20ד/MainSurgeryReview.sql), [`MainPatientReview.sql`](שלב%20ד/MainPatientReview.sql)) ותוכניות עזר ([`Install.sql`](שלב%20ד/Install.sql), [`Verify.sql`](שלב%20ד/Verify.sql)).
- **תיעוד וגיבוי:** 16 צילומי מסך אמיתיים מ־`pgAdmin 4` בתיקיית `שלב ד/Screenshots/` (כולל הוכחת 4 מצבי הסיווג הסינתטיים ב־`ROLLBACK`) וגיבוי כפול מאומת בשחזור (`backup4_lab.sql`, `backup4_operating.dump`).
- **תג הגשה:** `שלב_ד`.

**[לדוח הפרויקט המלא של שלב ד׳](שלב%20ד/דוח%20הפרויקט%20שלב%20ד.md)** · [מדריך שלב ד׳](שלב%20ד/README.md)

---

## סביבת העבודה והוראות הפעלה

- **סביבה היסטורית (שלבים א׳–ב׳):** הורצות המקור בוצעו על `PostgreSQL 17` בקונטיינר `hospital-postgres` (משתמש `postgres`, מסד `hospital`).
- **סביבה נוכחית (`compose.yaml`):** הוגדרה סביבת Docker Compose אחידה מבוססת `PostgreSQL 18` ו־`pgAdmin 4`:
  - מסד המעבדה (`compose.yaml`): קונטיינר `postgres_db`, פורט `5432`, מסד `my_database`, משתמש `admin`.
  - ממשק הניהול (`compose.yaml`): קונטיינר `pgadmin_web`, פורט `5050`.
  - מסד חדרי הניתוח (`שלב ג/compose.stage_c.yaml`): שירות `operating_db`, פורט `5433`, מסד `operating_rooms`, משתמש `operating_admin` (הסיסמה מוזנת מקומית דרך `.env` או משתנה סביבה `OPERATING_DB_PASSWORD`; ראו [`.env.example`](.env.example)).

להפעלת הסביבה משורש המאגר (PowerShell):

```powershell
# Start laboratory DB and pgAdmin (Stages A-B)
docker compose up -d

# Start both databases for Stages C-D (after setting OPERATING_DB_PASSWORD)
$env:OPERATING_DB_PASSWORD = 'YOUR_STRONG_PRIVATE_PASSWORD'
docker compose -f compose.yaml -f ".\שלב ג\compose.stage_c.yaml" up -d
```

> קובצי סודות מקומיים (`.env`, `*.local.sql`) מוחרגים ממעקב Git באמצעות [`.gitignore`](.gitignore) ו־[`שלב ג/.gitignore`](שלב%20ג/.gitignore).
