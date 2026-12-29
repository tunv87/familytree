import { describe, expect, it } from 'vitest';
import { randomFamily } from '../test/randomFamily';
import { computeGenerations } from './generations';
import { bloodLink, kinship, type Region } from './kinship';
import type { People } from './people';
import type { Person } from './types';

const P = (name: string, gender: Person['gender'], extra: Partial<Person> = {}): Person => ({
  name,
  gender,
  ...extra,
});
const y = (year: number) => ({ birth: { cal: 's' as const, y: year } });
const kids = (father: string, mother: string) => ({ fatherId: father, motherId: mother });
const wed = (id: string) => ({ spouses: { [id]: true as const } });

/**
 * "tôi" (sinh 1995) and five generations around him:
 * kỵ → cụ ông → ông nội (+ ông chú) → bố & anh chị em của bố → tôi → con → cháu → chắt → chút.
 * Bên mẹ: ông bà ngoại → dì (chị của mẹ), mẹ, cậu. Bên vợ: bố mẹ vợ, chị vợ + chồng.
 */
const F: People = {
  ky: P('Kỵ', 'm'),
  cuOng: P('Cụ Ông', 'm', { fatherId: 'ky' }),
  ongNoi: P('Ông Nội', 'm', { fatherId: 'cuOng', order: 1, ...wed('baNoi') }),
  ongChu: P('Ông Chú', 'm', { fatherId: 'cuOng', order: 2 }),
  baNoi: P('Bà Nội', 'f', wed('ongNoi')),
  // children of ông bà nội, in birth order
  coLon: P('Cô Lớn', 'f', { ...kids('ongNoi', 'baNoi'), order: 1, ...wed('duongLon') }),
  bacTrai: P('Bác Trai', 'm', { ...kids('ongNoi', 'baNoi'), order: 2, ...wed('bacGai') }),
  bo: P('Bố', 'm', { ...kids('ongNoi', 'baNoi'), order: 3, ...wed('me') }),
  chu: P('Chú', 'm', { ...kids('ongNoi', 'baNoi'), order: 4, ...wed('thim') }),
  coUt: P('Cô Út', 'f', { ...kids('ongNoi', 'baNoi'), order: 5, ...wed('duongUt') }),
  duongLon: P('Dượng Lớn', 'm', wed('coLon')),
  bacGai: P('Bác Gái', 'f', wed('bacTrai')),
  thim: P('Thím', 'f', wed('chu')),
  duongUt: P('Dượng Út', 'm', wed('coUt')),
  // bên ngoại
  ongNgoai: P('Ông Ngoại', 'm', wed('baNgoai')),
  baNgoai: P('Bà Ngoại', 'f', wed('ongNgoai')),
  diLon: P('Dì Lớn', 'f', { ...kids('ongNgoai', 'baNgoai'), order: 1, ...wed('duongNgoai') }),
  me: P('Mẹ', 'f', { ...kids('ongNgoai', 'baNgoai'), order: 2, ...wed('bo') }),
  cau: P('Cậu', 'm', { ...kids('ongNgoai', 'baNgoai'), order: 3, ...wed('mo') }),
  duongNgoai: P('Dượng Ngoại', 'm', wed('diLon')),
  mo: P('Mợ', 'f', wed('cau')),
  // anh chị em
  anhRuot: P('Anh Ruột', 'm', { ...kids('bo', 'me'), order: 1, ...wed('chiDau') }),
  toi: P('Tôi', 'm', { ...kids('bo', 'me'), order: 2, ...y(1995), ...wed('vo') }),
  emGai: P('Em Gái', 'f', { ...kids('bo', 'me'), order: 3, ...wed('emRe') }),
  chuaRo: P('Chưa Rõ', 'u', kids('bo', 'me')), // no order, no birth year
  chiDau: P('Chị Dâu', 'f', wed('anhRuot')),
  emRe: P('Em Rể', 'm', wed('emGai')),
  // anh chị em họ: vai beats age
  conBac: P('Con Bác', 'm', { fatherId: 'bacTrai', ...y(2000) }), // younger, but anh
  conChu: P('Con Chú', 'm', { fatherId: 'chu', ...y(1990) }), // older, but em
  // bên vợ
  boVo: P('Bố Vợ', 'm', wed('meVo')),
  meVo: P('Mẹ Vợ', 'f', wed('boVo')),
  chiVo: P('Chị Vợ', 'f', { ...kids('boVo', 'meVo'), order: 1, ...wed('anhCotCheo') }),
  vo: P('Vợ', 'f', { ...kids('boVo', 'meVo'), order: 2, ...wed('toi') }),
  emVo: P('Em Gái Vợ', 'f', { ...kids('boVo', 'meVo'), order: 3 }),
  emTraiVo: P('Em Trai Vợ', 'm', { ...kids('boVo', 'meVo'), order: 4 }),
  anhCotCheo: P('Chồng Chị Vợ', 'm', wed('chiVo')),
  // đời dưới
  conTrai: P('Con Trai', 'm', { ...kids('toi', 'vo'), ...wed('conDau') }),
  conDau: P('Con Dâu', 'f', wed('conTrai')),
  conGai: P('Con Gái', 'f', kids('toi', 'vo')),
  chauNoi: P('Cháu Nội', 'm', { fatherId: 'conTrai', motherId: 'conDau' }),
  chauNgoai: P('Cháu Ngoại', 'f', { motherId: 'conGai' }),
  chat: P('Chắt', 'm', { fatherId: 'chauNoi' }),
  chut: P('Chút', 'f', { motherId: 'chat' }),
  chauRuot: P('Cháu (con anh)', 'm', { fatherId: 'anhRuot' }),
  lac: P('Người Lạ', 'm'),
};

