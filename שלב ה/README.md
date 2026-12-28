# שלב ה׳ — ממשק גרפי וחיבור מלא ל-PostgreSQL

> חזרה ל־[README הראשי](../README.md) · **סטטוס אימות — הרצת הסוכן המקומי ב-PR #6 (קומיט e212f37):** אומת מול שני מסדי `PostgreSQL 18` משוחזרים בסביבת Docker מבודדת, כולל התקנה נקייה (`npm ci` + `package-lock.json`), 29/29 בדיקות יחידה, `tsc --noEmit`, `vite build`, `vite preview`, בדיקות אינטגרציה, שאילתות, תוכניות `PL/pgSQL` ובדיקות דפדפן ב־Playwright עם 14 צילומי מסך אמיתיים.

---

> **סקירת המשך ואימות מקומי חוזר (2026-12-21):** נוספו תיקוני מקרה קצה (`f1ea46b`) בשינוי סטטוס הזמנה (`PATCH /api/lab/orders/status`) ובכשל רענון אחרי `COMMIT` (`LabDataContext.runWrite`), ושתי בדיקות יחידה. לאחר המיזוג בוצע **אימות מקומי מלא** על קוד `main` (`93af1a4`): `npm ci` (196 חבילות), `npm test` (**31/31 PASS** ב־Node `v22.17.1`), `npm run lint` (`tsc --noEmit`), `npm run build` (`vite build`), שחזור `backup4` לשני מסדי `PostgreSQL 18` מבודדים + `Verify.sql` (שלבים ב׳, ג׳ ו־ד׳ — כולם `PASS`), ואימות E2E ב־Playwright (Chrome) מול `vite preview` (`127.0.0.1:4173`) וה־API החי (`127.0.0.1:3001`): עדכון סטטוס נקודתי שמר על `priority` ו־`requested_department` שעודכנו במקביל בסשן שני (`HTTP 200`, שליליות `400`/`400`/`404`), וכשל רענון מוזרק (`HTTP 503` על `/api/lab/snapshot`) לאחר `COMMIT` השאיר את השינוי שמור והציג אזהרת רענון מפורשת ללא הודעת כישלון כתיבה מטעה (`localStorage.length === 0`, 0 שגיאות קונסול לא צפויות). ראו [דוח סקירה עצמאית ואימות חוזר](PR6_REVIEW.md). נותר לאשר מול המרצה את הניהול העקיף של `Audit` ולתייג `שלב_ה` לאחר אישור סופי.

## 1. טכנולוגיות וארכיטקטורה

- **צד לקוח (Frontend):** React 19, TypeScript 7, Vite 8, Tailwind CSS 4, Lucide Icons, תמיכה מלאה ב־RTL עברית (`dir="rtl"`).
- **צד שרת (REST API):** Node.js (`v22.17.1`), Express 4, `node-postgres` (`pg`), קובץ תצורה `.env` (מוחרג מ־Git).
- **בסיסי נתונים:** שני מסדי `PostgreSQL 18` נפרדים (`my_database` — המעבדה + טבלאות האינטגרציה והבקרה; `operating_rooms` — חדרי הניתוח), המחוברים ביניהם באמצעות `postgres_fdw` לקריאה בלבד (`operating_reader`).
- **עקרונות אבטחה ושלמות נתונים:**
  - אין שימוש בנתוני `mockData` או ב־`localStorage` ואין הצלחה מדומה כשהשרת מחזיר שגיאה.
  - כתיבות למעבדה ולאינטגרציה מתבצעות ישירות ב־`my_database`; כתיבות לחדרי הניתוח מתבצעות ישירות מול `operating_rooms` (ה־FDW נשאר לקריאה בלבד).
  - כל פעולות הכתיבה מתבצעות בטרנזקציות מפורשות עם SQL פרמטרי ורשימת טבלאות ועמודות סגורה.

---

## 2. הוראות התקנה והפעלה (אומתו בפועל)

