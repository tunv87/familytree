/**
 * Phase 5 (Lucas's stress test): the hard shapes a real family file takes, on a made-up
 * "Họ Nguyễn" modelled on the real one (the session cannot read the real file). Layout,
 * clans and xưng hô must handle each without crashing, looping or drawing a card twice.
 */
import { describe, expect, it } from 'vitest';
import { kinship } from '../data/kinship';
import type { People } from '../data/people';
import { relationEn } from '../data/relationEn';
import type { Person } from '../data/types';
import { drawGenLabels } from './drawTree';
import { clanIndex, linkedClans, sameSurnameAsAnother, unattached } from './clans';
import { CARD_H, layoutTree } from './layout';
import { planPdf } from './pdfPlan';
import { clanUrl } from './treeLinks';

const CARD_W = 150;
const P = (name: string, gender: Person['gender'], year: number, extra: Partial<Person> = {}) =>
  ({ name, gender, birth: { cal: 's', y: year }, ...extra }) as Person;
const of = (fatherId?: string, motherId?: string) => ({
  ...(fatherId ? { fatherId } : {}),
  ...(motherId ? { motherId } : {}),
});
const wed = (...ids: string[]) => ({
  spouses: Object.fromEntries(ids.map((i) => [i, true as const])) as Record<string, true>,
});

/**
 * Họ Nguyễn (main): ông Thành + bà Thuần → Tự (vợ Hải Trà), Hùng (2 vợ), Quý (vợ Hải Yến).
 * Nhà ông Nguyễn Quang Liệu (clan A, same surname): Hải Trà, Hải Yến, Minh (vợ Phạm Thị Hoa).
 * Nhà ông Phạm Văn Bình (clan B, married into clan A): Hoa.
 */
const base: People = {
  thanh: P('Nguyễn Văn Thành', 'm', 1940, wed('thuan')),
  thuan: P('Nguyễn Thị Thanh Thuần', 'f', 1943, wed('thanh')),
  tu: P('Nguyễn Văn Tự', 'm', 1965, { ...of('thanh', 'thuan'), ...wed('tra') }),
  hung: P('Nguyễn Văn Hùng', 'm', 1967, { ...of('thanh', 'thuan'), ...wed('vo1', 'vo2') }),
  quy: P('Nguyễn Văn Quý', 'm', 1970, { ...of('thanh', 'thuan'), ...wed('yen') }),
  // b) two wives, each with her own children
  vo1: P('Trần Thị Lan', 'f', 1968, wed('hung')),
  vo2: P('Lê Thị Cúc', 'f', 1972, wed('hung')),
  con1: P('Nguyễn Văn An', 'm', 1990, of('hung', 'vo1')),
  con2: P('Nguyễn Thị Bích', 'f', 1995, of('hung', 'vo2')),
  // c) a father with no mother recorded, and a mother with no father recorded
  donCha: P('Nguyễn Văn Dũng', 'm', 1992, of('tu')),
  donMe: P('Nguyễn Thị Diệp', 'f', 1994, of(undefined, 'tra')),
  // clan A — d) two brothers (Tự, Quý) married two sisters (Hải Trà, Hải Yến)
  lieu: P('Nguyễn Quang Liệu', 'm', 1942, wed('mai')),
  mai: P('Lê Thị Mai', 'f', 1945, wed('lieu')),
  tra: P('Nguyễn Thị Hải Trà', 'f', 1968, { ...of('lieu', 'mai'), ...wed('tu') }),
  yen: P('Nguyễn Thị Hải Yến', 'f', 1971, { ...of('lieu', 'mai'), ...wed('quy') }),
  minh: P('Nguyễn Quang Minh', 'm', 1973, { ...of('lieu', 'mai'), ...wed('hoa') }),
  // clan B — f) married into clan A, not into the main clan
  binh: P('Phạm Văn Bình', 'm', 1945, wed('hanh')),
  hanh: P('Võ Thị Hạnh', 'f', 1948, wed('binh')),
  hoa: P('Phạm Thị Hoa', 'f', 1975, { ...of('binh', 'hanh'), ...wed('minh') }),
};

function checkLayout(people: People, opts: Parameters<typeof layoutTree>[1] = {}) {
  const l = layoutTree(people, { cardW: CARD_W, ...opts });
  const ids = l.nodes.map((n) => n.id);
  expect(new Set(ids).size, 'a card drawn twice').toBe(ids.length);
  const rows = new Map<number, typeof l.nodes>();
  for (const n of l.nodes) rows.set(n.y, [...(rows.get(n.y) ?? []), n]);
  for (const row of rows.values()) {
    const s = [...row].sort((a, b) => a.x - b.x);
    for (let i = 1; i < s.length; i++)
      expect(s[i].x, `${s[i - 1].id} overlaps ${s[i].id}`).toBeGreaterThanOrEqual(
        s[i - 1].x + CARD_W,
      );
  }
  return l;
}
const node = (l: ReturnType<typeof layoutTree>, id: string) => l.nodes.find((n) => n.id === id);

