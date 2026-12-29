import { expect, test, type Page } from '@playwright/test';
import { newDevice, seedFamily, type SeedPerson } from './helpers';

/** Relative luminance contrast of two CSS rgb() colours. */
async function contrast(page: Page, testId: string): Promise<number> {
  return page.getByTestId(testId).evaluate((el) => {
    const s = getComputedStyle(el);
    const rgb = (c: string) => (c.match(/\d+(\.\d+)?/g) ?? []).slice(0, 3).map(Number);
    const lum = ([r, g, b]: number[]) => {
      const f = (v: number) => {
        v /= 255;
        return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
    };
    const a = lum(rgb(s.color));
    const b = lum(rgb(s.backgroundColor));
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  });
}

test('QA 1.1 the "Tạo file PDF" button is readable (white on red) on phone and laptop', async ({
  browser,
}) => {
  const fid = await seedFamily('Họ Trần', {
    a0000000001: { name: 'Trần Văn A', gender: 'm' },
  });
  for (const device of ['iPhone 14', 'Desktop Chrome']) {
    const page = await newDevice(browser, { device });
    await page.goto(`/#/f/${fid}`);
    await page.getByTestId('home-tree').click();
    await page.getByTestId('print').click();
    await expect(page.getByTestId('make-pdf')).toBeVisible();
    expect(await contrast(page, 'make-pdf')).toBeGreaterThanOrEqual(4.5);
    await page.context().close();
  }
});

test('QA 1.2 own holidays: no 31/2, the right message, one message per field', async ({
  browser,
}) => {
  const page = await newDevice(browser);
  await page.goto('/#/settings');
  await page.getByTestId('add-holiday').click();
  await page.getByTestId('holiday-save').click();
  await expect(page.getByTestId('holiday-error')).toHaveText('Cần nhập tên ngày lễ');
  await page.getByTestId('holiday-name').fill('Ngày không có');
  // every year: day and month only, side by side
  await expect(page.getByTestId('holiday-date-y')).toHaveCount(0);
  await page.getByTestId('holiday-date-d').fill('31');
  await page.getByTestId('holiday-date-m').fill('2');
  await page.getByTestId('holiday-save').click();
  await expect(page.getByTestId('custom-holidays')).not.toContainText('Ngày không có');
  await expect(page.getByText('Ngày này không có trong lịch')).toHaveCount(1);
  // a day out of range: said once, not twice
  await page.getByTestId('holiday-date-d').fill('32');
  await expect(page.locator('.modal .error')).toHaveCount(1);
  await page.getByTestId('holiday-date-d').fill('29');
  await page.getByTestId('holiday-save').click();
  await expect(page.getByTestId('custom-holidays')).toContainText('Ngày không có');
});

test('QA 1.2 the holiday form fits a 1280×712 laptop without scrolling', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 712 }, locale: 'vi-VN' });
  const page = await ctx.newPage();
  await page.goto('/#/settings');
  await page.getByTestId('add-holiday').click();
  const fits = await page.locator('.modal').evaluate((m) => m.scrollHeight <= m.clientHeight + 1);
  expect(fits).toBe(true);
  await ctx.close();
});

test('QA 1.3 children linked only to cụ bà show under cụ ông too, and xưng hô is "cháu nội"', async ({
  browser,
}) => {
  const people: Record<string, SeedPerson> = {
    cuong00001: { name: 'Cụ Ông', gender: 'm', spouses: { cuba000001: true } },
    cuba000001: { name: 'Cụ Bà', gender: 'f', spouses: { cuong00001: true } },
    contrai001: { name: 'Con Trai', gender: 'm', motherId: 'cuba000001' },
    chaunoi001: { name: 'Cháu Nội', gender: 'm', fatherId: 'contrai001' },
  };
  const fid = await seedFamily('Họ Lê', people);
  const page = await newDevice(browser);
  await page.goto(`/#/f/${fid}`);
  await expect(page.getByTestId('home-people')).toBeVisible();
  await page.goto('/#/p/cuong00001');
  await expect(page.getByTestId('person-name')).toHaveText('Cụ Ông');
  await expect(page.getByText('Con Trai')).toBeVisible();
  await page.goto('/#/kinship?a=cuong00001&b=chaunoi001');
  await expect(page.getByTestId('kin-result')).toContainText('Cháu Nội: cháu nội');
  await expect(page.getByTestId('kin-result')).not.toContainText('bên vợ');
});

test('QA 1.5 en-US phone: switching to VN shows Vietnam holidays and a Vietnamese title', async ({
  browser,
}) => {
  const ctx = await browser.newContext({ locale: 'en-US' });
  const page = await ctx.newPage();
  await page.goto('/#/calendar');
  await expect(page).toHaveTitle(/Family Tree/);
  await page.getByTestId('lang-switch').click();
  await expect(page).toHaveTitle(/Gia Phả/);
  await page.goto('/#/settings');
  await expect(page.getByTestId('country-select')).toHaveValue('VN');
  await ctx.close();
});

test('QA 1.6 settings: the xưng hô note follows the region; header on one line at 390 px', async ({
  browser,
}) => {
  const page = await newDevice(browser);
  await page.goto('/#/settings');
  await page.getByTestId('region-bac').click();
  await expect(page.getByTestId('region-hint')).toContainText('Miền Bắc');
  await page.getByTestId('region-nam').click();
  await expect(page.getByTestId('region-hint')).toContainText('Miền Nam');
  await page.goto('/#/calendar');
  const h1 = page.locator('.topbar h1');
  // one line: no taller than 1.6 × the font size
  await expect(h1).toHaveText('Lịch âm dương');
  const { height, font } = await h1.evaluate((el) => ({
    height: el.getBoundingClientRect().height,
    font: Number.parseFloat(window.getComputedStyle(el).fontSize),
  }));
  expect(height, `h1 ${height}px for a ${font}px font`).toBeLessThan(font * 1.6);
});
