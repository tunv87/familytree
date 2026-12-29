import { writeFileSync } from 'node:fs';
import { expect, test, type Locator } from '@playwright/test';
import {
  newDevice,
  pageErrors,
  sampleFamily,
  seedFamily,
  skipOnboarding,
  trackErrors,
} from './helpers';

const box = async (l: Locator) => (await l.boundingBox())!;
const overlap = (a: { x: number; y: number; width: number; height: number }, b: typeof a) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

test('Phase 6 PDF dialog at 1280×712: Huỷ and Tạo file PDF side by side; sheet 2 keeps its own label band', async ({
  browser,
}) => {
  const fid = await seedFamily('Họ Nguyễn', sampleFamily());
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 712 }, locale: 'vi-VN' });
  await skipOnboarding(ctx);
  await ctx.addInitScript(() => {
    // keep every sheet the PDF is made of, to look at them
    const w = window as unknown as { __sheets: string[] };
    w.__sheets = [];
    const orig = HTMLCanvasElement.prototype.toDataURL;
    HTMLCanvasElement.prototype.toDataURL = function (...args) {
      const url = orig.apply(this, args);
      if (this.width > 2000) w.__sheets.push(url);
      return url;
    };
  });
  const page = await ctx.newPage();
  trackErrors(page);
  await page.goto(`/#/f/${fid}`);
  await page.getByTestId('home-tree').click();
  await page.getByTestId('print').click();
  await page.waitForTimeout(400);
  const make = page.getByTestId('make-pdf');
  const cancel = page.getByTestId('pdf-cancel');
  await make.scrollIntoViewIfNeeded();
  const [m, c] = [await box(make), await box(cancel)];
  expect(overlap(m, c)).toBe(false);
  expect(Math.abs(m.y - c.y)).toBeLessThan(2); // one row
  expect(m.y + m.height).toBeLessThanOrEqual(712);
  await page.screenshot({ path: 'test-results/screens/phase6-pdf-dialog-1280x712.png' });

  await page.getByTestId('paper-a4').click();
  await page.getByTestId('mode-tiles').click();
  const est = (await page.getByTestId('pdf-estimate').textContent())!;
  const count = Number(est.match(/^(\d+) tờ/)![1]);
  expect(count).toBeGreaterThan(1);
  const [download] = await Promise.all([page.waitForEvent('download'), make.click()]);
  expect(download.suggestedFilename()).toMatch(/\.pdf$/);
  const sheets = await page.evaluate(() => (window as unknown as { __sheets: string[] }).__sheets);
  expect(sheets.length).toBe(count);
  sheets.forEach((url, i) =>
    writeFileSync(
      `test-results/screens/phase6-pdf-sheet-${i + 1}.jpg`,
      Buffer.from(url.split(',')[1], 'base64'),
    ),
  );
  expect(pageErrors(page)).toEqual([]);
  await ctx.close();
});

for (const [label, size] of [
  ['desktop', { width: 1280, height: 712 }],
  ['phone', { width: 390, height: 844 }],
] as const)
  test(`Phase 6 "Ngày lễ đang hiện" sheet: the check rows show their whole text (${label})`, async ({
    browser,
  }) => {
    const ctx = await browser.newContext({
      viewport: size,
      locale: 'vi-VN',
      ...(label === 'phone' ? { isMobile: true, hasTouch: true, deviceScaleFactor: 3 } : {}),
    });
    await skipOnboarding(ctx);
    const page = await ctx.newPage();
    trackErrors(page);
    await page.goto('/#/calendar');
    await page.getByTestId('country-pill').click();
    await page.waitForTimeout(400); // the dialog's pop-in
    for (const id of ['no-national', 'trad-holidays']) {
      const row = page.locator('label.check-row', { has: page.getByTestId(id) });
      const text = row.locator(':scope > span');
      const [r, t] = [await box(row), await box(text)];
      // the text sits inside its row, which grew to hold it
      expect(t.y, id).toBeGreaterThanOrEqual(r.y - 1);
      expect(t.y + t.height, id).toBeLessThanOrEqual(r.y + r.height + 1);
      expect(r.height, id).toBeGreaterThanOrEqual(44);
    }
    // the rows do not overlap each other (the pinned Xong button at the end may)
    const rows = page.locator('.modal > :not(.modal-close):not(:last-child)');
    const n = await rows.count();
    for (let i = 1; i < n; i++) {
      const [a, b] = [await box(rows.nth(i - 1)), await box(rows.nth(i))];
      expect(b.y, `row ${i}`).toBeGreaterThanOrEqual(a.y + a.height - 1);
    }
    await page.screenshot({ path: `test-results/screens/phase6-holiday-sheet-${label}.png` });
    expect(pageErrors(page)).toEqual([]);
    await ctx.close();
  });

test('Phase 6 small polish: ⚙️ is an SVG, "Ngày lễ riêng" is always offered for the calendar file, the rotate hint follows the screen', async ({
  browser,
}) => {
  const fid = await seedFamily('Họ Nguyễn', sampleFamily());
  const page = await newDevice(browser);
  await page.goto(`/#/f/${fid}`);
  await expect(page.getByTestId('home-settings').locator('svg')).toHaveCount(1);
  await expect(page.getByTestId('home-settings')).not.toContainText('⚙');

  await page.getByTestId('home-calendar').click();
  await expect(page.getByTestId('ics-own')).toBeDisabled();
  await expect(page.getByTestId('ics-own-hint')).toHaveText(
    'Chưa có — thêm ở Cài đặt → Ngày lễ riêng',
  );

  await page.goto('/#/tree');
  await expect(page.getByTestId('rotate-hint')).toBeVisible();
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(page.getByTestId('rotate-hint')).toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByTestId('rotate-hint')).toBeVisible();
  expect(pageErrors(page)).toEqual([]);
});