describe('Phase 5 — 1. same-surname clans', () => {
  it('two Nguyễn clans are told apart (so the banner can name the branch)', () => {
    const { roots } = clanIndex(base);
    expect(roots[0]).toBe('thanh');
    expect(sameSurnameAsAnother(base, 'lieu', ['thanh', 'lieu', 'binh'])).toBe(true);
    expect(sameSurnameAsAnother(base, 'binh', ['thanh', 'lieu', 'binh'])).toBe(false);
  });
});

describe('Phase 5 — 3. thông gia', () => {
  it('bố chồng ↔ bố vợ', () => {
    const k = kinship(base, 'thanh', 'lieu')!;
    expect(k).toMatchObject({ call: 'ông', self: 'ông', relation: 'thông gia (ba của con dâu)' });
    expect(kinship(base, 'lieu', 'thanh')!.relation).toBe('thông gia (ba của con rể)');
    expect(k.path).toEqual(['thanh', 'tu', 'tra', 'lieu']);
  });
  it('mẹ chồng ↔ bố vợ, and the Bắc words', () => {
    expect(kinship(base, 'thuan', 'lieu')).toMatchObject({ call: 'ông', self: 'bà' });
    expect(kinship(base, 'lieu', 'thuan', 'bac')!.relation).toBe('thông gia (mẹ của con rể)');
  });
  it('in English', () => {
    expect(relationEn('thông gia (ba của con dâu)')).toBe(
      "co-parent-in-law (daughter-in-law's father)",
    );
  });
  it('nothing for people with no such link', () => {
    expect(kinship(base, 'thanh', 'binh')).toBeNull();
  });
});

describe('Phase 5 — 7a. people linked to nobody', () => {
  it('are listed; clans married in are not', () => {
    const people = {
      ...base,
      moi: P('Nguyễn Văn Mới', 'm', 2000),
      lc: P('Đỗ Văn Lạ', 'm', 1950),
      lcCon: P('Đỗ Văn Con', 'm', 1980, of('lc')),
    };
    expect(unattached(base)).toEqual([]);
    expect(unattached(people)).toEqual(['lc', 'lcCon', 'moi']);
  });
});

describe('Phase 5 — 7b. several wives', () => {
  const l = checkLayout(base);
  it('both wives stand beside Hùng, in his row', () => {
    const h = node(l, 'hung')!;
    for (const w of ['vo1', 'vo2']) {
      expect(node(l, w)!.y).toBe(h.y);
      expect(node(l, w)!.inLaw).toBe(true);
    }
  });
  it('each marriage has its own colour, the children too', () => {
    const t1 = node(l, 'vo1')!.tone;
    const t2 = node(l, 'vo2')!.tone;
    expect(t1).not.toBeUndefined();
    expect(t1).not.toBe(t2);
    // the line down to each child has the colour of its mother's marriage
    const lineTo = (id: string) => {
      const n = node(l, id)!;
      const i = l.lines.findIndex((pts) =>
        pts.some(([x, y]) => Math.abs(x - (n.x + CARD_W / 2)) < 1 && Math.abs(y - n.y) < 1),
      );
      return l.lineTones[i];
    };
    expect(lineTo('con1')).toBe(t1);
    expect(lineTo('con2')).toBe(t2);
  });
  it('half-siblings: same father, other mother', () => {
    expect(kinship(base, 'con2', 'con1')!.relation).toBe('anh (cùng ba hoặc cùng má)');
    expect(kinship(base, 'con1', 'vo2')).not.toBeNull();
  });
});

describe('Phase 5 — 7c. one parent recorded', () => {
  it('layout, the collapse button and xưng hô work', () => {
    const l = checkLayout(base);
    expect(node(l, 'donCha')).toBeDefined();
    expect(node(l, 'donMe')).toBeDefined();
    expect(node(l, 'tu')!.hasChildren).toBe(true);
    const shut = checkLayout(base, { collapsed: new Set(['tu']) });
    expect(node(shut, 'donCha')).toBeUndefined();
    expect(kinship(base, 'donCha', 'thanh')!.call).toBe('ông nội');
    expect(kinship(base, 'donCha', 'donMe')).not.toBeNull();
  });
});

describe('Phase 5 — 7d. two brothers married two sisters', () => {
  it('no loop, no card twice, both clans linked once', () => {
    const l = checkLayout(base);
    expect(l.otherClans).toContain('lieu');
    expect(linkedClans(base, 'thanh').sort()).toEqual(['binh', 'lieu']);
    checkLayout(base, { rootId: 'lieu' });
    expect(kinship(base, 'tu', 'yen')).not.toBeNull();
    expect(kinship(base, 'tra', 'quy')).not.toBeNull();
  });
});