1. ודאו ש־Docker פועל ושהותקנו Node.js `>= 22.12` (אומת על `v22.17.1`) ו־npm (`11.11.0`).
2. הפעילו את שני מסדי `PostgreSQL 18` (`my_database` ו־`operating_rooms`) לפי [מדריך שלב ג׳](../שלב%20ג/README.md) ו[מדריך שלב ד׳](../שלב%20ד/README.md):
   - אם המסדים ריקים, שחזרו תחילה את `שלב ד/backup4/backup4_operating.dump` אל `operating_rooms`, הריצו את `שלב ג/RemoteReader.sql` עם סיסמת `operating_reader`, ולאחר מכן שחזרו את `שלב ד/backup4/backup4_lab.sql` אל `my_database` והגדירו מחדש `CREATE USER MAPPING` מול `operating_rooms_server`.
   - לאחר שחזור `backup4` או בשדרוג מסד קיים, הריצו [Install.sql](../שלב%20ד/Install.sql) ב־`psql` על מסד המעבדה לפי [הוראות שלב ד׳](../שלב%20ד/README.md). כך מתווספים המבט המשותף, פירוט החריגות והשוואת מצב הניתוחים. הרצה חוזרת ללא שינוי בסיווג אינה מוסיפה רשומה ליומן.
3. מתוך `שלב ה/App`, צרו קובץ `.env` לפי `.env.example` עם פרטי ההתחברות והפורטים המקומיים, והתקינו תלויות:

```powershell
cd "שלב ה/App"
Copy-Item .env.example .env
# עדכנו ב-.env את LAB_DB_PORT, OPERATING_DB_PORT והסיסמאות המקומיות
npm ci
```

4. בטרמינל ראשון הפעילו את שרת ה־API (מאזין ב־`http://127.0.0.1:3001`):

```powershell
cd "שלב ה/App"
npm run api
```

5. בטרמינל שני הפעילו את ממשק המשתמש (`http://127.0.0.1:3000`):

```powershell
cd "שלב ה/App"
npm run dev
```

6. לבדיקת גרסת Production מקומית (`http://127.0.0.1:4173`, עם Proxy ל־`/api`):

```powershell
cd "שלב ה/App"
npm run build
npm run preview
```

---

## 3. דוח אימות ובדיקות — PR #6

### 3.1 התקנה, בדיקות יחידה, Lint ו-Build