type Row = [them: string, call: string, self: string, relation?: string];

/** Miền Trung — Bình Định (default). */
const TRUNG: Row[] = [
  // the four pairs the family settled on (cô–dượng, dì–dượng, chú–thím, cậu–mợ)
  ['coUt', 'cô', 'cháu', 'em gái của ba'],
  ['duongUt', 'dượng', 'cháu', 'chồng của cô'],
  ['diLon', 'dì', 'cháu', 'chị của má'],
  ['duongNgoai', 'dượng', 'cháu', 'chồng của dì'],
  ['chu', 'chú', 'cháu', 'em trai của ba'],
  ['thim', 'thím', 'cháu', 'vợ của chú'],
  ['cau', 'cậu', 'cháu', 'em trai của má'],
  ['mo', 'mợ', 'cháu', 'vợ của cậu'],
  // the rest of the cô chú bác row
  ['bacTrai', 'bác', 'cháu', 'anh của ba'],
  ['bacGai', 'bác', 'cháu', 'vợ của bác'],
  ['coLon', 'cô', 'cháu', 'chị của ba'],
  ['duongLon', 'dượng', 'cháu'],
  // direct line up
  ['bo', 'ba', 'con', 'ba'],
  ['me', 'má', 'con', 'má'],
  ['ongNoi', 'ông nội', 'cháu', 'ông nội'],
  ['baNoi', 'bà nội', 'cháu'],
  ['ongNgoai', 'ông ngoại', 'cháu', 'ông ngoại'],
  ['baNgoai', 'bà ngoại', 'cháu'],
  ['cuOng', 'ông cố', 'chắt'],
  ['ky', 'ông kỵ', 'chút'], // gia đình duyệt: ông kỵ / bà kỵ
  ['ongChu', 'ông', 'cháu', 'ông chú'],
  // same generation
  ['anhRuot', 'anh', 'em', 'anh ruột'],
  ['emGai', 'em', 'anh', 'em gái ruột'],
  ['chiDau', 'chị', 'em', 'chị dâu'],
  ['emRe', 'em', 'anh', 'em rể'],
  ['conBac', 'anh', 'em', 'anh họ'],
  ['conChu', 'em', 'anh', 'em trai họ'],
  ['chuaRo', 'anh/chị hoặc em', 'anh hoặc em'],
  ['vo', 'em', 'anh', 'vợ'],
  // bên vợ: called the way my wife calls them
  ['boVo', 'ba', 'con', 'ba (bên vợ)'],
  ['meVo', 'má', 'con'],
  ['chiVo', 'chị', 'em', 'chị ruột (bên vợ)'],
  ['anhCotCheo', 'anh', 'em'],
  // em của vợ / chồng: gọi "em" (gia đình sửa 27/11); "gọi thay con" chỉ là ghi chú
  ['emVo', 'em', 'anh', 'em gái ruột (bên vợ)'],
  ['emTraiVo', 'em', 'anh'],
  // down
  ['conTrai', 'con', 'ba', 'con trai'],
  ['conGai', 'con', 'ba', 'con gái'],
  ['conDau', 'con', 'ba', 'con dâu'],
  ['chauNoi', 'cháu', 'ông', 'cháu nội'],
  ['chauNgoai', 'cháu', 'ông', 'cháu ngoại'],
  ['chat', 'chắt', 'ông cố'],
  ['chut', 'chút', 'ông kỵ'],
  ['chauRuot', 'cháu', 'chú', 'cháu ruột'],
];

