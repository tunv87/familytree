import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { newDevice, pageErrors, sampleFamily, seedFamily } from './helpers';

test('QA 3.3 country pill ⇄ Settings; same-name holidays merged; federal note', async ({
  browser,
}) => {
  const page = await newDevice(browser);
  await page.clock.setFixedTime(new Date('2026-12-29T09:00:00+07:00'));
  await page.goto('/#/calendar');
  await expect(page.getByTestId('country-pill')).toHaveText('🇻🇳 VN · 🏮 ▾');
  await page.getByTestId('country-pill').click();
  await page.getByTestId('extra-US').click();
  await page.getByTestId('extra-AU').click();
  await expect(page.getByTestId('federal-note')).toHaveText(
    'Tính theo ngày lễ toàn quốc/liên bang; lịch nghỉ bù theo từng bang có thể khác nhẹ.',
  );
  await page.screenshot({ path: 'test-results/screens/calendar-country-sheet.png' });
  await page.getByTestId('sheet-done').click();
  await expect(page.getByTestId('country-pill')).toHaveText('🇻🇳 VN · +2 · 🏮 ▾');

  // 1/1/2027: one row, three flags
  await page.getByTestId('next-month').click();
  await page.getByTestId('day-1').click();
  const rows = page.getByTestId('day-detail').locator('.hol-row');
  await expect(rows).toHaveCount(1);
  await expect(rows).toHaveText('🇻🇳 🇺🇸 🇦🇺Tết Dương lịch');
  await expect(rows).toHaveAttribute('data-countries', 'VN US AU');

  // the same choice is in Settings, and back
  await page.goto('/#/settings');
  await expect(page.getByTestId('extra-US')).toHaveAttribute('aria-pressed', 'true');
  await page.getByTestId('extra-AU').click();
  await page.getByTestId('no-national').check();
  await page.goto('/#/calendar');
  await expect(page.getByTestId('country-pill')).toHaveText('Chỉ âm lịch · 🏮 ▾');
  expect(pageErrors(page)).toEqual([]);
});

test('QA 3.3 lunar feasts abroad; VN days marked but worked are not painted', async ({
  browser,
}) => {
  const page = await newDevice(browser);
  await page.clock.setFixedTime(new Date('2027-01-20T09:00:00+07:00'));
  await page.goto('/#/settings');
  await page.getByTestId('country-select').selectOption('AU');
  await page.goto('/#/calendar');
  await page.getByTestId('next-month').click();
  for (const d of [6, 7, 8])
    await expect(page.getByTestId(`day-${d}`)).toHaveAttribute('data-holiday', 'tet');
  await page.getByTestId('day-7').click();
  await expect(page.getByTestId('day-detail')).toContainText('🏮Tết Nguyên Đán (mùng 2)');
  await page.getByTestId('day-20').click();
  await expect(page.getByTestId('day-detail')).toContainText('Rằm tháng Giêng');
  await expect(page.getByTestId('day-20')).not.toHaveAttribute('data-holiday', /.*/);
  // the layer can be turned off from the calendar
  await page.getByTestId('country-pill').click();
  await page.getByTestId('trad-holidays').uncheck();
  await page.getByTestId('sheet-done').click();
  await expect(page.getByTestId('day-7')).not.toHaveAttribute('data-holiday', /.*/);

  // Việt Nam: 20/10 is named, not a yellow day off
  await page.getByTestId('country-pill').click();
  await page.getByTestId('country-select').selectOption('VN');
  await page.getByTestId('sheet-done').click();
  await page.getByTestId('month-pick').click();
  await page.getByTestId('pick-m-10').click();
  await page.getByTestId('pick-go').click();
  await expect(page.getByTestId('month-title')).toHaveText('Tháng 10, 2027');
  await expect(page.getByTestId('day-20')).not.toHaveAttribute('data-holiday', /.*/);
  await page.getByTestId('day-20').click();
  await expect(page.getByTestId('day-detail')).toContainText('Ngày Phụ nữ Việt Nam');
});

