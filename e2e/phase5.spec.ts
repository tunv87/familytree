import { expect, test } from '@playwright/test';
import { newDevice, pageErrors, seedFamily, type SeedPerson } from './helpers';

/** Made-up "Họ Nguyễn" with a Nguyễn wife from another Nguyễn family (Lucas's stress test). */
function nguyen(): Record<string, SeedPerson> {
  const y = (year: number) => ({ birth: { cal: 's' as const, y: year } });
  return {
    nv00000001: {
      name: 'Nguyễn Văn Thành',
      gender: 'm',
      ...y(1940),
      spouses: { nv00000002: true },
    },
    nv00000002: {
      name: 'Nguyễn Thị Thanh Thuần',
      gender: 'f',
      ...y(1943),
      spouses: { nv00000001: true },
    },
    nv00000003: {
      name: 'Nguyễn Văn Tự',
      gender: 'm',
      ...y(1965),
      fatherId: 'nv00000001',
      motherId: 'nv00000002',
      spouses: { nq00000003: true },
    },
    nv00000004: {
      name: 'Nguyễn Văn Hùng',
      gender: 'm',
      ...y(1967),
      fatherId: 'nv00000001',
      motherId: 'nv00000002',
    },
    nv00000005: {
      name: 'Nguyễn Thị Hồng',
      gender: 'f',
      ...y(1970),
      fatherId: 'nv00000001',
      motherId: 'nv00000002',
    },
    nq00000001: {
      name: 'Nguyễn Quang Liệu',
      gender: 'm',
      ...y(1942),
      spouses: { nq00000002: true },
    },
    nq00000002: { name: 'Lê Thị Mai', gender: 'f', ...y(1945), spouses: { nq00000001: true } },
    nq00000003: {
      name: 'Nguyễn Thị Hải Trà',
      gender: 'f',
      ...y(1968),
      place: 'Đà Nẵng',
      fatherId: 'nq00000001',
      motherId: 'nq00000002',
      spouses: { nv00000003: true },
    },
    nq00000004: {
      name: 'Nguyễn Quang Minh',
      gender: 'm',
      ...y(1972),
      fatherId: 'nq00000001',
      motherId: 'nq00000002',
    },
    // added, linked to nobody yet
    nx00000001: { name: 'Nguyễn Văn Mới', gender: 'm', ...y(2001) },
  } as Record<string, SeedPerson>;
}

test('Phase 5 same-surname clans, ✕ / Escape on dialogs, thông gia, the loose-member note', async ({
  browser,
}) => {
  const fid = await seedFamily('Họ Nguyễn', nguyen());
  const page = await newDevice(browser);
  await page.goto(`/#/f/${fid}`);
  await expect(page.getByTestId('home-people')).toBeVisible();
  await page.goto('/#/tree');

  // 7a: someone added and linked to nobody
  await expect(page.getByTestId('unattached')).toContainText(
    'Có 1 thành viên chưa gắn vào cây chính',
  );
  await page.getByTestId('unattached').locator('summary').click();
  await expect(page.getByTestId('unattached-nx00000001')).toHaveText('Nguyễn Văn Mới');

  // 4: the pill does not touch "1968 · Đà Nẵng"
  const card = (await page.getByTestId('card-nq00000003').boundingBox())!;
  const pill = (await page.getByTestId('portal-nq00000003').boundingBox())!;
  expect(pill.y).toBeGreaterThanOrEqual(card.y + card.height - 12);

  // 1: two Nguyễn clans — the banner names the branch by its eldest
  await page.getByTestId('portal-nq00000003').click();
  await expect(page.getByTestId('clan-viewing')).toHaveText(
    'Đang xem: Nhánh ông Nguyễn Quang Liệu (gia đình của Nguyễn Thị Hải Trà)',
  );
  await expect(page.getByTestId('clan-back')).toHaveText('← Về cây chính');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Nhánh ông Liệu');
  await page.screenshot({ path: 'test-results/screens/phase5-same-surname.png' });

  // 2: the PDF dialog closes with ✕, Huỷ and Escape
  for (const how of ['x', 'cancel', 'escape']) {
    await page.getByTestId('print').click();
    await expect(page.getByTestId('make-pdf')).toBeVisible();
    if (how === 'x') await page.getByTestId('modal-close').click();
    else if (how === 'cancel') await page.getByTestId('pdf-cancel').click();
    else await page.keyboard.press('Escape');
    await expect(page.getByTestId('make-pdf'), how).toHaveCount(0);
  }
  await page.getByTestId('clan-back').click();
  await expect(page.getByTestId('clan-banner')).toHaveCount(0);

  // 3: thông gia, in Vietnamese and English (and 5: "(gen 1)" in the English list)
  await page.goto('/#/kinship');
  await page.getByTestId('kin-a').selectOption('nv00000001');
  await page.getByTestId('kin-b').selectOption('nq00000001');
  await expect(page.getByTestId('kin-result')).toContainText('thông gia (ba của con dâu)');
  await expect(page.getByTestId('kin-a-calls-b')).toContainText('ông');
  await page.getByTestId('lang-switch').click();
  await expect(page.getByTestId('kin-result')).toContainText(
    "co-parent-in-law (daughter-in-law's father)",
  );
  await expect(page.getByTestId('kin-a').locator('option', { hasText: '(gen 1)' })).not.toHaveCount(
    0,
  );
  await expect(page.getByTestId('kin-a')).not.toContainText('đời');
  await page.getByTestId('lang-switch').click();
  expect(pageErrors(page)).toEqual([]);
});
