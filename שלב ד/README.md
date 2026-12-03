# שלב ד׳ — תכנות PL/pgSQL

מימוש מלא ומאומת של שכבת PL/pgSQL מעל מסד הנתונים המשולב של מעבדת בית החולים וחדרי הניתוח (`PostgreSQL 18` + `postgres_fdw`).

> **סטטוס (03.12.2026):** הותקן, הורץ ואומת במלואו בסביבת Docker נקייה ומבודדת. כל הבדיקות ב־`Verify.sql` עברו, שתי התוכניות הראשיות הורצו, ארבעת מצבי הסיווג אומתו בנתונים סינתטיים וב־`ROLLBACK`, 16 צילומי מסך אמיתיים מ־`pgAdmin 4` נשמרו בתיקיית `Screenshots/`, וגיבויי `backup4` הופקו מחדש ואומתו בשחזור עצמאי ובבדיקות רגרסיה של שלבים ב׳–ד׳.

👉 **[לקריאת דוח הפרויקט המלא של שלב ד׳ (כולל קוד, תוצאות וכל צילומי המסך)](דוח%20הפרויקט%20שלב%20ד.md)**

## קבצים בתיקייה

- `AlterTable.sql` — הוספת עמודות בקרה (`review_state`, `reviewed_at`) ל־`public.lab_order` ויצירת טבלאות הבקרה `stage_d_surgery_review` ו־`stage_d_order_review_audit`.
- `Function1_GetSurgeryReview.sql` — פונקציה המחזירה `REFCURSOR` לניתוחים פעילים בטווח תאריכים עם חריגת `22023`, סינון אופציונלי של מקרים הדורשים בקרה (`p_only_actionable`), ספירת הזמנות המסומנות `needs_review` (`flagged_lab_orders`) ותיעדוף מנהלי (`review_priority`), תוך מניעת overload עמום.
- `Function2_GetPatientLabSummary.sql` — פונקציה המחזירה `JSONB` עם סיכום הזמנות, בדיקות, מחיר קטלוג וקישור זהות למטופל, כולל חריגת `P0002`.
- `Procedure1_RefreshSurgeryReview.sql` — פרוצדורה המרעננת את `stage_d_surgery_review` באמצעות Cursor מפורש, `UPSERT` ו־`DELETE`.
- `Procedure2_ReviewPatientOrders.sql` — פרוצדורה הסוקרת ומסווגת הזמנות של מטופל (`needs_review` / `consistent`) עם נעילת `FOR UPDATE`.
- `Trigger1_ValidateOrderReview.sql` — טריגר `BEFORE INSERT OR UPDATE` לאכיפת תקינות `review_state` (כולל טיפול מפורש ב־`NULL`) ו־`reviewed_at` (`SQLSTATE 23514`).
- `Trigger2_AuditOrderReview.sql` — טריגר `AFTER UPDATE` לתיעוד שינויי בקרה ב־`stage_d_order_review_audit` תוך מניעת תיעוד no-op.
- `Install.sql` — סקריפט התקנה מרוכז ל־`psql` לפי סדר התלויות.
- `Verify.sql` — חבילת אימות אוטומטית מלאה (מסיימת ב־`ROLLBACK`).
- `MainSurgeryReview.sql` — תוכנית ראשית 1: פתיחת Ref Cursor, קריאה לפרוצדורת רענון והצגת התוצאות.
- `MainPatientReview.sql` — תוכנית ראשית 2: סיכום מטופל, סקירת הזמנות והצגת `lab_order` ו־`stage_d_order_review_audit`.
- `Screenshots/` — 16 צילומי מסך אמיתיים מ־`pgAdmin 4` המתעדים התקנה, אימות, חריגות, מצב לפני/אחרי, `Messages`, `Audit` ו־4 מצבי הסיווג.
- `backup4.ps1` ו־`backup4/` — סקריפט גיבוי וקובצי `backup4_lab.sql` (ללא `USER MAPPING`) ו־`backup4_operating.dump` המאומתים בשחזור.

## הרצה מחדש

1. ודאו ששני קונטיינרי PostgreSQL של שלב ג׳ (`postgres_db` ו־`operating_db`) פעילים ושהמבט `public.v_surgeries_with_lab_context` נגיש.
2. התקינו את האובייקטים במסד `my_database` באמצעות `Install.sql` (ב־`psql`) או הרצת 7 הקבצים בנפרד ב־`pgAdmin`.
3. הריצו את `Verify.sql` לוודא שכל הודעות `PASS` עוברות (מסתיים ב־`ROLLBACK`).
4. הריצו את שתי התוכניות הראשיות `MainSurgeryReview.sql` ו־`MainPatientReview.sql` ב־`pgAdmin 4` או ב־`psql`.
5. הריצו את `.\שלב ד\backup4.ps1` משורש המאגר ליצירת גיבוי מעודכן.

## הנחות ומגבלות

- זיהוי חסר בין אגפים אינו הוכחה להיעדר בדיקות. סיכומי בדיקות הם ברמת מטופל, לא דרישת כשירות לניתוח.
- סכום מחיר הוא סכום מחירי קטלוג ידועים בלבד; ערך חסר נספר בנפרד. אין חיוב כספי או החלטה רפואית.
- `needs_review` פירושו הזמנה ללא בדיקות, הזמנה שהושלמה עם בדיקות לא מושלמות, או הזמנה `pending`/`in_progress` שכל בדיקותיה הושלמו. `consistent` פירושו שלא נמצא אחד מהדפוסים האלה, לא הבטחת תקינות מלאה.
- רשימת הניתוחים מתרעננת בטווח שהוזן בלבד. שדות הבקרה הם צילום מצב בזמן הרצה ואינם מתעדכנים אוטומטית כאשר משתנים נתוני המקור; יש לרענן לפי הצורך.
