# mcp-selenium

Standalone offline Windows build of a Selenium MCP server, packaged as a
single `.exe` (Node.js Single Executable Application) — WebDriver paths are
resolved explicitly via `drivers-config.json`, with no network dependency
or reliance on Selenium Manager.

---

## Source code for mcp-selenium.exe

### Files

- **`mcp-selenium-patched-source.mjs`** —
  The full server source code, exactly as bundled into `mcp-selenium.exe`.
  Fully readable (not minified) — this is the standalone fork this project
  continues from.

### Origin

Originally based on [`@angiejones/mcp-selenium`](https://github.com/angiejones/mcp-selenium)
(v0.2.3), with the changes listed below. This is an independent fork — there
is no dependency on the original source or its npm package for maintenance
or rebuilding.

### What changed from the original, and why

| # | Change | Reason |
|---|---|---|
| 1 | `accessibility-snapshot.js` content is inlined as a string literal, instead of `readFileSync` on a relative path | A bundled EXE has no original project folder structure — the relative file read would fail |
| 2 | Version string (`"0.2.3"`) is inlined directly, instead of reading `package.json` | Same reason — no `package.json` available at runtime inside the EXE |
| 3 | All code after the imports is wrapped in `async function main() { ... }` instead of using module-level `await` | Node.js Single Executable Applications (the official EXE packaging method) require CommonJS, which doesn't support top-level await |
| 4 | Added `loadDriversConfig()` and `resolveDriverPath()`, which read `drivers-config.json` from the exe's own folder | This is the mechanism that replaces "Selenium Manager" — explicit driver path resolution, no network required |
| 5 | Each of the `chrome`/`edge`/`firefox` cases now calls `.setChromeService(...)` / `.setEdgeService(...)` / `.setFirefoxService(...)` with the path from #4 | Forces Selenium to use the configured driver, and prevents any network access attempt |
| 6 | `.forBrowser('edge')` fixed to `.forBrowser('MicrosoftEdge')` | **Fixes a real bug in the original package** — selenium-webdriver's internal `Browser.EDGE` constant equals `'MicrosoftEdge'`, not `'edge'`, so the internal comparison never matched and every Edge launch failed with `Do not know how to build driver: edge`, regardless of EXE packaging |

Everything else — every tool exposed via MCP (navigate, interact, send_keys,
get_element_text, take_screenshot, cookies, alerts, diagnostics, etc.) —
is **unchanged** from the original.

### How to build the EXE from this source

1. **Install dependencies:**
   ```
   npm install @modelcontextprotocol/sdk selenium-webdriver zod esbuild
   ```

2. **Bundle into a single CommonJS file with esbuild:**
   ```
   npx esbuild mcp-selenium-patched-source.mjs --bundle --platform=node --format=cjs --target=node20 --outfile=bundle.cjs
   ```

3. **Create the Node.js Single Executable Application config** — `sea-config.json`:
   ```json
   {
     "main": "bundle.cjs",
     "output": "sea-prep.blob",
     "disableExperimentalSEAWarning": true
   }
   ```
   then:
   ```
   node --experimental-sea-config sea-config.json
   ```

4. **Copy node.exe and inject the blob into it** (postject):
   ```
   node -e "require('fs').copyFileSync(process.execPath, 'mcp-selenium.exe')"
   npx postject mcp-selenium.exe NODE_SEA_BLOB sea-prep.blob --sentinel-fuse NODE_SEA_FUSE_fce680ab2cc467b6e072b8b5df1996b2 --overwrite
   ```

5. **Place `drivers-config.json` next to the exe** (not included in this
   repo — it belongs to the distribution package, not the source), with
   paths to the matching WebDriver executable for each browser. Without it,
   every `start_browser` call fails with a clear error instead of attempting
   any network access.
