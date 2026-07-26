# mcp-selenium

בנייה עצמאית (offline) של שרת MCP ל-Selenium, כקובץ EXE בודד לוינדוס
(Node.js Single Executable Application) — נתיבי WebDriver מוגדרים במפורש
דרך `drivers-config.json`, ללא כל תלות ברשת או ב-Selenium Manager.

---

## קוד המקור של mcp-selenium.exe

### קבצים

- **`mcp-selenium-patched-source.mjs`** —
  קוד המקור המלא של השרת, כפי שנארז בפועל ל-`mcp-selenium.exe`. קובץ זה קריא
  לגמרי (לא minified), וזהו ה-fork העצמאי שממנו ממשיכים קדימה.

### מקור

הפרויקט מבוסס במקור על [`@angiejones/mcp-selenium`](https://github.com/angiejones/mcp-selenium)
(גרסה 0.2.3), עם השינויים המפורטים למטה. זהו fork עצמאי — אין תלות בקוד
המקורי או בחבילת ה-npm שלו לצורך תחזוקה או בנייה מחדש.

### מה שונה מהמקור, ולמה

| # | שינוי | סיבה |
|---|---|---|
| 1 | תוכן `accessibility-snapshot.js` הוטמע כמחרוזת בקוד, במקום `readFileSync` על קובץ יחסי | בתוך EXE ארוז אין את מבנה התיקיות המקורי של הפרויקט — קריאת קובץ יחסי הייתה נכשלת |
| 2 | מספר הגרסה (`"0.2.3"`) הוטמע ישירות בקוד, במקום קריאה מ-`package.json` | אותה סיבה — אין `package.json` זמין בזמן ריצה בתוך ה-EXE |
| 3 | כל הקוד שאחרי הייבוא (`import`) עטוף ב-`async function main() { ... }` במקום להשתמש ב-`await` ברמת המודול | Node.js Single Executable Application (השיטה הרשמית לאריזת EXE) דורש CommonJS, שלא תומך ב-top-level await |
| 4 | נוספו הפונקציות `loadDriversConfig()` ו-`resolveDriverPath()`, שקוראות את `drivers-config.json` מהתיקייה של ה-exe | זהו המנגנון שמחליף את "Selenium Manager" — קביעת נתיב driver מפורש, ללא צורך ברשת |
| 5 | בכל אחד ממקרי `chrome`/`edge`/`firefox` נוספה קריאה ל-`.setChromeService(...)` / `.setEdgeService(...)` / `.setFirefoxService(...)` עם הנתיב מ-#4 | מכריח את Selenium להשתמש בדרייבר שהוגדר, ומונע ניסיון גישה לרשת |
| 6 | `.forBrowser('edge')` תוקן ל-`.forBrowser('MicrosoftEdge')` | **תיקון באג אמיתי בחבילה המקורית** — הקבוע הפנימי של selenium-webdriver בשם `Browser.EDGE` שווה ל-`'MicrosoftEdge'` ולא `'edge'`, כך שההשוואה הפנימית מעולם לא הצליחה, וכל קריאה ל-Edge נכשלה עם השגיאה `Do not know how to build driver: edge`, ללא קשר לאריזה ל-EXE |

שאר הלוגיקה — כל הכלים שנחשפים דרך MCP (navigate, interact, send_keys,
get_element_text, take_screenshot, cookies, alerts, diagnostics וכו') —
**זהה לחלוטין** למקור, ללא כל שינוי.

### איך בונים ממנו EXE

1. **התקנת תלויות:**
   ```
   npm install @modelcontextprotocol/sdk selenium-webdriver zod esbuild
   ```

2. **איגוד (bundle) לקובץ CommonJS יחיד עם esbuild:**
   ```
   npx esbuild mcp-selenium-patched-source.mjs --bundle --platform=node --format=cjs --target=node20 --outfile=bundle.cjs
   ```

3. **יצירת קובץ הגדרות ל-Node.js Single Executable Application** — `sea-config.json`:
   ```json
   {
     "main": "bundle.cjs",
     "output": "sea-prep.blob",
     "disableExperimentalSEAWarning": true
   }
   ```
   ולאחר מכן:
   ```
   node --experimental-sea-config sea-config.json
   ```

4. **העתקת node.exe והטמעת ה-blob בתוכו** (postject):
   ```
   node -e "require('fs').copyFileSync(process.execPath, 'mcp-selenium.exe')"
   npx postject mcp-selenium.exe NODE_SEA_BLOB sea-prep.blob --sentinel-fuse NODE_SEA_FUSE_fce680ab2cc467b6e072b8b5df1996b2 --overwrite
   ```

5. **הנחת `drivers-config.json` לצד ה-exe** (לא כלול בריפו זה — הוא חלק מחבילת
   ההפצה, לא מהקוד), עם נתיבים לקבצי ה-WebDriver המתאימים לכל דפדפן. ללא
   הקובץ הזה, כל קריאה ל-`start_browser` תיכשל עם שגיאה ברורה במקום לנסות
   לגשת לרשת.
