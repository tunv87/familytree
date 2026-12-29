import { expect, test } from '@playwright/test';
import { newDevice } from './helpers';

test('QA 3.1 the sample family: open to all, read-only, with its own banner', async ({
  browser,
}) => {
  const page = await newDevice(browser);
  await page.goto('/');
  // a first visit: no "Gia phả" button at the top left, the guides at the bottom
  await expect(page.getByRole('button', { name: 'Đổi gia phả' })).toHaveCount(0);
  await expect(page.getByTestId('home-families')).toContainText('Mở lại các gia phả');
  await expect(page.getByTestId('home-footer').getByRole('link')).toHaveCount(3);
  await page.screenshot({ path: 'test-results/screens/home-first.png', fullPage: true });

  await page.getByTestId('home-demo').click();
  await expect(page.getByTestId('demo-banner')).toContainText(
    'Gia phả mẫu minh họa (không có thật)',
  );
  await expect(page.locator('.topbar h1')).toHaveText('Gia phả mẫu · Họ Trần');
  await expect(page.getByTestId('home-people')).toContainText('26');
  await page.screenshot({ path: 'test-results/screens/demo-home.png', fullPage: true });

  // read-only: no add / edit for anyone
  await page.getByTestId('home-people').click();
  await expect(page.getByTestId('add-person')).toHaveCount(0);
  await page.goto('/#/p/p09');
  await expect(page.getByTestId('person-name')).toHaveText('Trần Quốc Bảo');
  await expect(page.getByTestId('edit-person')).toHaveCount(0);

  // seen as Trần Gia Huy: Thu is "Má", and her clan one tap away
  await page.goto('/#/tree');
  await expect(page.getByTestId('badge-p19')).toHaveText('Má');
  await expect(page.getByTestId('portal-p19')).toContainText('Họ nhà ngoại (7)');
  await expect(page.getByTestId('demo-banner')).toBeVisible();

  await page.goto('/');
  await expect(page.getByTestId('home-invite')).toHaveCount(0);
  // leaving the sample goes back to the first screen
  await page.getByTestId('demo-exit').click();
  await expect(page.getByTestId('home-demo')).toBeVisible();
  await expect(page.getByTestId('demo-banner')).toHaveCount(0);
});

test('QA 3.1b sample calendar: giỗ of bà An (24/12 ÂL) and cụ Phúc (15/1 ÂL), with the message', async ({
  browser,
}) => {
  const page = await newDevice(browser);
  await page.clock.setFixedTime(new Date('2027-01-20T09:00:00+07:00'));
  await page.goto('/#/demo');
  await page.getByTestId('home-calendar').click();
  await expect(page.getByTestId('month-title')).toHaveText('Tháng 1, 2027');
  // 24 tháng Chạp Bính Ngọ = 31/1/2027, in 11 days: the 25th giỗ
  const an = page.getByTestId('event-gio-p02').first();
  await expect(an).toContainText('Lê Thị An');
  await expect(an).toContainText('31/1');
  await expect(page.getByTestId('message-p02').first()).toBeVisible();
  // rằm tháng Giêng Đinh Mùi = 20/2/2027
  await page.getByTestId('next-month').click();
  await expect(page.getByTestId('month-list')).toContainText('Trần Văn Phúc');
  await expect(page.getByTestId('month-list').getByTestId('message-p01')).toBeVisible();
  await page.getByTestId('day-20').click();
  await expect(page.getByTestId('day-detail')).toContainText('Trần Văn Phúc');
});

test('QA 3.1b sample kinship: Đức Anh calls Quốc Bảo "anh họ"', async ({ browser }) => {
  const page = await newDevice(browser);
  await page.goto('/#/demo');
  await expect(page.getByTestId('home-people')).toBeVisible();
  await page.goto('/#/kinship?a=p12&b=p09');
  await expect(page.getByTestId('kin-result')).toContainText('anh họ');
});
