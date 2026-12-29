import { expect, test } from '@playwright/test';
import { DEMO_PEOPLE } from '../src/demo/sample';
import { newDevice, seedFamily, type SeedPerson } from './helpers';

const PEOPLE = DEMO_PEOPLE as Record<string, SeedPerson>;

test('QA 2.2 a wife from another clan: beside her husband, opens her clan and comes back', async ({
  browser,
}) => {
  const fid = await seedFamily('Họ Trần', PEOPLE);
  for (const device of ['iPhone 14', 'Desktop Chrome']) {
    const page = await newDevice(browser, { device });
    await page.goto(`/#/f/${fid}`);
    await expect(page.getByTestId('home-people')).toBeVisible();
    // Trần Gia Huy says "đây là tôi"
    await page.goto('/#/p/p15');
    await page.getByTestId('set-me').click();
    await page.goto('/#/tree');

    // main tree: họ Trần (19) + Thu beside her husband, with a link to her clan
    await expect(page.locator('[data-testid^="card-"]')).toHaveCount(20);
    const bao = (await page.getByTestId('card-p09').boundingBox())!;
    const thu = (await page.getByTestId('card-p19').boundingBox())!;
    expect(Math.abs(thu.y - bao.y)).toBeLessThan(1);
    expect(thu.x).toBeGreaterThan(bao.x);
    await expect(page.getByTestId('toggle-p19')).toHaveCount(0);
    await expect(page.getByTestId('portal-p19')).toContainText('Họ nhà ngoại (7)');
    await expect(page.getByTestId('card-p20')).toHaveCount(0);
    await page.screenshot({ path: `test-results/screens/inlaws-main-${device}.png` });

    // her clan: centred on her, banner back, danh xưng from Gia Huy
    await page.getByTestId('portal-p19').click();
    await expect(page).toHaveURL(/root=p20.*focus=p19/);
    await expect(page.getByTestId('clan-viewing')).toHaveText(
      'Đang xem: Họ Hoàng (gia đình của Hoàng Thị Thu)',
    );
    await expect(page.getByTestId('clan-back')).toHaveText('← Về Họ Trần');
    await expect(page.getByTestId('card-p19')).toHaveClass(/focus/);
    const want: Record<string, string> = {
      p20: 'Ông ngoại',
      p21: 'Bà ngoại',
      p22: 'Cậu',
      p23: 'Mợ',
      p24: 'Dì',
      p25: 'Dượng',
      p19: 'Má',
    };
    for (const [id, badge] of Object.entries(want))
      await expect(page.getByTestId(`badge-${id}`), id).toHaveText(badge);
    await expect(page.getByTestId('portal-p09')).toHaveText('↗ Về họ chồng');
    await page.screenshot({ path: `test-results/screens/inlaws-hoang-${device}.png` });

    // printing says which tree is on screen
    await page.getByTestId('print').click();
    await expect(page.getByTestId('pdf-viewing')).toHaveText(
      'In cây đang xem: Họ Hoàng (gia đình của Hoàng Thị Thu)',
    );
    await page.keyboard.press('Escape');

    // the browser's Back returns to the main tree; so does the banner
    await page.goBack();
    await expect(page.getByTestId('card-p20')).toHaveCount(0);
    await expect(page.getByTestId('portal-p19')).toBeVisible();
    await page.goForward();
    await expect(page.getByTestId('clan-banner')).toBeVisible();
    await page.getByTestId('clan-back').click();
    await expect(page).toHaveURL(/#\/tree\?focus=p09$/);
    await expect(page.getByTestId('card-p09')).toHaveClass(/focus/);
    await page.context().close();
  }
});

test('QA 2.2 Đức Anh calls Quốc Bảo "anh họ" (the senior branch)', async ({ browser }) => {
  const fid = await seedFamily('Họ Trần', PEOPLE);
  const page = await newDevice(browser);
  await page.goto(`/#/f/${fid}`);
  await expect(page.getByTestId('home-people')).toBeVisible();
  await page.goto('/#/kinship?a=p12&b=p09');
  await expect(page.getByTestId('kin-result')).toContainText('anh họ');
});

test('QA 2.2 three clans: the quick switch opens any of them', async ({ browser }) => {
  const people: Record<string, SeedPerson> = {
    ...PEOPLE,
    // Đặng Thị Yến's father: a third clan, married into họ Hoàng
    p26: { name: 'Đặng Văn Lộc', gender: 'm' },
    p23: { ...PEOPLE.p23, fatherId: 'p26' },
  };
  const fid = await seedFamily('Họ Trần', people);
  const page = await newDevice(browser);
  await page.goto(`/#/f/${fid}`);
  await expect(page.getByTestId('home-people')).toBeVisible();
  await page.goto('/#/tree');
  await page.getByTestId('portal-p19').click();
  // Yến stands beside her husband Nam in họ Hoàng, with a link to her own clan
  await expect(page.getByTestId('portal-p23')).toContainText('Họ nhà ngoại (2)');
  await page.getByTestId('clan-switch').selectOption({ label: 'Họ Đặng (2 người)' });
  await expect(page).toHaveURL(/root=p26/);
  await expect(page.getByTestId('clan-viewing')).toHaveText('Đang xem: Họ Đặng');
  await expect(page.getByTestId('card-p23')).toBeVisible();
  // Back goes to họ Hoàng, where she came from
  await expect(page.getByTestId('clan-back')).toHaveText('← Về Họ Hoàng');
});

test('QA 2.2 a person page opens the right tree: the main one, or the clan of a wife', async ({
  browser,
}) => {
  const fid = await seedFamily('Họ Trần', PEOPLE);
  const page = await newDevice(browser);
  await page.goto(`/#/f/${fid}`);
  await expect(page.getByTestId('home-people')).toBeVisible();

  // Quốc Bảo: on the main tree, and his wife's clan one tap away
  await page.goto('/#/p/p09');
  await expect(page.getByTestId('show-on-tree')).toContainText('Xem trên cây chính');
  await page.getByTestId('spouse-clan-p19').click();
  await expect(page).toHaveURL(/root=p20&from=p01&focus=p19/);
  await expect(page.getByTestId('card-p19')).toHaveClass(/focus/);

  // ông Sơn (họ Hoàng) is not on the main tree: "Xem trên cây" opens his clan's tree
  await page.goto('/#/p/p20');
  await page.getByTestId('show-on-tree').click();
  await expect(page).toHaveURL(/root=p20.*focus=p20/);
  await expect(page.getByTestId('card-p20')).toHaveClass(/focus/);

  // search on the main tree finds ông Sơn and opens his clan
  await page.goto('/#/tree');
  await page.getByTestId('tree-search-toggle').click();
  await page.getByTestId('tree-search').fill('Hoàng Văn Sơn');
  await page.getByTestId('result-p20').click();
  await expect(page).toHaveURL(/root=p20&from=p01&focus=p20/);
  await expect(page.getByTestId('card-p20')).toHaveClass(/focus/);

  // Thu: on the main tree beside her husband
  await page.goto('/#/p/p19');
  await page.getByTestId('show-on-tree').click();
  await expect(page).toHaveURL(/#\/tree\?focus=p19$/);
  await expect(page.getByTestId('portal-p19')).toBeVisible();
});
