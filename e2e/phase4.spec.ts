import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { newDevice, pageErrors, sampleFamily, seedFamily, signInAdmin } from './helpers';

const pngSize = (buf: Buffer) => [buf.readUInt32BE(16), buf.readUInt32BE(20)];

test('Phase 4 summary picture with QR (portrait, square); backup for admins only', async ({
  browser,
}) => {
  const people = sampleFamily();
  people.to00000001 = { ...people.to00000001, place: 'Hoài Nhơn, Bình Định' };
  const page = await newDevice(browser);
  const uid = await signInAdmin(page, 'phase4');
  const fid = await seedFamily('Họ Nguyễn', people, { admins: [uid] });
  await page.goto(`/#/f/${fid}`);
  await page.getByTestId('home-invite').click();
  await expect(page.getByTestId('summary-facts')).toHaveText(
    `Quê: Hoài Nhơn, Bình Định · 4 đời · ${Object.keys(people).length} người`,
  );
  for (const [shape, h] of [
    ['portrait', 1350],
    ['square', 1080],
  ] as const) {
    const [dl] = await Promise.all([
      page.waitForEvent('download'),
      page.getByTestId(`summary-${shape}`).click(),
    ]);
    expect(dl.suggestedFilename()).toBe(
      `tom-tat-ho-nguyen-${shape === 'square' ? 'vuong' : 'doc'}.png`,
    );
    const buf = readFileSync(await dl.path());
    expect(pngSize(buf)).toEqual([1080, h]);
    await dl.saveAs(`test-results/screens/summary-${shape}.png`);
  }

  const [backup] = await Promise.all([
    page.waitForEvent('download'),
    page.getByTestId('backup-json').click(),
  ]);
  expect(backup.suggestedFilename()).toMatch(/^gia-pha-ho-nguyen-\d{4}-\d\d-\d\d\.json$/);
  const data = JSON.parse(readFileSync(await backup.path(), 'utf8'));
  expect(data.familyId).toBe(fid);
  expect(data.meta.name).toBe('Họ Nguyễn');
  expect(Object.keys(data.people)).toHaveLength(Object.keys(people).length);
  expect(JSON.stringify(data)).not.toContain(uid);
  expect(pageErrors(page)).toEqual([]);

  // a relative who only views: the picture yes, the backup no
  const viewer = await newDevice(browser);
  await viewer.goto(`/#/f/${fid}`);
  await viewer.getByTestId('home-invite').click();
  await expect(viewer.getByTestId('summary-portrait')).toBeVisible();
  await expect(viewer.getByTestId('backup-json')).toHaveCount(0);
});