test('QA 3.3 month/year picker, converter → calendar (leap month), filters, tabs', async ({
  browser,
}) => {
  const page = await newDevice(browser);
  await page.clock.setFixedTime(new Date('2027-01-20T09:00:00+07:00'));
  await page.goto('/#/demo');
  await page.getByTestId('home-calendar').click();

  // legend = 4 filter chips on one line on a 390px phone
  const legend = page.locator('.cal-legend');
  const chip = await page.getByTestId('filter-gio').boundingBox();
  expect((await legend.boundingBox())!.height).toBeLessThan(chip!.height * 1.5);
  // Jan 2027 has a giỗ dot (p02 on 31/1); hide giỗ
  await expect(page.getByTestId('day-31').locator('.dot.gio')).toHaveCount(1);
  await page.getByTestId('filter-gio').click();
  await expect(page.getByTestId('filter-gio')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByTestId('day-31').locator('.dot.gio')).toHaveCount(0);
  await expect(page.getByTestId('upcoming-list')).not.toContainText('Trần Văn Lộc');
  await page.getByTestId('filter-gio').click();

  // tabs: this month
  await page.getByTestId('tab-month').click();
  await expect(page.getByTestId('tab-month')).toHaveText('Trong tháng này');
  await expect(page.getByTestId('month-list')).toBeVisible();
  await expect(page.getByTestId('upcoming-list')).toHaveCount(0);

  // any month 1900–2100
  await page.getByTestId('month-pick').click();
  await page.getByTestId('pick-year').fill('1800');
  await expect(page.getByTestId('pick-go')).toBeDisabled();
  await page.getByTestId('pick-year').fill('1975');
  await page.getByTestId('pick-m-4').click();
  await page.getByTestId('pick-go').click();
  await expect(page.getByTestId('month-title')).toHaveText('Tháng 4, 1975');
  await expect(page.getByTestId('tab-month')).toHaveText('Tháng 4/1975');

  // 1/6 nhuận 2025 âm lịch = 25/7/2025
  await page.getByTestId('convert-d').fill('1');
  await page.getByTestId('convert-m').fill('6');
  await page.getByTestId('convert-y').fill('2025');
  await page.getByRole('checkbox', { name: 'Tháng nhuận' }).check();
  await page.getByTestId('convert-go').click();
  await expect(page.getByTestId('month-title')).toHaveText('Tháng 7, 2025');
  await expect(page.getByTestId('day-25')).toHaveClass(/\bsel\b/);
  await expect(page.getByTestId('day-detail')).toContainText('mùng 1 tháng Sáu nhuận năm Ất Tỵ');
  await page.screenshot({ path: 'test-results/screens/calendar-33.png', fullPage: true });
  expect(pageErrors(page)).toEqual([]);
});

test('QA 3.3 calendar file: giỗ by default, birthdays when ticked', async ({ browser }) => {
  const people = sampleFamily();
  people.p000000001 = {
    ...people.p000000001,
    deceased: false,
    birth: { cal: 's', d: 2, m: 3, y: 1960 },
  };
  const fid = await seedFamily('Họ Nguyễn', people);
  const page = await newDevice(browser);
  await page.clock.setFixedTime(new Date('2027-01-20T09:00:00+07:00'));
  await page.goto(`/#/f/${fid}`);
  await page.getByTestId('home-calendar').click();
  await expect(page.getByTestId('ics-gio')).toBeChecked();
  await expect(page.getByTestId('ics-birthdays')).not.toBeChecked();
  await page.getByTestId('ics-birthdays').check();
  await expect(page.getByTestId('add-to-calendar')).toHaveText('📅 Thêm vào lịch điện thoại');
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByTestId('add-to-calendar').click(),
  ]);
  const ics = readFileSync(await download.path(), 'utf8').replace(/\r\n /g, '');
  expect(ics).toContain('SUMMARY:Giỗ ông Nguyễn Văn Tổ (10/3 ÂL)');
  expect(ics).toContain(`SUMMARY:🎂 Sinh nhật ${people.p000000001.name} (67 tuổi)`);
  expect(ics).toContain('DTSTART;VALUE=DATE:20270302');
  await page.getByTestId('ics-gio').uncheck();
  await page.getByTestId('ics-birthdays').uncheck();
  await expect(page.getByTestId('add-to-calendar')).toBeDisabled();
});
