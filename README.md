# selenium-mcp
Standalone offline Windows .exe build of mcp-selenium (Node SEA) — explicit driver paths via drivers-config.json, no network/Selenium Manager dependency.

---

# קוד המקור של mcp-selenium.exe

## קבצים

- **`original-server.js`** / **`original-accessibility-snapshot.js`** / **`original-package.json`** —
  העתק מדויק וללא שינוי של הקבצים המקוריים מחבילת ה-npm
  `@angiejones/mcp-selenium@0.2.3` (https://github.com/angiejones/mcp-selenium).

- **`mcp-selenium-patched-source.mjs`** —
  התוצאה **בפועל** שנארזה ל-`mcp-selenium.exe`. זהו `original-server.js` לאחר
  החלת השינויים המתוארים למטה. קובץ זה קריא לגמרי (לא minified) — כל הקוד של
  הכלים (start_browser, navigate, interact וכו') זהה למקור.

- **`build-patches.cjs`** —
  סקריפט Node.js שמייצר את `mcp-selenium-patched-source.mjs` מתוך
  `original-server.js` בצורה **אוטומטית ובת-שחזור** (לא נערך ידנית). מריצים
  אותו עם `node build-patches.cjs` כדי לשחזר בדיוק את אותה תוצאה, גם אם
  מעדכנים בעתיד לגרסה חדשה יותר של החבילה המקורית.

## מה שונה מהמקור, ולמה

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

## איך זה נארז בפועל ל-EXE (לצורך שחזור מלא)

1. `node build-patches.cjs` → מייצר את `mcp-selenium-patched-source.mjs`.
2. `esbuild mcp-selenium-patched-source.mjs --bundle --platform=node --format=cjs --outfile=bundle.cjs` →
   מאגד את הקובץ יחד עם כל התלויות שלו (`selenium-webdriver`, `@modelcontextprotocol/sdk`, `zod`) לקובץ CJS בודד.
3. `node --experimental-sea-config sea-config.json` → יוצר blob של Node.js Single Executable Application.
4. `postject mcp-selenium.exe NODE_SEA_BLOB sea-prep.blob --sentinel-fuse ...` →
   מטמיע את ה-blob לתוך עותק של `node.exe`, ומייצר את `mcp-selenium.exe` הסופי.
