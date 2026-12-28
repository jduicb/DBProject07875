<div dir="rtl" align="center">

# שלב ג׳ · שילוב המעבדה וחדרי הניתוח

[עמוד הפרויקט](../README.md) · **[דוח שלב ג׳](דוח%20הפרויקט%20שלב%20ג.md)** · [תג הגשה](https://github.com/jduicb/DBProject07875/tree/שלב_ג)

[מבנה החיבור](#design) · [הקמה משלב ב׳](#setup) · [שחזור](#restore) · [בדיקות](#verify)

</div>

<div dir="rtl">

איך מציגים לצד ניתוח את הזמנות המעבדה של אותו מטופל? לכל אגף יש מסד משלו והוא מקצה מספרי מטופלים באופן עצמאי. לכן גם אם בשני המסדים קיים מטופל 42, נדרש קישור מאומת לפני שמצרפים את הנתונים.

<a name="design"></a>

## שני מסדים, שני מבטים וטבלת קישור אחת

בשיטת האינטגרציה ב׳, `postgres_fdw` מאפשר למעבדה לקרוא תשע טבלאות של חדרי הניתוח. [סקריפט החיבור](Integrate.sql) מייבא את הגדרות הטבלאות לסכמה `operating_fdw`. הרשומות עצמן נשארות במסד המקורי.

| התחברות | מעבדה | חדרי ניתוח |
| ---: | ---: | ---: |
| פורט במחשב המארח | `5432` | `5433` |
| שירות ברשת Docker | `postgres` | `operating_db` |

מהמחשב המארח מתחברים ל־`127.0.0.1` בפורט המתאים. מתוך Docker מתחברים לשירות לפי שמו בפורט `5432` בשני המקרים.

- **מעבדה** · מסד `my_database` עם המשתמש `admin`.
- **חדרי ניתוח** · מסד `operating_rooms` עם המשתמש `operating_admin`.

<details>
<summary><strong>תרשים החיבור ומודלי הנתונים</strong></summary>

![מסד המעבדה קורא את טבלאות חדרי הניתוח דרך postgres_fdw](images/combined_architecture.png)

[ERD משולב](images/combined_erd.png) · [DSD משולב](images/integrated_dsd.png) · [קובצי המקור של חדרי הניתוח](source_assets/)

</details>

### איך מזהים מטופל משותף?

[חיפוש המועמדים](LinkCandidates.sql) משווה שם מלא ותאריך לידה ומציג התאמות לבדיקה. שמירת הקישור ב־`patient_identity_link` היא פעולה נפרדת. לכל מטופל אפשר לשמור לכל היותר התאמה אחת בכל כיוון.

- **התאמה לפי פרטים** — בשיטת `exact_name_dob` הטריגר משווה תאריכי לידה ושמות לאחר איחוד רווחים והתאמת אותיות גדולות וקטנות.
- **אימות ידני** — בשיטת `manual_verified` נדרשת הערה המתעדת את בסיס האימות. בשתי השיטות הטריגר בודק שהמטופל המרוחק קיים.

### מה רואים אחרי החיבור?

[Views.sql](Views.sql) מגדיר שני מבטים ומדגים שתי שאילתות על כל אחד.

- **מנקודת המבט של המעבדה** · [כל שורה מייצגת הזמנה](Screenshots/05_View1_Lab_Orders_Limit10.png) עם סיכום הניתוחים של המטופל. המבט `v_lab_orders_with_surgical_history` משמש להצגת [הזמנות לפי סטטוס וקישור](Screenshots/07_Query1_Lab_Orders_By_Status_And_Link.png) ולניתוח [עומס לפי טכנאי](Screenshots/08_Query2_Lab_Technicians_Workload.png).
- **מנקודת המבט של חדרי הניתוח** · [כל שורה מייצגת ניתוח](Screenshots/06_View2_Surgeries_Limit10.png) עם מספר הזמנות המעבדה וכמה מהן הושלמו. המבט `v_surgeries_with_lab_context` משמש להצגת [ניתוחים לפי היסטוריית מעבדה](Screenshots/09_Query3_Surgeries_By_Status_And_Lab_History.png) ו[לוח ניתוחים](Screenshots/10_Query4_Active_Surgery_Schedule_Lab_Context.png).

שני המבטים מסכמים מידע ברמת המטופל. אי אפשר להסיק מהם שהזמנה מסוימת נפתחה לצורך ניתוח מסוים. בזכות `LEFT JOIN` גם רשומה ללא קישור נשארת בתוצאות. לפני שמפרשים ספירה של אפס, בודקים אם מזהה המטופל באגף השני קיים.

<a name="setup"></a>

## הקמה על בסיס מסד שלב ב׳

אם שני המסדים ריקים ויש לכם זוג גיבויים, עברו [להוראות השחזור](#restore). אם החיבור כבר קיים, אפשר לעבור ישירות [לבדיקות](#verify).

### 1. הפעלת השרתים

ודאו שחמש טבלאות המעבדה ונתוני [שלב ב׳](../שלב%20ב/README.md#backup) קיימים ב־`my_database`. פתחו PowerShell בשורש המאגר. [סקריפט ההקמה](setup_stage_c.ps1) קורא את סיסמת `operating_admin` ממשתנה סביבה בחלון הפעיל, גם אם יצרתם קובץ <code dir="ltr">.env</code>.

<div dir="ltr">

```powershell
$password = Read-Host "Operating DB password" -AsSecureString
$env:OPERATING_DB_PASSWORD = [System.Net.NetworkCredential]::new('', $password).Password
& "./שלב ג/setup_stage_c.ps1"
```

</div>

הסקריפט מפעיל את [שירות המעבדה](../compose.yaml) ואת [שירות חדרי הניתוח](compose.stage_c.yaml). אם `public.surgery` כבר קיימת בחדרי הניתוח, הוא מדלג על שחזור [גיבוי המקור](source_assets/operating_rooms_source.backup). את נתוני המעבדה יש להכין בנפרד.

<a name="reader"></a>

### 2. יצירת משתמש קריאה וחיבורו למעבדה

צרו בתיקיית השלב שני עותקים מקומיים בשמות `RemoteReader.local.sql` ו־`Integrate.local.sql`. בשניהם החליפו את `REPLACE_WITH_OPERATING_READER_PASSWORD` באותה סיסמה פרטית של `operating_reader`, נפרדת מסיסמת המנהל. קבצים עם הסיומת <code dir="ltr">.local.sql</code> מוחרגים מ־Git.

| מסד היעד | סדר ההרצה ב־pgAdmin או ב־`psql` |
| ---: | ---: |
| 1. חדרי ניתוח | העותק המקומי של [RemoteReader.sql](RemoteReader.sql) יוצר את תפקיד הקריאה ומעניק לו הרשאת `SELECT` |
| 2. מעבדה | בהקמה ראשונית בלבד, הריצו פעם אחת את העותק המקומי המלא של [Integrate.sql](Integrate.sql) |
| 3. מעבדה | [Views.sql](Views.sql) יוצר את שני המבטים ומדגים שתי שאילתות על כל אחד |
| 4. מעבדה | [LinkCandidates.sql](LinkCandidates.sql) מציג מועמדים. המשיכו [לאימות](#verify) גם כשאין התאמות |

החיבור המרוחק יוצא מקונטיינר המעבדה. לכן כתובת השרת ב־`CREATE SERVER` היא `operating_db:5432`. גם pgAdmin שרץ ב־Docker משתמש בכתובות של רשת Docker.

<a name="restore"></a>

## שחזור שני מסדים ריקים

בחרו את זוג הקבצים של אותה גרסה. להפעלת האפליקציה השתמשו ב־**`backup4`**.

| גרסה | חדרי ניתוח | מעבדה |
| ---: | ---: | ---: |
| שלב ג׳ · `backup3` | [קובץ dump](backup3_operating.dump) | [קובץ SQL](backup3_lab.sql) |
| שלב ד׳ · `backup4` | [קובץ dump](../שלב%20ד/backup4/backup4_operating.dump) | [קובץ SQL](../שלב%20ד/backup4/backup4_lab.sql) |

1. צרו בשורש המאגר <code dir="ltr">.env</code> לפי [התבנית](../.env.example) והגדירו בו את `OPERATING_DB_PASSWORD`. הפעילו את [שני השירותים דרך Compose](../README.md#run) בלי להריץ את `setup_stage_c.ps1`.
2. בעזרת `pg_restore` שחזרו את קובץ ה־`dump` למסד `operating_rooms` כ־`operating_admin` עם <code dir="ltr">--no-owner --no-privileges --exit-on-error</code>. הריצו שם את [עותק ההרשאות המקומי](#reader).
3. טענו את קובץ ה־`sql` למסד `my_database` כ־`admin` באמצעות `psql` עם <code dir="ltr">-v ON_ERROR_STOP=1</code>.
4. התחברו למעבדה בתפקיד שיקרא את הטבלאות הזרות. הריצו **רק את פקודת `CREATE USER MAPPING`** מהעותק המקומי של [Integrate.sql](Integrate.sql). הגיבוי כולל את הגדרות השרת והטבלאות הזרות ומשמיט את המיפוי שמכיל סיסמה.
5. [בדקו את החיבור](#verify). לאחר שחזור `backup4`, השלימו את [שדרוג שלב ד׳](../שלב%20ד/README.md#install) לפני הפעלת האפליקציה.

<details>
<summary><strong>החלפת סיסמה למיפוי קיים ויצירת גיבוי חדש</strong></summary>

לאחר עדכון הסיסמה של `operating_reader` בחדרי הניתוח, עדכנו גם את המיפוי במעבדה בתפקיד המתאים. `CREATE USER MAPPING IF NOT EXISTS` משאיר מיפוי קיים כפי שהוא. החליפו את ערך הדוגמה בעותק מקומי בלבד.

<div dir="ltr">

```sql
ALTER USER MAPPING FOR CURRENT_USER SERVER operating_rooms_server
  OPTIONS (SET password 'REPLACE_WITH_OPERATING_READER_PASSWORD');
```

</div>

[backup3.ps1](backup3.ps1) כותב את שני קובצי `backup3` ומסנן את מיפוי המשתמש מהגיבוי המקומי. הריצו אותו משורש המאגר כששני השירותים פועלים ומשתנה הסביבה `OPERATING_DB_PASSWORD` מוגדר. שמרו עותק של גיבויים קיימים לפני החלפתם.

</details>

<a name="verify"></a>

## איך בודקים שהחיבור תקין?

הריצו את [Verify.sql](Verify.sql) במסד המעבדה. את מספר המועמדים לקישור בדקו בנפרד ב־[LinkCandidates.sql](LinkCandidates.sql). אלו התוצאות שתועדו בנתוני המקור.

| בדיקה | תוצאה צפויה |
| ---: | ---: |
| [טבלאות זרות](Screenshots/01_Foreign_Tables_Imported.png) | 9 טבלאות בסכמה `operating_fdw` |
| [ספירות מקור](Screenshots/02_Database_Relation_Counts.png) | 2,000 מטופלי מעבדה, 6,000 מטופלי חדרי ניתוח ו־20,000 ניתוחים |
| [קישורים שבורים](Screenshots/03_Broken_Links_Check.png) | אפס שורות |
| [ספירות במבטים](Screenshots/04_Views_Row_Counts.png) | 20,000 הזמנות במבט הראשון ו־20,000 ניתוחים בשני |
| [מועמדים לקישור](Screenshots/11_Link_Candidates_Discovery.png) | אפס מועמדים בנתוני המקור ואפס קישורים קבועים |

**כדי לראות קישור בפועל**, הריצו את [DemoLinkSeed.sql](DemoLinkSeed.sql) בשלמותו. הוא מדגים מטופל סינתטי בשני המבטים ומבטל את השינויים ב־`ROLLBACK`. אפשר להשוות בין [ההזמנה](Screenshots/13_Demo_Link_View1_Lab_Orders.png) לבין [הניתוח](Screenshots/14_Demo_Link_View2_Surgeries.png).

לסיום, [בדיקת הרגרסיה](RegressionCheck_StageB.sql) מריצה את שמונה שאילתות השליפה משלב ב׳. אם נמחק מטופל ישירות בחדרי הניתוח, בדקו שוב קישורים שבורים. הקשר בין המסדים אינו נאכף במפתח זר רגיל.

[כל צילומי ההרצה](Screenshots/) · [תג נוסף לשלב ג׳](https://github.com/jduicb/DBProject07875/tree/stage-c-fdw)

</div>

---

<div dir="rtl" align="center">

[שלב ב׳ · שאילתות וביצועים](../שלב%20ב/README.md) · [כל שלבי הפרויקט](../README.md#stages) · [שלב ד׳ · תכנות במסד](../שלב%20ד/README.md)

</div>
