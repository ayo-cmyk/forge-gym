// Renders the 3D icon set (Three.js, headless Chromium) into public/icons3d and public/ app icons.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript' };

const server = http.createServer((req, res) => {
  const p = path.join(root, decodeURIComponent(req.url.split('?')[0]));
  if (!p.startsWith(root) || !fs.existsSync(p)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': types[path.extname(p)] ?? 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
});
await new Promise(r => server.listen(0, r));
const port = server.address().port;

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
page.on('console', m => console.log('[page]', m.text()));
page.on('pageerror', e => console.error('[page error]', e));
await page.goto(`http://127.0.0.1:${port}/scripts/icons.html`);
await page.waitForFunction(() => window.ready === true);

const outDir = path.join(root, 'public', 'icons3d');
fs.mkdirSync(outDir, { recursive: true });
const names = await page.evaluate(() => window.iconNames);
const write = (file, dataUrl) => fs.writeFileSync(file, Buffer.from(dataUrl.split(',')[1], 'base64'));

for (const name of names) {
  if (name === 'appicon') continue;
  write(path.join(outDir, `${name}.png`), await page.evaluate(n => window.renderIcon(n, 256), name));
  console.log('icon', name);
}
for (const [file, size] of [['apple-touch-icon.png', 180], ['icon-192.png', 192], ['icon-512.png', 512]]) {
  write(path.join(root, 'public', file), await page.evaluate(s => window.renderIcon('appicon', s), size));
  console.log('app icon', file);
}
await browser.close();
const { execFileSync } = await import('node:child_process');
execFileSync('python3', [path.join(root, 'scripts', 'trim-icons.py'), outDir], { stdio: 'inherit' });
server.close();
