/** Opens the official IKEA Germany planner in Chromium. This is intentionally a safe hand-off,
 * not a brittle auto-clicker: IKEA planner DOM, authentication and project APIs are undocumented.
 * Once the user confirms a supported flow, add selectors in a separate adapter. */
import { chromium } from 'playwright';
const kind = process.argv[2] ?? 'pax';
const urls = {
  pax: 'https://www.ikea.com/addon-app/storageone/pax/web/latest/de/de/',
  metod: 'https://kitchen.planner.ikea.com/de/de/'
};
if (!urls[kind]) throw new Error('Use: npm run planner:pax OR npm run planner:metod');
const browser = await chromium.launch({ headless: false });
const page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
await page.goto(urls[kind], { waitUntil: 'domcontentloaded' });
console.log(`Opened IKEA ${kind.toUpperCase()} planner. Complete sign-in and planning in the browser.`);
console.log('No project data has been injected; IKEA does not document a public project-creation API.');
