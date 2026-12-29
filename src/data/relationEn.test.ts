import { describe, expect, it } from 'vitest';
import { randomFamily } from '../test/randomFamily';
import { kinship } from './kinship';
import { relationEn } from './relationEn';

const VIET = /[àáảãạăằắẳẵặâầấẩẫậđèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵ]/i;

describe('QA 1.6 the relation line in English', () => {
  it('the examples from the QA report', () => {
    expect(relationEn('chồng')).toBe('husband');
    expect(relationEn('em trai của ba (bên chồng)')).toBe(
      "father's younger brother (husband's side)",
    );
    expect(relationEn('cháu nội')).toBe("grandchild (son's child)");
    expect(relationEn('cô họ (bên ba) (bên vợ)')).toBe(
      "aunt (cô), a cousin of a parent (father's side) (wife's side)",
    );
  });

  it('no Vietnamese is left outside the brackets, for every relation of random families', () => {
    for (let seed = 1; seed < 4; seed++) {
      const f = randomFamily(100, seed);
      const ids = Object.keys(f);
      for (const a of ids.slice(0, 25))
        for (const b of ids)
          for (const region of ['trung', 'bac', 'nam'] as const) {
            const k = kinship(f, a, b, region);
            if (!k) continue;
            const en = relationEn(k.relation).replace(/\([^)]*\)/g, '');
            expect(en, k.relation).not.toMatch(VIET);
          }
    }
  });
});
