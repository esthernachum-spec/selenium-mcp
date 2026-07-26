const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const srcDir = path.join(root, 'node_modules', '@angiejones', 'mcp-selenium', 'src', 'lib');
const src = fs.readFileSync(path.join(srcDir, 'server.js'), 'utf8');
const snapshot = fs.readFileSync(path.join(srcDir, 'accessibility-snapshot.js'), 'utf8');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'node_modules', '@angiejones', 'mcp-selenium', 'package.json'), 'utf8'));

let out = src;

const versionBlock = `// Create an MCP server
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { version } = require('../../package.json');`;

const versionReplacement = `// Create an MCP server
const version = ${JSON.stringify(pkg.version)};`;

if (!out.includes(versionBlock)) {
  console.error('VERSION BLOCK NOT FOUND');
  process.exit(1);
}
out = out.replace(versionBlock, versionReplacement);

const snapshotBlock = `const accessibilitySnapshotScript = readFileSync(
    new URL('./accessibility-snapshot.js', import.meta.url), 'utf-8'
);`;

const snapshotReplacement = `const accessibilitySnapshotScript = ${JSON.stringify(snapshot)};`;

if (!out.includes(snapshotBlock)) {
  console.error('SNAPSHOT BLOCK NOT FOUND');
  process.exit(1);
}
out = out.replace(snapshotBlock, snapshotReplacement);

// No Selenium Manager: driver executables are resolved explicitly from
// drivers-config.json next to the packaged exe (offline-friendly — no
// network calls, no bundled selenium-manager.exe).
const driversConfigPatch = `import path from 'path';
import { existsSync, readFileSync as readFileSyncNode } from 'fs';
import { ServiceBuilder as ChromeServiceBuilder } from 'selenium-webdriver/chrome.js';
import { ServiceBuilder as EdgeServiceBuilder } from 'selenium-webdriver/edge.js';
import { ServiceBuilder as FirefoxServiceBuilder } from 'selenium-webdriver/firefox.js';

function loadDriversConfig() {
    const configPath = path.join(path.dirname(process.execPath), 'drivers-config.json');
    if (!existsSync(configPath)) {
        throw new Error(\`drivers-config.json not found next to the executable (expected at \${configPath}). Create it with a path for each browser you want to use, e.g. {"chrome": "C:\\\\\\\\WebDrivers\\\\\\\\chromedriver.exe"}\`);
    }
    try {
        return JSON.parse(readFileSyncNode(configPath, 'utf-8'));
    } catch (e) {
        throw new Error(\`Failed to parse drivers-config.json at \${configPath}: \${e.message}\`);
    }
}

function resolveDriverPath(browser) {
    const config = loadDriversConfig();
    const entry = config[browser];
    if (!entry) {
        throw new Error(\`No driver path configured for browser "\${browser}" in drivers-config.json. Add a "\${browser}" entry pointing to the driver executable.\`);
    }
    const resolved = path.isAbsolute(entry) ? entry : path.join(path.dirname(process.execPath), entry);
    if (!existsSync(resolved)) {
        throw new Error(\`Driver executable for "\${browser}" not found at \${resolved} (from drivers-config.json).\`);
    }
    return resolved;
}
`;

const shebang = '#!/usr/bin/env node\n';
if (!out.startsWith(shebang)) {
  console.error('SHEBANG NOT FOUND AT START');
  process.exit(1);
}
out = shebang + driversConfigPatch + out.slice(shebang.length);

// Route chrome/edge/firefox through explicit ServiceBuilder instances instead
// of letting the Builder fall through to Selenium Manager auto-resolution.
const chromeCaseBlock = `                case 'chrome': {
                    const chromeOptions = new ChromeOptions();
                    if (options.headless) {
                        chromeOptions.addArguments('--headless=new');
                    }
                    if (options.arguments) {
                        options.arguments.forEach(arg => chromeOptions.addArguments(arg));
                    }
                    driver = await builder
                        .forBrowser('chrome')
                        .setChromeService(new ChromeServiceBuilder(resolveDriverPath('chrome')))
                        .setChromeOptions(chromeOptions)
                        .build();
                    break;
                }`;
