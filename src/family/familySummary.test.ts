import { describe, expect, it } from 'vitest';
import { DEMO_FAMILY } from '../demo/sample';
import { backupFileName, familyBackup, familySummary, slug } from './familySummary';
import type { Family } from '../data/types';

describe('Phase 4 family summary and backup', () => {
  it('sums up the sample family', () => {
    const s = familySummary(DEMO_FAMILY);
    expect(s.name).toBe('Gia phả mẫu · Họ Trần');
    expect(s.members).toBe(Object.keys(DEMO_FAMILY.people!).length);
    expect(s.generations).toBeGreaterThanOrEqual(4);
  });

  it('hometown: the founder’s place, else the most common one', () => {
    const fam = (people: Family['people']): Family => ({
      meta: { name: 'Họ Lê', owner: 'u', createdAt: 0 },
      admins: {},
      people,
    });
    const a = { name: 'A', gender: 'm' as const };
    expect(familySummary(fam({ a: { ...a, place: 'Huế' } })).place).toBe('Huế');
    expect(
      familySummary(
        fam({
          a,
          b: { ...a, fatherId: 'a', place: 'Đà Nẵng' },
          c: { ...a, fatherId: 'a', place: 'Huế' },
          d: { ...a, fatherId: 'a', place: 'Huế' },
        }),
      ).place,
    ).toBe('Huế');
    expect(familySummary(fam({})).generations).toBe(0);
  });

  it('backup holds the people and meta, not who the admins are', () => {
    const now = new Date('2026-12-29T10:00:00Z');
    const b = familyBackup(
      'f1',
      {
        meta: { ...DEMO_FAMILY.meta, owner: 'uid0' },
        admins: { uid1: true },
        people: DEMO_FAMILY.people,
      },
      now,
    );
    expect(b.people).toBe(DEMO_FAMILY.people);
    expect(JSON.stringify(b)).not.toMatch(/uid[01]/);
    expect(backupFileName('Họ Nguyễn Đình', now)).toBe('gia-pha-ho-nguyen-dinh-2026-12-29.json');
    expect(slug('!!!')).toBe('gia-pha');
  });
});
