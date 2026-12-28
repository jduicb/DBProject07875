<div dir="rtl" align="center">

# שלב ב׳ · שאילתות וביצועים במעבדה

[עמוד הפרויקט](../README.md) · **[דוח שלב ב׳](דוח%20הפרויקט%20שלב%20ב.md)** · [תג הגשה](https://github.com/jduicb/DBProject07875/tree/שלב_ב)

[מפת השאילתות](#queries) · [הרצה ואילוצים](#run) · [מדידות](#plans) · [גיבוי](#backup)

</div>

<div dir="rtl">

צוות המעבדה רוצה לזהות מטופלים חוזרים, להשוות עומסים בין טכנאים ולבדוק אילו בדיקות נפוצות בכל מחלקה. שמונה שאילתות עונות על השאלות האלה בעזרת 63,000 הרשומות משלב א׳. לארבע הראשונות כתבנו שתי חלופות והשווינו את תוכניות הביצוע שלהן.

<a name="queries"></a>

## שמונה שאילתות והמסכים שבהם הן משמשות

פתחו את [Queries.sql](Queries.sql) וחפשו את מספר השאילתה. לחיצה על המספר בטבלה תפתח צילום של התוצאה.

| שאילתה | השאלה שהמסך עונה עליה | מסך |
| ---: | ---: | ---: |
| [Q1](Screenshots/Q1_A_Result_Recheck.png) | למי יש לפחות חמש הזמנות וכמה בדיקות נכללות בהן? | מטופלים |
| [Q2](Screenshots/Q2_A_Result_EXISTS.png) | אילו סוגי בדיקות פעילים נמצאו בהזמנות שהושלמו? | קטלוג |
| [Q3](Screenshots/Q3_A_Result_JOIN_GROUP_BY.png) | מי טיפל ב־20 הזמנות לפחות ובכמה מטופלים שונים? | עובדי מעבדה |
| [Q4](Screenshots/Q4_A_Result_CTE.png) | באילו הזמנות סכום מחירי הבדיקות גבוה מהממוצע להזמנה? | הזמנות |
| [Q5](Screenshots/Q5_Result_Monthly_Orders.png) | כמה הזמנות ובדיקות נרשמו לפי חודש וסטטוס למטופלים עם ספק ביטוח רשום? | הזמנות |
| [Q6](Screenshots/Q6_Result_Order_Details.png) | אילו הזמנות עם בדיקות נפתחו בימים 1–7 בחודש, מי טיפל בהן ומה מחירן? | הזמנות |
| [Q7](Screenshots/Q7_Result_Tests_By_Department.png) | אילו בדיקות מבקשת כל מחלקה וכמה מהן הושלמו? | קטלוג |
| [Q8](Screenshots/Q8_Result_Technician_Completion.png) | מה שיעור הבדיקות שהושלמו אצל כל טכנאי? | עובדי מעבדה |

ב־`Q2` גם הבדיקה עצמה צריכה להיות מסומנת כהושלמה. ב־`Q4` וב־`Q6` הסכום מחושב לפי מחירי הקטלוג הנוכחיים. ב־`Q7` נכללות הזמנות שבביצוע או שהושלמו. ב־`Q8` כל בדיקה נספרת בנפרד, גם כשכמה בדיקות שייכות לאותה הזמנה.

<a name="run"></a>

## איך מריצים ומה נשמר?

התחברו ב־pgAdmin או ב־`psql` לעותק של [מסד שלב א׳](../שלב%20א/README.md#setup) ובדקו את [ספירות הפתיחה](Screenshots/00_Database_Row_Counts.png). אם שחזרתם את [גיבוי שלב ב׳](#backup), האילוצים והאינדקסים כבר קיימים.

1. **שליפה ומדידה** — ב־`Q1` עד `Q4` הריצו את הפקודה עם `EXPLAIN (ANALYZE, BUFFERS)` לקבלת תוכנית ביצוע. כדי לראות שורות, סמנו את השאילתה שאחריה במלואה, כולל `WITH` אם קיים. בשאילתות השליפה `Q1` עד `Q8` ובחלופותיהן, `LIMIT 5` מגביל את התוצאה לחמש שורות.
2. **עדכון ומחיקה** — בחלק השני של [Queries.sql](Queries.sql) הריצו כל קטע מ־`BEGIN` עד `ROLLBACK` באותו חיבור. השוו את המצב לפני השינוי, את השורות שהחזיר `RETURNING` ואת המצב לפני הביטול.
3. **אילוצים** — ב־[Constraints.sql](Constraints.sql) הריצו פעם אחת רק את שלוש פקודות `ALTER TABLE` ושמרו אותן. אחר כך הריצו כל `INSERT` בנפרד. כל ניסיון אמור להיכשל עם `23514`, והספירה בסוף הקובץ צריכה להחזיר אפס בכל טבלה.
4. **אינדקסים** — הריצו את [Index.sql](Index.sql) על עותק שעדיין אין בו את שלושת האינדקסים. שמרו את תוכניות הביצוע לפני יצירתם והשוו לתוצאות שאחרי `ANALYZE`.

**הדגמת שמירה קבועה** נמצאת בקובץ נפרד, [RollbackCommit.sql](RollbackCommit.sql). בחלק הראשון [ביטול השינוי](Screenshots/Rollback_After_Rollback.png) מחזיר להזמנה 1 את הקדימות הקודמת. בחלק השני [שמירת השינוי](Screenshots/Commit_After_Commit.png) משנה את קדימות הזמנה 2 גם אחרי סיום הטרנזקציה. הריצו אותו על עותק בדיקה.

<details>
<summary><strong>מה משתנה בכל אחת משש ההדגמות?</strong></summary>

| דוגמה | הפעולה | תוצאה לפני הביטול בנתוני שלב א׳ |
| ---: | ---: | ---: |
| [U1](Screenshots/U1_Update_Returning.png) | העלאת קדימות להזמנות של מטופלי Maccabi | הזמנות 2 ו־6 מקבלות קדימות 1 |
| [U2](Screenshots/U2_Update_Returning.png) | ייקור סוגי בדיקות בהזמנות 1, 4 ו־7 | שישה מחירי קטלוג עולים ב־10% |
| [U3](Screenshots/U3_Update_Returning.png) | השלמת בדיקות שבביצוע | שלושה שיוכים עוברים ל־`completed` |
| [D1](Screenshots/D1_Delete_Returning.png) | הסרת בדיקות ממתינות מהזמנה 3 | שני שיוכים נמחקים |
| [D2](Screenshots/D2_Delete_Returning.png) | הסרת בדיקות ממתינות מהזמנות 6 ו־9 | ארבעה שיוכים נמחקים |
| [D3](Screenshots/D3_Delete_Returning.png) | מחיקת הזמנה ישנה וממתינה ללא בדיקות | הזמנת הדגמה `9000001` נוצרת ונמחקת באותה טרנזקציה |

</details>

<details>
<summary><strong>שלושת אילוצי CHECK ודוגמאות להפרה</strong></summary>

| עמודה | ערכים מותרים | ניסיון שנדחה |
| ---: | ---: | ---: |
| קדימות הזמנה · `priority` | 1 עד 3 | [קדימות 9](Screenshots/C1_Priority_Violation.png) |
| מחיר בדיקה · `standard_price` | מחיר שאינו שלילי או `NULL` | [מחיר שלילי](Screenshots/C2_Negative_Price_Violation.png) |
| פעילות טכנאי · `active` | 0 או 1 | [ערך 7](Screenshots/C3_Technician_Active_Violation.png) |

</details>

<a name="plans"></a>

## מה למדנו ממדידות הביצועים?

**החיפוש לפי מטופל התקצר מ־2.426 ל־0.145 אלפיות השנייה.** בחיפוש לפי תאריך זמן הריצה דווקא עלה מעט. כל תא מספרי מקשר לתוכנית הביצוע שנמדדה, והזמנים מוצגים באלפיות השנייה.

| חיפוש ועמודת האינדקס | לפני | אחרי |
| ---: | ---: | ---: |
| הזמנות בטווח תאריכים · `ordered_at` | [1.745](Screenshots/I1_Before_Explain.png) | [1.915](Screenshots/I1_After_Explain.png) |
| הזמנות של מטופל · `patient_id` | [2.426](Screenshots/I2_Before_Explain.png) | [0.145](Screenshots/I2_After_Explain.png) |
| הזמנות לפי סוג בדיקה · `test_id` | [5.478](Screenshots/I3_Before_Explain.png) | [0.460](Screenshots/I3_After_Explain.png) |

המפתח של `contains` מתחיל ב־`order_id`. האינדקס השלישי מאפשר לחפש ישירות לפי `test_id` גם כשמספר ההזמנה אינו ידוע. הזמנים נמדדו פעם אחת לכל מצב ועשויים להשתנות לפי המטמון והעומס על השרת.

<details>
<summary><strong>השוואת שתי החלופות של Q1 עד Q4</strong></summary>

| שאילתה | חלופה א׳ | חלופה ב׳ |
| ---: | ---: | ---: |
| `Q1` | [צירוף וקיבוץ](Screenshots/Q1_A_Explain_Analyze.png) | [תתי־שאילתות מתואמות](Screenshots/Q1_B_Explain_Analyze.png) |
| `Q2` | [בדיקת קיום באמצעות EXISTS](Screenshots/Q2_A_Explain_Analyze_EXISTS.png) | [צירוף והסרת כפילויות](Screenshots/Q2_B_Explain_Analyze_JOIN_DISTINCT.png) |
| `Q3` | [קיבוץ אחרי הצירוף](Screenshots/Q3_A_Explain_Analyze_JOIN_GROUP_BY.png) | [קיבוץ לפני הצירוף](Screenshots/Q3_B_Explain_Analyze_Derived_Subquery.png) |
| `Q4` | [חישוב ממוצע בעזרת CTE](Screenshots/Q4_A_Explain_Analyze_CTE.png) | [חישוב ממוצע בפונקציית חלון](Screenshots/Q4_B_Explain_Analyze_Window.png) |

ב־`Q1` יש לספור הזמנה גם אם עדיין לא שויכו לה בדיקות. לכן חלופה א׳ משתמשת ב־`LEFT JOIN` וב־`COUNT(DISTINCT o.order_id)`. החלופות נמדדו בגרסאות שונות של PostgreSQL, 18 ו־17, ולכן קשה לבודד את השפעת הניסוח על הזמן.

</details>

<a name="backup"></a>

## גיבוי והמשך לשלב ג׳

[backup2.dump](backup2.dump) נוצר אחרי הוספת האילוצים והאינדקסים והדגמת `COMMIT`. [בדיקת הגיבוי](Screenshots/Backup2_Created_And_List.png) ו[שחזור למסד נפרד](Screenshots/Backup2_Restore_Verified.png) תיעדו 63,000 רשומות.

כדי להתחיל את שלב ג׳ מהגיבוי, הפעילו את [שירות המעבדה](../compose.yaml) והמתינו שיהיה זמין. **רק אם `my_database` ריק**, הריצו ב־PowerShell משורש המאגר את הפקודות הבאות.

<div dir="ltr">

```powershell
docker cp "./שלב ב/backup2.dump" postgres_db:/tmp/backup2.dump
docker exec postgres_db pg_restore -U admin -d my_database --no-owner --no-privileges --exit-on-error /tmp/backup2.dump
```

</div>

[הדוח המלא עם הקוד וההסברים](דוח%20הפרויקט%20שלב%20ב.md) · [כל צילומי ההרצות](Screenshots/)

</div>

---

<div dir="rtl" align="center">

[שלב א׳ · תכנון ואכלוס](../שלב%20א/README.md) · [כל שלבי הפרויקט](../README.md#stages) · [שלב ג׳ · שילוב האגפים](../שלב%20ג/README.md)

</div>