/** Where miền Bắc differs. */
const BAC: Row[] = [
  ['bo', 'bố', 'con'],
  ['me', 'mẹ', 'con'],
  ['coLon', 'bác', 'cháu'], // chị của bố
  ['duongLon', 'bác', 'cháu'],
  ['diLon', 'bác', 'cháu'], // chị của mẹ
  ['duongNgoai', 'bác', 'cháu'],
  ['coUt', 'cô', 'cháu'],
  ['duongUt', 'chú', 'cháu'],
  ['cau', 'cậu', 'cháu'],
  ['mo', 'mợ', 'cháu'],
  ['cuOng', 'cụ', 'chắt'],
  ['ky', 'kỵ', 'chút'],
  ['emVo', 'em', 'anh'],
  ['conTrai', 'con', 'bố'],
];

/** Miền Nam: like Trung for the family above. */
const NAM: Row[] = [
  ['bo', 'ba', 'con'],
  ['coLon', 'cô', 'cháu'],
  ['duongUt', 'dượng', 'cháu'],
  ['diLon', 'dì', 'cháu'],
  ['thim', 'thím', 'cháu'],
  ['mo', 'mợ', 'cháu'],
  ['cuOng', 'ông cố', 'chắt'],
  ['ky', 'ông sơ', 'chút'],
  ['emVo', 'em', 'anh'],
];

function check(region: Region, rows: Row[]) {
  it.each(rows)(`tôi → %s: gọi "%s", xưng "%s"`, (them, call, self, relation) => {
    const k = kinship(F, 'toi', them, region);
    expect(k, `no relation found for ${them}`).not.toBeNull();
    expect({ call: k!.call, self: k!.self }).toEqual({ call, self });
    if (relation) expect(k!.relation).toBe(relation);
  });
}

describe('LG-13 xưng hô — miền Trung (Bình Định, mặc định)', () => check('trung', TRUNG));
describe('LG-13 xưng hô — miền Bắc', () => check('bac', BAC));
describe('LG-13 xưng hô — miền Nam', () => check('nam', NAM));

describe('LG-13 xưng hô — other directions and edge cases', () => {
  it('the uncle side: chú calls me cháu and calls himself chú; thím calls herself thím', () => {
    expect(kinship(F, 'chu', 'toi')).toMatchObject({ call: 'cháu', self: 'chú' });
    expect(kinship(F, 'thim', 'toi')).toMatchObject({ call: 'cháu', self: 'thím' });
    expect(kinship(F, 'mo', 'toi')).toMatchObject({ call: 'cháu', self: 'mợ' });
    expect(kinship(F, 'duongUt', 'toi')).toMatchObject({ call: 'cháu', self: 'dượng' });
  });

  it('vai beats age: con nhà chú (older) still calls con nhà bác (younger) anh', () => {
    expect(kinship(F, 'conChu', 'conBac')).toMatchObject({ call: 'anh', self: 'em' });
  });

  it('the wife calls her husband’s younger sister em and says chị (cô only in front of the children); the sister calls her chị and says em', () => {
    expect(kinship(F, 'vo', 'emGai')).toMatchObject({ call: 'em', self: 'chị', childCall: 'cô' });
    expect(kinship(F, 'vo', 'emGai', 'bac')).toMatchObject({ call: 'em', self: 'chị' });
    expect(kinship(F, 'emGai', 'vo')).toMatchObject({ call: 'chị', self: 'em' });
  });

  it('the default region is Trung', () => {
    expect(kinship(F, 'toi', 'duongUt')!.call).toBe('dượng');
  });

  it('myself and strangers', () => {
    expect(kinship(F, 'toi', 'toi')).toMatchObject({ call: '', relation: 'chính bạn' });
    expect(kinship(F, 'toi', 'lac')).toBeNull();
    expect(kinship(F, 'toi', 'khong-co')).toBeNull();
  });

  it('the path goes through the common ancestor', () => {
    expect(kinship(F, 'toi', 'conBac')!.path).toEqual(['toi', 'bo', 'ongNoi', 'bacTrai', 'conBac']);
  });

  it('unknown gender gets a neutral word', () => {
    const people: People = { ...F, x: P('X', 'u', { ...kids('ongNoi', 'baNoi'), order: 6 }) };
    expect(kinship(people, 'toi', 'x')!.call).toBe('chú/cô');
  });

  it('missing order and birth year at the common ancestor → seniority unknown', () => {
    const people: People = {
      ...F,
      bacTrai: { ...F.bacTrai, order: undefined },
      bo: { ...F.bo, order: undefined },
    };
    expect(kinship(people, 'toi', 'bacTrai')!.call).toBe('bác/chú');
  });
});

