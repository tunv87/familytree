// Renders public/og-image.png (1200×630), the picture shown when a giaphagiadinh.com link is
// shared on Zalo / Facebook and used by search engines. Run: node scripts/make-og-image.mjs
import { chromium } from '@playwright/test';
import { readFileSync } from 'node:fs';

const svg = readFileSync(new URL('../public/icon.svg', import.meta.url), 'utf8');
const font = (w) =>
  readFileSync(
    new URL(
      `../node_modules/@fontsource/nunito/files/nunito-vietnamese-${w}-normal.woff2`,
      import.meta.url,
    ),
  ).toString('base64');
const latin = (w) =>
  readFileSync(
    new URL(
      `../node_modules/@fontsource/nunito/files/nunito-latin-${w}-normal.woff2`,
      import.meta.url,
    ),
  ).toString('base64');

const face = (w) => `
  @font-face { font-family: N; font-weight: ${w}; src: url(data:font/woff2;base64,${latin(w)}) format('woff2'); }
  @font-face { font-family: N; font-weight: ${w}; src: url(data:font/woff2;base64,${font(w)}) format('woff2');
    unicode-range: U+0102-0103, U+0110-0111, U+0128-0129, U+0168-0169, U+01A0-01A1, U+01AF-01B0, U+0300-0301, U+0303-0304, U+0308-0309, U+0323, U+0329, U+1EA0-1EF9, U+20AB; }`;

const html = `<!doctype html><html><head><style>
  ${face(400)} ${face(800)}
  body { margin: 0; width: 1200px; height: 630px; background: #fbf6ec; font-family: N, sans-serif;
         display: flex; align-items: center; gap: 56px; padding: 0 80px; box-sizing: border-box; color: #3b2a22; }
  .icon svg { width: 300px; height: 300px; display: block; }
  h1 { color: #a8322d; font-size: 76px; font-weight: 800; margin: 0 0 20px; line-height: 1.05; }
  p { font-size: 36px; margin: 0 0 14px; line-height: 1.3; }
  .url { font-size: 32px; font-weight: 800; color: #a8322d; margin-top: 28px; }
</style></head><body>
  <div class="icon">${svg}</div>
  <div>
    <h1>Gia Phả<br>Gia Đình</h1>
    <p>Cây gia phả dòng họ online</p>
    <p>Tự tính &amp; nhắc ngày giỗ âm lịch</p>
    <div class="url">giaphagiadinh.com · miễn phí</div>
  </div>
</body></html>`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.setContent(html);
await page.evaluate('document.fonts.ready');
await page.screenshot({ path: new URL('../public/og-image.png', import.meta.url).pathname });
await browser.close();
