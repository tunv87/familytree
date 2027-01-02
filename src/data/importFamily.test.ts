import { describe, expect, it } from 'vitest';
import { parseBackup, planImport, suggestMatches } from './importFamily';
import { applyUpdates, type People } from './people';
import { sanitizeFamily } from './sanitize';

// In the family: ông Thành with his parents Thận + Thanh
const family: People = {
  thanAAAAAAAA: { name: 'Nguyễn Thận', gender: 'm', spouses: { thanhAAAAAAA: true } },
  thanhAAAAAAA: {
    name: 'Nguyễn Thị Thanh',
    gender: 'f',
    spouses: { thanAAAAAAAA: true },
    death: { cal: 'l', d: 21, m: 9, y: 2007 },
  },
  thanh2AAAAAA: {
    name: 'Nguyễn Văn Thành',
    gender: 'm',
    fatherId: 'thanAAAAAAAA',
    motherId: 'thanhAAAAAAA',
  },
};

// In the file: Chiển → Thận (+ Thanh) → Thành; Thanh remarried Khư → Đông
const file: People = {
  p010: { name: 'Nguyễn Chiển', gender: 'm', birth: { cal: 's', y: 1889 } },
  p107: {
    name: 'Nguyễn Thận',
    gender: 'm',
    fatherId: 'p010',
    spouses: { p109: true },
    death: { cal: 'l', d: 29, m: 7, y: 1965 },
    note: 'Ba ruột của người viết sổ.',
  },
  p109: {
    name: 'Nguyễn Thị Thanh',
    gender: 'f',
    spouses: { p107: true, p110: true },
    death: { cal: 'l', d: 24, m: 9, y: 2007 },
  },
  p110: { name: 'Nguyễn Bá Khư', gender: 'm', spouses: { p109: true } },
  p200: { name: 'Nguyễn Bá Đông', gender: 'm', fatherId: 'p110', motherId: 'p109' },
  p220: { name: 'Nguyễn Văn Thành', gender: 'm', fatherId: 'p107', motherId: 'p109', order: 1 },
  p300: { name: 'Không tên', gender: 'u' },
};

const links = { p107: 'thanAAAAAAAA', p109: 'thanhAAAAAAA', p220: 'thanh2AAAAAA' };

let n = 0;
const newId = () => `new${String(++n).padStart(9, 'x')}`;

describe('parseBackup', () => {
  it('takes only the app’s own backup files', () => {
    expect(parseBackup('{')).toBe('not-json');
    expect(parseBackup('{"people":{}}')).toBe('not-backup');
    expect(parseBackup(JSON.stringify({ app: 'giaphagiadinh.com', format: 1, people: {} }))).toBe(
      'empty',
    );
    const ok = parseBackup(
      JSON.stringify({ app: 'giaphagiadinh.com', format: 1, meta: { name: 'Sổ' }, people: file }),
    );
    expect(ok).toMatchObject({ name: 'Sổ' });
    expect(Object.keys((ok as { people: People }).people)).toHaveLength(7);
  });
});

describe('suggestMatches', () => {
  it('pairs names that are unique on both sides and skips "Không tên"', () => {
    const extra = { ...family, khong: { name: 'Không tên', gender: 'u' as const } };
    expect(suggestMatches(extra, file)).toEqual(links);
  });
  it('does not guess when a name appears twice in the family', () => {
    const twice = { ...family, other: { name: 'Nguyễn Thận', gender: 'm' as const } };
    expect(suggestMatches(twice, file).p107).toBeUndefined();
  });
});

describe('planImport', () => {
  const plan = planImport(family, file, links, newId, 1000);
  const after = applyUpdates(family, plan.updates);

  it('adds the others with new valid ids and keeps the linked ones', () => {
    expect(plan.added).toHaveLength(4);
    expect(plan.merged.sort()).toEqual(Object.values(links).sort());
    expect(Object.keys(after)).toHaveLength(7);
    for (const id of plan.added) expect(id).toMatch(/^[A-Za-z0-9]{8,24}$/);
  });

  it('fills only empty fields of a linked person', () => {
    expect(after.thanAAAAAAAA.death).toEqual({ cal: 'l', d: 29, m: 7, y: 1965 });
    expect(after.thanAAAAAAAA.note).toBe('Ba ruột của người viết sổ.');
    expect(after.thanh2AAAAAA.order).toBe(1);
    // the family's date of death stays; the difference is listed
    expect(after.thanhAAAAAAA.death).toEqual({ cal: 'l', d: 21, m: 9, y: 2007 });
    expect(plan.conflicts).toEqual([
      {
        id: 'thanhAAAAAAA',
        field: 'death',
        ours: { cal: 'l', d: 21, m: 9, y: 2007 },
        theirs: { cal: 'l', d: 24, m: 9, y: 2007 },
      },
    ]);
  });

  it('links new and existing people both ways', () => {
    const chien = plan.added.find((id) => after[id].name === 'Nguyễn Chiển')!;
    const khu = plan.added.find((id) => after[id].name === 'Nguyễn Bá Khư')!;
    const dong = plan.added.find((id) => after[id].name === 'Nguyễn Bá Đông')!;
    expect(after.thanAAAAAAAA.fatherId).toBe(chien);
    expect(after.thanhAAAAAAA.spouses).toEqual({ thanAAAAAAAA: true, [khu]: true });
    expect(after[khu].spouses).toEqual({ thanhAAAAAAA: true });
    expect(after[dong]).toMatchObject({ fatherId: khu, motherId: 'thanhAAAAAAA' });
  });

  it('writes nothing the app would refuse and never an id and its child path together', () => {
    const paths = Object.keys(plan.updates);
    for (const a of paths)
      for (const b of paths) if (a !== b) expect(b.startsWith(`${a}/`)).toBe(false);
    const clean = sanitizeFamily({ meta: { name: 'x' }, admins: {}, people: after });
    expect(clean?.people).toEqual(after);
  });

  it('with no links, everyone comes in as new and nothing existing changes', () => {
    const p = planImport(family, file, {}, newId, 1000);
    expect(p.added).toHaveLength(7);
    expect(Object.keys(p.updates).every((k) => !k.includes('AAAA'))).toBe(true);
  });
});