describe('LG-13 properties on random families', () => {
  const people = randomFamily(300, 4);
  const ids = Object.keys(people);
  const gens = computeGenerations(people);
  const pairs: [string, string][] = [];
  for (let i = 0; i < 400; i++)
    pairs.push([ids[(i * 7919) % ids.length], ids[(i * 104729 + 13) % ids.length]]);

  it('blood links are mirror images, and the generation gap matches the computed "đời"', () => {
    for (const [a, b] of pairs) {
      const ab = bloodLink(people, a, b);
      const ba = bloodLink(people, b, a);
      expect(Boolean(ab)).toBe(Boolean(ba));
      if (!ab || !ba) continue;
      expect([ab.up, ab.down]).toEqual([ba.down, ba.up]);
      if (gens[a] !== undefined && gens[b] !== undefined)
        expect(gens[b] - gens[a]).toBe(ab.down - ab.up);
    }
  });

  it('every pair gets words or "unrelated", never a crash or an empty word', () => {
    for (const [a, b] of pairs) {
      const k = kinship(people, a, b);
      if (k && a !== b) {
        expect(k.call.length).toBeGreaterThan(0);
        expect(k.self.length).toBeGreaterThan(0);
        expect(k.path[0]).toBe(a);
        expect(k.path[k.path.length - 1]).toBe(b);
      }
    }
  });

  it('one person page on a 1,000-person family is fast', () => {
    const big = randomFamily(1000, 5);
    const ids2 = Object.keys(big);
    kinship(big, ids2[0], ids2[1]); // build the index once (cached per family)
    const t0 = performance.now();
    for (let i = 0; i < 20; i++) kinship(big, ids2[i * 37], ids2[999 - i * 11]);
    expect((performance.now() - t0) / 20).toBeLessThan(50);
  });
});

describe('LG-13 gọi thay con chỉ là ghi chú (gia đình sửa 27/11)', () => {
  it.each([
    // [me, them, call, self, in front of the children]
    ['toi', 'emVo', 'em', 'anh', 'dì'], // em gái vợ: con gọi dì
    ['toi', 'emTraiVo', 'em', 'anh', 'cậu'], // em trai vợ: con gọi cậu
    ['toi', 'emRe', 'em', 'anh', 'dượng'], // chồng của em gái: con gọi dượng
    ['vo', 'emGai', 'em', 'chị', 'cô'], // em gái chồng: con gọi cô
  ])('%s → %s: gọi "%s", xưng "%s", trước mặt con gọi "%s"', (me, them, call, self, child) => {
    const k = kinship(F, me, them, 'trung')!;
    expect({ call: k.call, self: k.self, childCall: k.childCall }).toEqual({
      call,
      self,
      childCall: child,
    });
  });

  it('older in-laws too: chị vợ → con gọi dì, chồng chị vợ → con gọi dượng', () => {
    expect(kinship(F, 'toi', 'chiVo', 'trung')!).toMatchObject({ call: 'chị', childCall: 'dì' });
    expect(kinship(F, 'toi', 'anhCotCheo', 'trung')!).toMatchObject({
      call: 'anh',
      childCall: 'dượng',
    });
  });

  it('no note for my spouse, blood relatives or elders', () => {
    for (const them of ['vo', 'emGai', 'anhRuot', 'conBac', 'boVo', 'conTrai', 'chu'])
      expect(kinship(F, 'toi', them, 'trung')!.childCall, them).toBeNull();
  });

  it('the in-laws of my spouse\'s grandparents read "của vợ"', () => {
    const G: People = {
      baNoiVo: P('Bà Nội Vợ', 'f'),
      boVo: P('Bố Vợ', 'm', { motherId: 'baNoiVo' }),
      vo: P('Vợ', 'f', { fatherId: 'boVo', spouses: { toi: true } }),
      toi: P('Tôi', 'm', { spouses: { vo: true } }),
    };
    expect(kinship(G, 'toi', 'baNoiVo', 'trung')!.relation).toBe('bà nội của vợ');
    expect(kinship(G, 'toi', 'boVo', 'trung')!.relation).toBe('ba (bên vợ)');
    expect(kinship(G, 'toi', 'boVo', 'bac')!.relation).toBe('bố (bên vợ)');
  });
});

