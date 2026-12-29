import { expect, test } from '@playwright/test';
import { newDevice } from './helpers';

test('LG-21 VN | EN switch in the top bar changes the whole app', async ({ browser }) => {
  const page = await newDevice(browser);
  await page.goto('/#/settings');
  await expect(page.getByTestId('lang-switch')).toHaveAttribute('data-lang', 'vi');
  await page.getByTestId('lang-switch').click();
  await expect(page.getByTestId('lang-switch')).toHaveAttribute('data-lang', 'en');
  await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await page.goto('/#/calendar');
  await expect(page.getByRole('heading', { name: 'Lunar calendar' })).toBeVisible();
  await expect(page.getByTestId('cal-grid')).toContainText('Mo');
  await page.screenshot({ path: 'test-results/screens/lang-en-calendar.png', fullPage: true });
  await page.getByTestId('lang-switch').click();
  await expect(page.getByRole('heading', { name: 'Lịch âm dương' })).toBeVisible();
  await expect(page.getByTestId('cal-grid')).toContainText('T2');
  // the choice is kept
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Lịch âm dương' })).toBeVisible();
});

test('LG-22 an English phone starts in English with US holidays', async ({ browser }) => {
  const ctx = await browser.newContext({ locale: 'en-US' });
  await ctx.addInitScript(() => localStorage.setItem('ft:onboarded', '{"all":true}'));
  const page = await ctx.newPage();
  await page.goto('/#/settings');
  await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
  await expect(page.getByTestId('country-select')).toHaveValue('US');
  await ctx.close();
});

test('LG-23 public holidays follow the country; Tết red, others yellow; extra and own holidays', async ({
  browser,
}) => {
  const page = await newDevice(browser);
  await page.clock.setFixedTime(new Date('2027-01-20T09:00:00+07:00'));
  await page.goto('/#/calendar');
  await page.getByTestId('next-month').click();
  await expect(page.getByTestId('month-title')).toHaveText('Tháng 2, 2027');

  // Việt Nam (default on a Vietnamese phone): Tết break 4/2 – 10/2/2027 in red
  for (const d of [4, 6, 10])
    await expect(page.getByTestId(`day-${d}`)).toHaveAttribute('data-holiday', 'tet');
  await expect(page.getByTestId('day-11')).not.toHaveAttribute('data-holiday', /.*/);
  await expect(page.getByTestId('day-15')).not.toHaveAttribute('data-holiday', /.*/);
  // the next 30 days show the whole break as one row
  await page.getByTestId('tab-upcoming').click();
  await expect(page.getByTestId('upcoming-list')).toContainText('Nghỉ Tết Nguyên Đán');
  await expect(page.getByTestId('upcoming-list')).toContainText('4/2 – 10/2');

  // turn on US holidays as well: Presidents' Day 15/2 in yellow
  await page.goto('/#/settings');
  await page.getByTestId('extra-US').click();
  await expect(page.getByTestId('extra-US')).toHaveAttribute('aria-pressed', 'true');
  await page.screenshot({ path: 'test-results/screens/settings-holidays.png', fullPage: true });
  await page.goto('/#/calendar');
  await page.getByTestId('next-month').click();
  await expect(page.getByTestId('day-15')).toHaveAttribute('data-holiday', 'pub');
  await page.getByTestId('day-6').click();
  await expect(page.getByTestId('day-detail')).toContainText('Tết Nguyên Đán (mùng 1)');
  await page.screenshot({ path: 'test-results/screens/calendar-holidays.png', fullPage: true });
  await page.getByTestId('day-15').click();
  await expect(page.getByTestId('day-detail')).toContainText('Ngày Tổng thống');

  // main country US: no more Tết break, Presidents' Day stays
  await page.goto('/#/settings');
  await page.getByTestId('country-select').selectOption('US');
  await expect(page.getByTestId('extra-US')).toHaveCount(0);
  await page.goto('/#/calendar');
  await page.getByTestId('next-month').click();
  await expect(page.getByTestId('day-4')).not.toHaveAttribute('data-holiday', /.*/);
  await expect(page.getByTestId('day-15')).toHaveAttribute('data-holiday', 'pub');
  // …but mùng 1–3 stay red and named: "Ngày lễ cổ truyền Việt Nam" (QA 3.3)
  await expect(page.getByTestId('day-6')).toHaveAttribute('data-holiday', 'tet');
  await page.getByTestId('day-6').click();
  await expect(page.getByTestId('day-detail')).toContainText('Tết Nguyên Đán (mùng 1)');

  // own holiday: 15/7 lunar every year → 16/8/2027
  await page.goto('/#/settings');
  await page.getByTestId('add-holiday').click();
  await page.getByTestId('holiday-save').click();
  await expect(page.getByTestId('holiday-error')).toBeVisible();
  await page.getByTestId('holiday-name').fill('Họp họ');
  await page.getByTestId('holiday-date-l').click();
  await page.getByTestId('holiday-date-d').fill('15');
  await page.getByTestId('holiday-date-m').fill('7');
  await page.getByTestId('holiday-save').click();
  await expect(page.getByTestId('custom-holidays')).toContainText('Họp họ');
  await expect(page.getByTestId('custom-holidays')).toContainText('âm lịch · hằng năm');
  await page.reload();
  await expect(page.getByTestId('custom-holidays')).toContainText('Họp họ');
  await page.goto('/#/calendar');
  for (let i = 0; i < 7; i++) await page.getByTestId('next-month').click();
  await expect(page.getByTestId('month-title')).toHaveText('Tháng 8, 2027');
  await expect(page.getByTestId('day-16')).toHaveAttribute('data-holiday', 'pub');
  await page.getByTestId('day-16').click();
  await expect(page.getByTestId('day-detail')).toContainText('Họp họ');

  // and it can be deleted
  await page.goto('/#/settings');
  await page.getByTestId('custom-holidays').getByRole('button', { name: 'Sửa' }).click();
  await page.getByTestId('holiday-delete').click();
  await expect(page.getByTestId('custom-holidays')).not.toContainText('Họp họ');
});