const chromeCaseOriginal = `                case 'chrome': {
                    const chromeOptions = new ChromeOptions();
                    if (options.headless) {
                        chromeOptions.addArguments('--headless=new');
                    }
                    if (options.arguments) {
                        options.arguments.forEach(arg => chromeOptions.addArguments(arg));
                    }
                    driver = await builder
                        .forBrowser('chrome')
                        .setChromeOptions(chromeOptions)
                        .build();
                    break;
                }`;
if (!out.includes(chromeCaseOriginal)) {
  console.error('CHROME CASE BLOCK NOT FOUND');
  process.exit(1);
}
out = out.replace(chromeCaseOriginal, chromeCaseBlock);

const edgeCaseOriginal = `                case 'edge': {
                    const edgeOptions = new EdgeOptions();
                    if (options.headless) {
                        edgeOptions.addArguments('--headless=new');
                    }
                    if (options.arguments) {
                        options.arguments.forEach(arg => edgeOptions.addArguments(arg));
                    }
                    driver = await builder
                        .forBrowser('edge')
                        .setEdgeOptions(edgeOptions)
                        .build();
                    break;
                }`;
const edgeCaseBlock = `                case 'edge': {
                    const edgeOptions = new EdgeOptions();
                    if (options.headless) {
                        edgeOptions.addArguments('--headless=new');
                    }
                    if (options.arguments) {
                        options.arguments.forEach(arg => edgeOptions.addArguments(arg));
                    }
                    driver = await builder
                        .forBrowser('MicrosoftEdge')
                        .setEdgeService(new EdgeServiceBuilder(resolveDriverPath('edge')))
                        .setEdgeOptions(edgeOptions)
                        .build();
                    break;
                }`;
if (!out.includes(edgeCaseOriginal)) {
  console.error('EDGE CASE BLOCK NOT FOUND');
  process.exit(1);
}
out = out.replace(edgeCaseOriginal, edgeCaseBlock);

const firefoxCaseOriginal = `                case 'firefox': {
                    const firefoxOptions = new FirefoxOptions();
                    if (options.headless) {
                        firefoxOptions.addArguments('--headless');
                    }
                    if (options.arguments) {
                        options.arguments.forEach(arg => firefoxOptions.addArguments(arg));
                    }
                    driver = await builder
                        .forBrowser('firefox')
                        .setFirefoxOptions(firefoxOptions)
                        .build();
                    break;
                }`;
const firefoxCaseBlock = `                case 'firefox': {
                    const firefoxOptions = new FirefoxOptions();
                    if (options.headless) {
                        firefoxOptions.addArguments('--headless');
                    }
                    if (options.arguments) {
                        options.arguments.forEach(arg => firefoxOptions.addArguments(arg));
                    }
                    driver = await builder
                        .forBrowser('firefox')
                        .setFirefoxService(new FirefoxServiceBuilder(resolveDriverPath('firefox')))
                        .setFirefoxOptions(firefoxOptions)
                        .build();
                    break;
                }`;
if (!out.includes(firefoxCaseOriginal)) {
  console.error('FIREFOX CASE BLOCK NOT FOUND');
  process.exit(1);
}
out = out.replace(firefoxCaseOriginal, firefoxCaseBlock);

// Wrap everything after the static imports in an async main() so there is no
// top-level await left in the source — required for esbuild's CJS output,
// since CommonJS modules cannot contain top-level await.
const splitMarker = "import { Options as SafariOptions } from 'selenium-webdriver/safari.js';";
const splitIdx = out.indexOf(splitMarker);
if (splitIdx === -1) {
  console.error('SPLIT MARKER NOT FOUND');
  process.exit(1);
}
const headEnd = splitIdx + splitMarker.length;
const head = out.slice(0, headEnd);
const tail = out.slice(headEnd);
out = `${head}\n\nasync function main() {${tail}\n}\nmain().catch((err) => { console.error(err); process.exitCode = 1; });\n`;

fs.writeFileSync(path.join(__dirname, 'entry.mjs'), out, 'utf8');
console.log('entry.mjs written, length', out.length);