/**
 * Older data: the children of cụ ông were added from cụ bà and got only `motherId` (QA 1.3).
 * Xưng hô must not go round through the wife ("cháu nội (bên vợ)").
 */
describe('a child linked to only one parent of a couple', () => {
  const base = (sonParents: Partial<Person>): People => ({
    cuOng: P('Cụ Ông', 'm', wed('cuBa')),
    cuBa: P('Cụ Bà', 'f', wed('cuOng')),
    conTruong: P('Con Trưởng', 'm', { ...sonParents, order: 1, ...wed('dau') }),
    conThu: P('Con Thứ', 'm', { ...sonParents, order: 2 }),
    dau: P('Dâu', 'f', wed('conTruong')),
    // the senior branch's child is the YOUNGER one, and still the elder by vai
    chauTruong: P('Cháu Nhánh Trưởng', 'm', { ...kids('conTruong', 'dau'), ...y(2005) }),
    chauThu: P('Cháu Nhánh Thứ', 'f', { fatherId: 'conThu', ...y(1998) }),
  });
  const full = base(kids('cuOng', 'cuBa'));
  const motherOnly = base({ motherId: 'cuBa' });
  const fatherOnly = base({ fatherId: 'cuOng' });

  for (const [name, fam] of [
    ['both parents', full],
    ['mother only', motherOnly],
    ['father only', fatherOnly],
  ] as const) {
    it(`ông nội ↔ cháu nội (${name})`, () => {
      const k = kinship(fam, 'cuOng', 'chauTruong')!;
      expect(k.relation).toBe('cháu nội');
      expect(k.call).toBe('cháu');
      expect(k.self).toBe('ông');
      expect(kinship(fam, 'chauTruong', 'cuOng')!.call).toBe('ông nội');
      expect(kinship(fam, 'cuBa', 'chauTruong')!.relation).toBe('cháu nội');
    });
    it(`nhánh trưởng is the elder by vai, not by age (${name})`, () => {
      expect(kinship(fam, 'chauThu', 'chauTruong')!.call).toBe('anh');
      expect(kinship(fam, 'chauTruong', 'chauThu')!.call).toBe('em');
    });
  }

  it('nothing is written: the family object is left as it was', () => {
    const before = JSON.stringify(motherOnly);
    kinship(motherOnly, 'cuOng', 'chauTruong');
    expect(JSON.stringify(motherOnly)).toBe(before);
    expect(motherOnly.conTruong.fatherId).toBeUndefined();
  });

  it('no guess when the known parent had more than one spouse', () => {
    const fam: People = {
      ...motherOnly,
      cuBa: P('Cụ Bà', 'f', { spouses: { cuOng: true, chongSau: true } }),
      chongSau: P('Chồng Sau', 'm', wed('cuBa')),
    };
    // through the wife it is: the guess would be a coin toss between two husbands
    expect(kinship(fam, 'cuOng', 'chauTruong')!.relation).toBe('cháu nội (bên vợ)');
  });

  it('a wife is never made a father', () => {
    const fam: People = {
      a: P('A', 'm', wed('b')),
      b: P('B', 'm', wed('a')),
      c: P('C', 'f', { fatherId: 'a' }),
    };
    expect(kinship(fam, 'b', 'c')!.relation).not.toBe('con gái');
  });

  it('the same person', () => {
    expect(kinship(motherOnly, 'cuOng', 'cuOng')!.relation).toBe('chính bạn');
  });

  for (const region of ['bac', 'trung', 'nam'] as const) {
    it(`bên nội vs bên ngoại with a missing parent (${region})`, () => {
      const fam: People = {
        ongNoi: P('Ông Nội', 'm', wed('baNoi')),
        baNoi: P('Bà Nội', 'f', wed('ongNoi')),
        ongNgoai: P('Ông Ngoại', 'm', wed('baNgoai')),
        baNgoai: P('Bà Ngoại', 'f', wed('ongNgoai')),
        bo: P('Bố', 'm', { motherId: 'baNoi', ...wed('me') }),
        me: P('Mẹ', 'f', { fatherId: 'ongNgoai', ...wed('bo') }),
        toi: P('Tôi', 'm', kids('bo', 'me')),
      };
      expect(kinship(fam, 'toi', 'ongNoi', region)!.call).toBe('ông nội');
      expect(kinship(fam, 'toi', 'baNgoai', region)!.call).toBe('bà ngoại');
      expect(kinship(fam, 'ongNoi', 'toi', region)!.relation).toBe('cháu nội');
      expect(kinship(fam, 'baNgoai', 'toi', region)!.relation).toBe('cháu ngoại');
    });
  }
});
