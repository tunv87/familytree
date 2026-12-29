import { expect, test } from '@playwright/test';
import { newDevice } from './helpers';

for (const device of ['iPhone 14', 'Desktop Chrome']) {
  test(`QA 2.1 "Đời N" beside each row, never over a card (${device})`, async ({ browser }) => {
    const page = await newDevice(browser, { device });
    await page.goto('/#/demo');
    await expect(page.getByTestId('home-tree')).toBeVisible();
    await page.getByTestId('home-tree').click();
    const phone = device.startsWith('iPhone');
    for (const n of [1, 2, 3, 4])
      await expect(page.getByTestId(`gen-${n}`).locator('span:visible')).toHaveText(
        phone ? `Đ${n}` : `Đời ${n}`,
      );

    // the label sits level with its row
    const label = (await page.getByTestId('gen-1').boundingBox())!;
    const card = (await page.getByTestId('card-p01').locator('rect').first().boundingBox())!;
    expect(Math.abs(label.y + label.height / 2 - (card.y + card.height / 2))).toBeLessThan(3);
    // the labels have a column of their own: no card is ever under them
    const rail = (await page.getByTestId('gen-rail').boundingBox())!;
    const area = (await page.getByTestId('panzoom').boundingBox())!;
    expect(area.x).toBeGreaterThanOrEqual(rail.x + rail.width - 1);
    if (phone) expect(rail.width).toBeLessThanOrEqual(36);
    await page.screenshot({ path: `test-results/screens/gen-rail-${device}.png` });

    // they follow the tree when it is dragged
    const before = label.y;
    await page.mouse.move(area.x + area.width / 2, area.y + area.height / 2);
    await page.mouse.down();
    await page.mouse.move(area.x + area.width / 2, area.y + area.height / 2 + 80, { steps: 5 });
    await page.mouse.up();
    await expect
      .poll(async () => (await page.getByTestId('gen-1').boundingBox())!.y)
      .toBeGreaterThan(before + 40);

    // họ Hoàng counts from its own root
    await page.getByTestId('portal-p19').click();
    await expect(page.getByTestId('gen-1')).toBeVisible();
    await expect(page.getByTestId('gen-4')).toHaveCount(0);
    await page.context().close();
  });
}
