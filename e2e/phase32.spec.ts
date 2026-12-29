import { devices, expect, test } from '@playwright/test';
import { newDevice, sampleFamily, seedFamily, skipOnboarding } from './helpers';

test('QA 3.2 "Gọi nhau thế nào" from home, tree and list; "Đặt làm Tôi" on every profile', async ({
  browser,
}) => {
  const page = await newDevice(browser);
  await page.goto('/#/demo');
  await page.getByTestId('home-kinship').click();
  await expect(page).toHaveURL(/#\/kinship/);
  await page.goto('/#/people');
  await page.getByTestId('people-how-to-call').click();
  await expect(page).toHaveURL(/#\/kinship/);
  await page.goto('/#/tree');
  await page.getByTestId('tree-how-to-call').click();
  await expect(page).toHaveURL(/#\/kinship\?a=p15/);

  // Gia Huy is "Tôi"; on bố Quốc Bảo's page the phone can be handed over
  await page.goto('/#/p/p09');
  await expect(page.getByTestId('kinship-call')).toContainText('ba');
  await page.getByTestId('set-me').click();
  await expect(page.getByTestId('kinship')).toContainText('Đây là bạn');
});

test('QA 3.2 phone tree opens on "Bạn", readable; "Toàn cây" still shows all', async ({
  browser,
}) => {
  const page = await newDevice(browser);
  await page.goto('/#/demo');
  await page.getByTestId('home-tree').click();
  const scale = () => page.getByTestId('panzoom').getAttribute('data-scale').then(Number);
  await expect.poll(scale).toBeCloseTo(0.9, 2);
  const area = (await page.getByTestId('panzoom').boundingBox())!;
  const me = (await page.getByTestId('card-p15').locator('rect').first().boundingBox())!;
  expect(Math.abs(me.x + me.width / 2 - (area.x + area.width / 2))).toBeLessThan(4);
  await page.screenshot({ path: 'test-results/screens/tree-me-phone.png' });
  await page.getByTestId('fit').click();
  await expect.poll(scale).toBeLessThan(0.5);
});

test('QA 3.2 first open on a computer: step 3 suggests a bookmark or goes to the tree', async ({
  browser,
}) => {
  const fid = await seedFamily('Họ Nguyễn', sampleFamily());
  const page = await newDevice(browser, { device: 'Desktop Chrome', onboarded: false });
  await page.goto(`/#/f/${fid}`);
  await page.getByTestId('onb-next').click();
  await page.getByTestId('onb-not-in-tree').click();
  await expect(page.getByTestId('onb-bookmark')).toContainText('Ctrl + D');
  await expect(page.getByTestId('onb-install-steps')).toHaveCount(0);
  await page.getByTestId('onb-to-tree').click();
  await expect(page).toHaveURL(/#\/tree/);
  await expect(page.getByTestId('tree-svg')).toBeVisible();
});

test('QA 3.2 inside Zalo: Google sign-in explains how to open the browser', async ({ browser }) => {
  const ctx = await browser.newContext({
    ...devices['iPhone 14'],
    locale: 'vi-VN',
    userAgent: `${devices['iPhone 14'].userAgent} Zalo iOS/565`,
  });
  await skipOnboarding(ctx);
  const page = await ctx.newPage();
  await page.goto('/#/settings');
  await page.getByTestId('sign-in-google').click();
  await expect(page.getByTestId('webview-help')).toHaveText(
    'Zalo/Messenger không hỗ trợ đăng nhập Google trực tiếp. Bấm dấu ⋯ ở góc phải → Mở bằng Safari / Chrome để tiếp tục.',
  );
  await expect(page.getByTestId('webview-copy')).toBeVisible();
  await ctx.close();
});
