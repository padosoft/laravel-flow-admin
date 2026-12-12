// Takes the README screenshots from the static Storybook build (npm run build-storybook first).
import { createReadStream, existsSync, mkdirSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, resolve } from 'node:path';
import { chromium } from '@playwright/test';

const root = resolve(import.meta.dirname, '../storybook-static');
const out = resolve(import.meta.dirname, '../../docs/screenshots');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };

if (!existsSync(root)) throw new Error('Run npm run build-storybook first');
mkdirSync(out, { recursive: true });

const server = createServer((req, res) => {
  const path = join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  const file = path.startsWith(root) && existsSync(path) && statSync(path).isFile() ? path : join(root, 'index.html');
  res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' });
  createReadStream(file).pipe(res);
}).listen(0, '127.0.0.1');
await new Promise((r) => server.once('listening', r));
const base = `http://127.0.0.1:${server.address().port}`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, locale: 'it-IT', timezoneId: 'Europe/Rome' });
try {
  await page.goto(`${base}/iframe.html?id=studio--editor&viewMode=story`);
  await page.locator('[data-fs-node="decide"]').click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: join(out, 'studio.png') });

  await page.goto(`${base}/iframe.html?id=run--failed-with-retry&viewMode=story`);
  await page.locator('[data-fs-step="avvisa"]').waitFor();
  await page.waitForTimeout(300);
  await page.screenshot({ path: join(out, 'run.png') });
} finally {
  await browser.close();
  server.close();
}
console.log(`screenshots written to ${out}`);