describe('Phase 5 — 7e. a deep and wide tree', () => {
  // seven generations, ten children in generation 4
  const deep: People = { g1: P('Nguyễn Văn Một', 'm', 1880) };
  for (let g = 2; g <= 7; g++)
    deep[`g${g}`] = P(`Nguyễn Văn Đời ${g}`, 'm', 1880 + 22 * (g - 1), of(`g${g - 1}`));
  for (let i = 0; i < 10; i++) deep[`s${i}`] = P(`Nguyễn Văn Con ${i}`, 'm', 1945 + i, of('g3'));

  it('lays out without overlap, one row per generation', () => {
    const l = checkLayout(deep);
    expect(l.generations.map((g) => g.genNumber)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(l.height).toBeGreaterThanOrEqual(7 * CARD_H);
  });
  it('xưng hô 4–6 generations apart does not crash', () => {
    for (const far of ['g5', 'g6', 'g7']) {
      const k = kinship(deep, 'g1', far);
      expect(k).not.toBeNull();
      expect(k!.relation.length).toBeGreaterThan(0);
      expect(kinship(deep, far, 'g1')).not.toBeNull();
    }
    expect(kinship(deep, 's0', 'g7')).not.toBeNull();
  });
  it('every PDF sheet has the Đời labels, in a band of its own that covers no card', () => {
    const wide: People = { ...deep };
    for (let i = 10; i < 40; i++) wide[`s${i}`] = P(`Nguyễn Văn Con ${i}`, 'm', 1945 + i, of('g3'));
    const l = layoutTree(wide, { cardW: CARD_W, gutter: 72 });
    const plan = planPdf(l.width, l.height, 'a4', 'tiles', l.gutter);
    expect(plan.cols).toBeGreaterThan(1);
    const row1 = plan.pages.filter((p) => p.row === 1);
    // the first sheet shows the tree's own label column; every later one keeps a blank band
    expect(row1[0]).toMatchObject({ x: 0, band: 0 });
    for (const pg of row1.slice(1)) {
      expect(pg.band).toBe(72);
      // its slice of the tree plus the band fill the sheet exactly
      expect((pg.w + pg.band) * plan.scale).toBeCloseTo(plan.areaW, 6);
    }
    // the slices join up (overlapping a little) and reach the right edge of the tree
    for (let i = 1; i < row1.length; i++)
      expect(row1[i].x).toBeLessThanOrEqual(row1[i - 1].x + row1[i - 1].w);
    expect(row1[row1.length - 1].x + row1[row1.length - 1].w).toBeGreaterThanOrEqual(l.width);
    // the labels are drawn inside the band: 6 px in, and "Đời 7" is ~50 px wide at 15 px
    const texts: [string, number][] = [];
    const ctx = new Proxy(
      {},
      {
        get: (_, k) =>
          k === 'fillText' ? (s: string, x: number) => texts.push([s, x]) : () => undefined,
        set: () => true,
      },
    ) as CanvasRenderingContext2D;
    drawGenLabels(ctx, l);
    expect(texts.map(([s]) => s)).toEqual([1, 2, 3, 4, 5, 6, 7].map((n) => `Đời ${n}`));
    expect(texts.every(([, x]) => x === 6)).toBe(true);
    // and no card starts inside the tree's own label column
    expect(Math.min(...l.nodes.map((n) => n.x))).toBeGreaterThanOrEqual(72);
  });
});

describe('Phase 5 — 7f. clans nested two levels', () => {
  it('main ↔ A ↔ B and back keep the main clan', () => {
    const { roots, clanOf } = clanIndex(base);
    expect(clanOf.get('tra')).toBe('lieu');
    expect(clanOf.get('hoa')).toBe('binh');
    // open clan A from Hải Trà's card on the main tree
    const toA = new URLSearchParams(clanUrl(base, 'lieu', 'tra', 'thanh').split('?')[1]);
    expect([toA.get('root'), toA.get('from')]).toEqual(['lieu', 'thanh']);
    // from A, open clan B from Hoa's card
    const toB = new URLSearchParams(clanUrl(base, 'binh', 'hoa', 'lieu').split('?')[1]);
    expect([toB.get('root'), toB.get('from')]).toEqual(['binh', 'lieu']);
    // back to A, then back to the main tree: no root at all
    const backMain = new URLSearchParams(clanUrl(base, 'thanh', 'tu', 'lieu').split('?')[1]);
    expect(backMain.get('root')).toBeNull();
    expect(roots[0]).toBe('thanh');
    // each clan's own tree draws, and points on to the others
    expect(checkLayout(base, { rootId: 'lieu' }).otherClans.sort()).toEqual(['binh', 'thanh']);
    expect(checkLayout(base, { rootId: 'binh' }).primaryRoot).toBe('thanh');
  });
});