| בדיקה | פקודה | תוצאה | הערות וראיות |
|---|---|---|---|
| התקנה נקייה ו־Lockfile | `npm install` ואז `npm ci` | **PASS** | נוצר ונשמר `App/package-lock.json`; תוקנה תאימות `esbuild` ל־`^0.27.0` עבור `vite@8.4.1` ו־`tsx@4.21.0` (196 חבילות). |
| בדיקות יחידה | `npm test` | **PASS (29/29)** | 27 בדיקות מקוריות (אחרי תיקון באג אורך `blood_type` בבדיקה #7) + 2 בדיקות רגרסיה חדשות ב־`server/crud.test.mjs` (`createOrderWithTests` ומיפוי `P0001`). |
| בדיקת TypeScript | `npm run lint` (`tsc --noEmit`) | **PASS** | 0 שגיאות טיפוסים. |
| בניית Production | `npm run build` | **PASS** | נוצר bundle תקין (`dist/assets/index-*.js`, ~372.5 kB) תוך 303ms. |
| Preview מול API פעיל | `npm run preview` | **PASS** | נפתח ב־`http://127.0.0.1:4173`, `/api/health` החזיר `{ laboratory: true, operating: true }`, נטענו כל הנתונים האמיתיים. |

### 3.2 הקמת סביבת PostgreSQL 18 מבודדת ורגרסיה לשלבים ב׳–ד׳

- הוקמו שני קונטיינרי `postgres:18` מבודדים (`stage_e_lab_db` בפורט `55432` ו־`stage_e_operating_db` בפורט `55433` עם כינוי רשת `operating_db`) בלי לדרוס קונטיינרים או volumes קיימים.
- שוחזרו `שלב ד/backup4/backup4_operating.dump` (`pg_restore` הצליח עם exit 0) ו־`שלב ד/backup4/backup4_lab.sql` (`psql` הצליח עם exit 0), הוגדר `operating_reader` (`RemoteReader.sql`) ו־`CREATE USER MAPPING`.
- **ספירות מאומתות לאחר שחזור:** `patient`: 2,000, `lab_order`: 20,000, `lab_test`: 500, `lab_technician`: 500, `contains`: 40,000 (סה״כ 63,000 רשומות מעבדה); `operating_fdw.patient`: 6,000, `operating_fdw.surgery`: 20,000, `operating_fdw.medical_staff`: 1,300, `operating_fdw.operating_room`: 500; `verified_links`: 0; `v_lab_orders_with_surgical_history`: 20,000; `v_surgeries_with_lab_context`: 20,000.
- `שלב ג/Verify.sql` — **PASS**.
- `שלב ד/Verify.sql` — **PASS** (כל הודעות `PASS` עברו והסתיים ב־`ROLLBACK`).
- `שלב ג/RegressionCheck_StageB.sql` — **PASS**.

### 3.3 מטריצת קבלה — 17 טבלאות

כל 15 טבלאות ה־CRUD נבדקו בפועל מול `PostgreSQL 18` ברשומות סינתטיות בסדר התלויות ובניקוי הפוך: יצירה (Create), טעינה לפי מפתח ראשי/מורכב (Read by PK), עדכון שדה שאינו מפתח (Update) + אימות התמדה ב־SQL וברענון דפדפן, ומחיקה (Delete) + אימות היעדר.

| אגף | טבלה | C/R/U/D | בדיקות אילוצים, FK ומפתחות מורכבים |
|---|---|---|---|
| מעבדה | `patient` | **PASS** | PK כפול נדחה (409), מחיקה עם הזמנות תלויות חסומה (409), שינוי שם/ת״ל למטופל מקושר חסום (409), נשמר לאחר רענון דפדפן. |
| מעבדה | `lab_technician` | **PASS** | שדות NULL (`employee_id`, `specialty`), דחיית `active=7` (400 `chk_lab_technician_active_b`). |
| מעבדה | `lab_test` | **PASS** | מחיר NULL, דחיית מחיר שלילי `-5` / `-25` (400 `chk_lab_test_nonnegative_price_b`), הצגה ב־UI. |
| מעבדה | `lab_order` | **PASS** | קדימות 1–3, timestamp, FK למטופל/טכנאי, FK שגוי נדחה (409), יצירה אטומית עם בדיקות דרך `OrdersScreen`. |
| מעבדה | `contains` | **PASS** | מפתח מורכב `(order_id, test_id)`, עריכת סטטוס ותוצאה, סינון חכם במקום רינדור 20,000 תגיות DOM. |
| חדרי ניתוח | `patient` | **PASS** | סוג דם/מין, שדות אופציונליים (`email`, `weight_kg`, `height_cm`), חיפוש מעבר ל־50 רשומות, חסימת שינוי/מחיקה כשהמטופל מקושר. |
| חדרי ניתוח | `medical_staff` | **PASS** | בדיקת ייחודיות `national_id`/`email`/`license_number`, חסימת שינוי `staff_type` באמצעות טריגר `trg_fn_staff_type_immutable` (400). |
| חדרי ניתוח | `surgeon` | **PASS** | יצירה לאחר רשומת אב `medical_staff` מסוג `surgeon`, טיפוס boolean/int. |
| חדרי ניתוח | `nurse` | **PASS** | יצירה לאחר אב `nurse`, דחיית הכנסת `staff_id` של מנתח לטבלת אחיות (טריגר `trg_fn_staff_subtype`, 400). |
| חדרי ניתוח | `operating_room` | **PASS** | עמודון, בחירת `room_type`, דחיית `room_number` כפול (409). |
| חדרי ניתוח | `equipment` | **PASS** | `room_id` אופציונלי (`NULL` ביצירה וצימוד לחדר בעדכון), `is_operational` boolean. |
| חדרי ניתוח | `equipment_service` | **PASS** | מפתח מורכב `(equipment_id, service_seq)`, טיפוס `numeric(10,2)`, `description` nullable. |
| חדרי ניתוח | `surgery` | **PASS** | קשרי FK (`patient`, `operating_room`, `surgeon`), תאריכים וזמנים (`time`), אילוץ `chk_surgery_status_fields` ו־`trg_surgery_rules`. |
| חדרי ניתוח | `surgery_team` | **PASS** | מפתח מורכב `(surgery_id, staff_id)`, תפקידים מבוקרים בטריגר `trg_team_role`. |
| אינטגרציה | `patient_identity_link` | **PASS** | דחיית קישור שגוי (`exact_name_dob`), דחיית `manual_verified` ללא הערה, יצירה, עדכון מ־`exact_name_dob` ל־`manual_verified` (וחידוש `verified_at`), מחיקה. |
| בקרה (שלב ד׳) | `stage_d_surgery_review` | **PASS (עקיף)** | קריאה בעמודון שרת; יצירה, עדכון ומחיקת שורות מיושנות בטווח מתבצעים באמצעות פרוצדורה `P1` (`refresh_surgery_review`). |
| בקרה (שלב ד׳) | `stage_d_order_review_audit` | **PASS (עקיף)** | קריאה בעמודון שרת; רשומות נוצרות אוטומטית באמצעות טריגר `T2` בעת שינוי בקרה (`P2`), ללא עריכה או מחיקה שרירותית של היסטוריית Audit. |

> **הערה מפורשת בנוגע לטבלאות הבקרה (`stage_d_order_review_audit` ו־`stage_d_surgery_review`):** בהתאם לדרישות תקינות המידע ובקרת האיכות, היסטוריית ה־Audit אינה ניתנת לעריכה או מחיקה שרירותית מהממשק והניהול של שתי טבלאות הבקרה מתבצע בעקיפין דרך הפרוצדורות והטריגרים של שלב ד׳. נדרש לוודא/לאשר מול המרצה שמנגנון הניהול העקיף הזה עונה במלואו על דרישת ה־CRUD עבור שתי טבלאות הבקרה.

### 3.4 אינטגרציה, שאילתות שלב ב׳ ותוכניות שלב ד׳

- **אינטגרציה והרשאות FDW:** אומת כי `operating_reader` אינו מורשה ל־`INSERT/UPDATE/DELETE` במסד חדרי הניתוח, וכי סכמת `operating_fdw` מוגדרת לקריאה בלבד (`updatable 'false'`). פעולות בו־זמניות על יצירת קישור זהות ועדכון פרטי מטופל מקושר סודרו באמצעות `pg_advisory_xact_lock(24004)` כך שלעולם לא יווצר קישור שאינו תואם.
- **שאילתות שלב ב׳:** כל 8 שאילתות `SELECT` (`Q1`–`Q8`) ו־4 החלופות הנוספות (`Variant B` ל־`Q1`–`Q4`) הורצו דרך ה־API והממשק והושוו שורה-אחר-שורה מול הרצת SQL ישירה (כולל שקילות מלאה בין `Variant A` ל־`Variant B`). כל 6 הדגמות השינוי (`U1`–`U3`, `D1`–`D3`) הציגו `BEFORE`, רשומות מושפעות ו־`AFTER`, והסתיימו ב־`ROLLBACK` מאומת ב־SQL (0 שינויים קבועים, כולל אי-התמדת רשומת ההדגמה `9000001` ב־`D3`).
- **תוכניות שלב ד׳:**
  - `F1 get_surgery_review`: שימוש ב־`REFCURSOR` (`OPEN`, `FETCH FORWARD 501`, `CLOSE`) באותה טרנזקציה; דחיית טווח הפוך (400 / `22023`); טווח ריק (0 שורות); סינון `onlyActionable`; סיווג לכל 4 המצבים (`identity_unmapped`, `no_lab_history`, `open_lab_history`, `history_available`) וקדימויות 1–4.
  - `F2 get_patient_lab_summary`: סיכום `JSONB` למטופל קיים, 404 למטופל חסר (`P0002`), היסטוריה ריקה/מלאה ומצב קישור מאומת/לא מקושר.
  - `P1 refresh_surgery_review`, `P2 review_patient_orders`, והמסלולים המשולבים `F1 → P1` (`main-surgery`) ו־`F2 → P2` (`main-patient`): הצגת לפני/אחרי, `COMMIT` בהצלחה ו־`ROLLBACK` בכישלון, והופעת רשומות חדשות ב־`stage_d_order_review_audit` באמצעות הטריגר.

---

## 4. תקלות שנמצאו ותוקנו במהלך האימות (PR #6)

1. **קונפליקט תלויות (`ERESOLVE`) ב־`App/package.json`:** גרסת `esbuild` (`^0.25.0`) התנגשה עם `vite@8.4.1` (`^0.27.0 || ^0.28.0`) ועם `tsx@4.21.0` (`~0.27.0`). עודכנה ל־`^0.27.0` ונשמר `package-lock.json` כך ש־`npm ci` עובר נקי ללא `--force`.
2. **בדיקה כושלת #7 ב־`server/operating.test.mjs`:** פונקציית העזר `sample` יצרה מחרוזת `'sample'` (אורך 6) עבור `blood_type` המוגבל ל־3 תווים. תוקנה לכבד `f.max` כך שכל 27 הבדיקות המקוריות עוברות.
3. **שגיאות טריגרים (`SQLSTATE P0001`) הוחזרו כ־HTTP 503:** ב־`server/index.mjs` שגיאות טריגרים של `operating_rooms` (כגון שינוי `staff_type` או הכנסת מנתח לטבלת אחיות) נפלו לשגיאת חיבור גנרית `503`. הוסף מודול `server/errors.mjs` הממפה `P0001` ואילוצי `CHECK`/`UNIQUE` מוכרים ל־HTTP `400`/`409` עם הודעה ברורה.
4. **הסטת תאריכי `DATE` בגלל אזור זמן ב־`node-postgres`:** עמודות `DATE` בשאילתות שלב ב׳ ו־`scheduled_date` בתוכניות שלב ד׳ עברו סריאליזציה ל־UTC (`2027-06-22T21:00:00.000Z` במקום `2027-06-23`). תוקן באמצעות `pg.types.setTypeParser(1082, val => val)` ב־`server/index.mjs`.
5. **עומס DOM בבחירת הזמנה (`contains`) ומטופלים:** `LaboratoryCrudScreen` יצר `20,000` תגיות `<option>` ב־`<datalist>` בעת יצירת שיוך בדיקה. הוחלף בפקד בחירה מסונן וחסום לעד 100 התאמות (`BoundedReferenceSelect`).
6. **שדות `CHECK` מוצלבים בטבלאות חדרי הניתוח:** 10 שדות עם רשימת ערכים סגורה ב־`shared/operating-tables.json` שודרגו משדה טקסט חופשי ל־`choice` עם תוויות בעברית למניעת שגיאות הקלדה.
7. **חיבור ארבעת מסכי המעבדה המקוריים לכתיבה אמיתית ויצירת הזמנה+בדיקות אטומית:** חוברו `PatientsScreen`, `OrdersScreen`, `TestCatalogScreen` ו־`TechnicianWorkstationScreen` לפעולות כתיבה אמיתיות מול ה־API (כולל נקודת קצה טרנזקציונית `POST /api/lab/orders/create-with-tests`), הוספו קישורים ישירים למסך ה־CRUD לעריכה ומחיקה, והותאמו מחוללי מזהים למפתחות `INT` של PostgreSQL.
8. **השלמות תצוגה ודפדפן:** הוספו תוויות בעברית לסיכום `JSONB` ולתוצאות DML ב־`ReportsScreen` (כולל הצגת שמות בדיקות ליד `test_id` בהדגמות `U3`/`D1`/`D2`), ונוסף `favicon` SVG ב־`index.html` למניעת שגיאות 404 בקונסול הדפדפן.

---

## 5. התאמה לדרישות המרצה

| דרישה | סטטוס | ראיה |
|---|---|---|
| מסך כניסה וניווט לכל מסכי המערכת | **PASS** | `HomeScreen.tsx`, `Sidebar.tsx`, [צילום 01](Screenshots/01_home.png) |
| ממשק RTL עברית מקצועי ואחיד | **PASS** | אומת ב־Playwright (desktop 1440px ו־mobile 390px ללא גלילה אופקית) |
| חיבור אמיתי ל־PostgreSQL ללא נתוני mock | **PASS** | `localStorage` ריק (`[]`), `/api/health` מחזיר `{laboratory:true, operating:true}`, ספירות 63,000 + 20,000 ניתוחים |
| CRUD לכל 15 הטבלאות + טעינה לפי מפתח + רענון | **PASS** | בדיקות API + E2E בדפדפן עם טעינה לפי PK ורענון דפדפן, [צילום 06](Screenshots/06_operating_rooms_crud.png), [צילום 07](Screenshots/07_lab_crud_load_by_key.png) |
| הצגת שמות במקום מזהי FK וטיפול בשגיאות | **PASS** | JOIN ותוויות בחירה בכל המסכים, [צילום 14](Screenshots/14_error_constraint_handling.png) |
| אינטגרציה וקישור זהויות מאומת | **PASS** | טריגר שלב ג׳, נעילת advisory, חסימת שינוי/מחיקה, [צילום 08](Screenshots/08_identity_link_verified.png) |
| שאילתות שלב ב׳ (Q1–Q8 + חלופות + U1–U3 + D1–D3) | **PASS** | התאמה מלאה ל־SQL, הדגמות DML ב־`ROLLBACK`, [צילום 09](Screenshots/09_stage_b_queries.png), [צילום 10](Screenshots/10_stage_b_dml_before_after.png) |
| תוכניות שלב ד׳ + טבלאות בקרה ו־Audit | **PASS** | `REFCURSOR`, `JSONB`, `COMMIT`/`ROLLBACK`, לפני/אחרי, [צילום 11](Screenshots/11_stage_d_surgery_program.png), [צילום 12](Screenshots/12_stage_d_patient_program.png), [צילום 13](Screenshots/13_stage_d_audit_history.png) |
| דרישות פתוחות | **מגבלה מתועדת** | טבלאות הבקרה (`stage_d_surgery_review`, `stage_d_order_review_audit`) מנוהלות בעקיפין באמצעות פרוצדורות/טריגרים; יש לאשר מול המרצה היעדר מחיקה/עריכה ידנית של Audit. |

---

## 6. צילומי מסך מאומתים (`שלב ה/Screenshots`)

- **מסך כניסה:** [01_home.png](Screenshots/01_home.png)
- **מסכי המעבדה:** [מטופלים](Screenshots/02_lab_patients.png) · [הזמנות](Screenshots/03_lab_orders.png) · [קטלוג בדיקות](Screenshots/04_lab_catalog.png) · [עמדת טכנאי](Screenshots/05_lab_workstation.png)
- **חדרי ניתוח CRUD:** [06_operating_rooms_crud.png](Screenshots/06_operating_rooms_crud.png)
- **CRUD וטעינה לפי מפתח:** [07_lab_crud_load_by_key.png](Screenshots/07_lab_crud_load_by_key.png)
- **קישור מטופלים מאומת:** [08_identity_link_verified.png](Screenshots/08_identity_link_verified.png)
- **שאילתות שלב ב׳ והדגמות לפני/אחרי:** [09_stage_b_queries.png](Screenshots/09_stage_b_queries.png) · [10_stage_b_dml_before_after.png](Screenshots/10_stage_b_dml_before_after.png)
- **תוכניות שלב ד׳ ו־Audit:** [11_stage_d_surgery_program.png](Screenshots/11_stage_d_surgery_program.png) · [12_stage_d_patient_program.png](Screenshots/12_stage_d_patient_program.png) · [13_stage_d_audit_history.png](Screenshots/13_stage_d_audit_history.png)
- **טיפול בשגיאות ובאילוצים:** [14_error_constraint_handling.png](Screenshots/14_error_constraint_handling.png)
