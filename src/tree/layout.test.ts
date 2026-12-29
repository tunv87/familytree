import { describe, expect, it } from 'vitest';
import type { People } from '../data/people';
import type { Person } from '../data/types';
import { familyGenerations } from '../data/generations';
import { DEMO_FAMILY, DEMO_PEOPLE } from '../demo/sample';
import { clanIndex } from './clans';
import {
  CARD_H,
  CARD_W,
  countDescendants,
  findRoots,
  layoutTree,
  SPOUSE_GAP,
  wrapName,
} from './layout';

const P = (name: string, gender: Person['gender'], extra: Partial<Person> = {}): Person => ({
  name,
  gender,
  ...extra,
});

// An + Bình → Cường (+ Em → Giang, Hoa), Dung (+ Khánh, in-law → Lan)
const family: People = {
  an: P('An', 'm', { generation: 1, spouses: { binh: true } }),
  binh: P('Bình', 'f', { generation: 1, spouses: { an: true } }),
  cuong: P('Cường', 'm', { fatherId: 'an', motherId: 'binh', order: 1, spouses: { em: true } }),
  dung: P('Dung', 'f', { fatherId: 'an', motherId: 'binh', order: 2, spouses: { khanh: true } }),
  em: P('Em', 'f', { spouses: { cuong: true } }),
  khanh: P('Khánh', 'm', { spouses: { dung: true } }),
  giang: P('Giang', 'm', { fatherId: 'cuong', motherId: 'em', order: 1 }),
  hoa: P('Hoa', 'f', { fatherId: 'cuong', motherId: 'em', order: 2 }),
  lan: P('Lan', 'f', { fatherId: 'khanh', motherId: 'dung' }),
};

function overlaps(layout: ReturnType<typeof layoutTree>) {
  const bad: string[] = [];
  const byRow = new Map<number, typeof layout.nodes>();
  for (const n of layout.nodes) byRow.set(n.y, [...(byRow.get(n.y) ?? []), n]);
  for (const row of byRow.values()) {
    const sorted = [...row].sort((a, b) => a.x - b.x);
    for (let i = 1; i < sorted.length; i++)
      if (sorted[i].x < sorted[i - 1].x + CARD_W) bad.push(`${sorted[i - 1].id}/${sorted[i].id}`);
  }
  return bad;
}

describe('LG-05 roots', () => {
  it('a founding couple is one root (the husband)', () => {
    expect(findRoots(family)).toEqual(['an']);
  });
  it('in-laws are not roots', () => {
    expect(findRoots(family)).not.toContain('em');
    expect(findRoots(family)).not.toContain('khanh');
  });
  it('unrelated people become separate roots, biggest family first', () => {
    const people = { ...family, x: P('X', 'm', { generation: 1 }) };
    expect(findRoots(people)).toEqual(['an', 'x']);
  });
  it('counts descendants', () => {
    expect(countDescendants(family, 'an')).toBe(5);
  });
});

describe('LG-05 layout', () => {
  const layout = layoutTree(family);
  const at = (id: string) => layout.nodes.find((n) => n.id === id)!;

  it('draws everyone exactly once', () => {
    const ids = layout.nodes.map((n) => n.id).sort();
    expect(ids).toEqual(Object.keys(family).sort());
  });

  it('puts each generation on its own row', () => {
    expect(at('an').y).toBe(at('binh').y);
    expect(at('cuong').y).toBeGreaterThan(at('an').y);
    expect(at('giang').y).toBeGreaterThan(at('cuong').y);
    expect(at('em').y).toBe(at('cuong').y);
  });

  it('draws in-laws beside their spouse', () => {
    expect(at('em').inLaw).toBe(true);
    expect(at('em').x).toBeGreaterThan(at('cuong').x);
    expect(at('khanh').x).toBeGreaterThan(at('dung').x);
  });

  it('keeps siblings in birth order', () => {
    expect(at('cuong').x).toBeLessThan(at('dung').x);
    expect(at('giang').x).toBeLessThan(at('hoa').x);
  });

  it('never overlaps cards', () => {
    expect(overlaps(layout)).toEqual([]);
  });

  it('centres parents over their children', () => {
    const kids = [at('giang'), at('hoa')];
    const kidsMid = (kids[0].x + kids[1].x + CARD_W) / 2;
    const coupleMid = (at('cuong').x + at('em').x + CARD_W) / 2;
    expect(Math.abs(kidsMid - coupleMid)).toBeLessThan(1);
  });

  it('collapsing a branch hides its descendants', () => {
    const l = layoutTree(family, { collapsed: new Set(['cuong']) });
    const ids = l.nodes.map((n) => n.id);
    expect(ids).not.toContain('giang');
    expect(ids).toContain('em');
    expect(l.nodes.find((n) => n.id === 'cuong')!.collapsed).toBe(true);
  });

  it('can start from any person (branch view)', () => {
    const l = layoutTree(family, { rootId: 'dung' });
    expect(l.nodes.map((n) => n.id).sort()).toEqual(['dung', 'khanh', 'lan']);
  });

  it('handles a large generated family without overlaps', () => {
    const big: People = { r: P('Root', 'm') };
    let n = 0;
    const grow = (id: string, depth: number) => {
      if (depth === 5) return;
      const wife = `w${n++}`;
      big[wife] = P('Wife', 'f', { spouses: { [id]: true } });
      big[id].spouses = { [wife]: true };
      for (let i = 0; i < 3; i++) {
        const c = `c${n++}`;
        big[c] = P(`Child ${c}`, i % 2 ? 'f' : 'm', { fatherId: id, motherId: wife, order: i + 1 });
        grow(c, depth + 1);
      }
    };
    grow('r', 0);
    const l = layoutTree(big);
    expect(l.nodes.length).toBe(Object.keys(big).length);
    expect(overlaps(l)).toEqual([]);
  });

  it('survives a cousin marriage (both blood relatives) and drawing each once', () => {
    const p: People = {
      ...family,
      giang: { ...family.giang, spouses: { lan: true } },
      lan: { ...family.lan, spouses: { giang: true } },
    };
    const l = layoutTree(p);
    expect(l.nodes.map((n) => n.id).sort()).toEqual(Object.keys(p).sort());
  });
});

describe('LG-05 wrapName', () => {
  it('wraps long Vietnamese names into two lines', () => {
    expect(wrapName('Nguyễn Văn An')).toEqual(['Nguyễn Văn An']);
    expect(wrapName('Nguyễn Thị Minh Khai Phương')).toEqual(['Nguyễn Thị Minh', 'Khai Phương']);
    const long = wrapName('Tôn Nữ Thị Hồng Hạnh Phúc Lâm Kim Ngọc Bích');
    expect(long).toHaveLength(2);
    expect(long[1]).toMatch(/…$/);
  });

  it('cuts a name without spaces so it stays inside the card (B-20)', () => {
    const lines = wrapName('Nguyễn_Văn_Tên_Rất_Dài_Không_Có_Khoảng_Trắng_Nào');
    expect(lines).toHaveLength(2);
    for (const l of lines) expect([...l.replace(/…$/, '')].length).toBeLessThanOrEqual(17);
    expect(lines[1]).toMatch(/…$/);
  });
});

describe('QA 2.2 a wife from another clan of the file (gia phả mẫu: họ Trần + họ Hoàng)', () => {
  const people = DEMO_PEOPLE;
  const whole = layoutTree(people);
  const at = (l: ReturnType<typeof layoutTree>, id: string) => l.nodes.find((n) => n.id === id);

  it('the sample has 26 people: 19 in họ Trần and 7 in họ Hoàng', () => {
    expect(Object.keys(people)).toHaveLength(26);
    expect(clanIndex(people).size.get('p01')).toBe(19);
    expect(clanIndex(people).size.get('p20')).toBe(7);
  });

  it('Hoàng Thị Thu stands beside her husband, with a link to her clan (7 people)', () => {
    const bao = at(whole, 'p09')!;
    const thu = at(whole, 'p19')!;
    expect(thu.y).toBe(bao.y);
    expect(thu.x).toBe(bao.x + CARD_W + SPOUSE_GAP);
    expect(thu.portal).toEqual({ rootId: 'p20', count: 7 });
    expect(thu.hasChildren).toBe(false);
  });

  it('the main view draws họ Trần only; họ Hoàng is one tap away', () => {
    expect(whole.clanRoot).toBe('p01');
    expect(whole.otherClans).toEqual(['p20']);
    expect(whole.nodes.map((n) => n.id).sort()).toEqual(
      [
        ...Object.keys(people).filter((id) => clanIndex(people).clanOf.get(id) === 'p01'),
        'p19',
      ].sort(),
    );
    expect(overlaps(whole)).toEqual([]);
  });

  it('no (−) without children drawn under it', () => {
    // two cousins married: their children hang under the husband; the wife, drawn in her own
    // place, has nobody under her and gets no (−), collapsed or not
    const cousins: People = {
      ...family,
      giang: { ...family.giang, spouses: { lan: true } },
      lan: { ...family.lan, spouses: { giang: true } },
      be: P('Bé', 'f', { fatherId: 'giang', motherId: 'lan' }),
    };
    for (const collapsed of [new Set<string>(), new Set(['lan'])]) {
      const l = layoutTree(cousins, { collapsed });
      const lan = at(l, 'lan')!;
      expect(lan.inLaw).toBe(false);
      expect(lan.hasChildren).toBe(false);
      expect(at(l, 'giang')!.hasChildren).toBe(true);
    }
    expect(at(whole, 'p19')!.hasChildren).toBe(false);
  });

  it("họ Hoàng's own tree: Thu under her parents, her husband beside her linking back", () => {
    const hoang = layoutTree(people, { rootId: 'p20' });
    expect(hoang.clanRoot).toBe('p20');
    expect(hoang.otherClans).toEqual(['p01']);
    expect(at(hoang, 'p19')!.inLaw).toBe(false);
    expect(at(hoang, 'p09')!.portal).toEqual({ rootId: 'p01', count: 19 });
    for (const id of ['p20', 'p21', 'p22', 'p23', 'p24', 'p25', 'p15', 'p16'])
      expect(at(hoang, id), id).toBeDefined();
    expect(overlaps(hoang)).toEqual([]);
  });

  it('a husband with two wives: each marriage and its children get their own colour', () => {
    const two: People = {
      ...family,
      an: { ...family.an, spouses: { binh: true, chi: true } },
      chi: P('Chi', 'f', { spouses: { an: true } }),
      tu: P('Tư', 'm', { fatherId: 'an', motherId: 'chi' }),
    };
    const l = layoutTree(two);
    expect(at(l, 'binh')!.tone).toBe(0);
    expect(at(l, 'chi')!.tone).toBe(1);
    expect(l.marriageTones).toEqual(expect.arrayContaining([0, 1]));
    expect(l.lineTones).toContain(1);
    expect(overlaps(l)).toEqual([]);
    // one marriage: no colours
    expect(layoutTree(family).lineTones.every((t) => t === undefined)).toBe(true);
  });
});

describe('QA 2.1 generation rows', () => {
  const gens = familyGenerations(DEMO_FAMILY);
  const nums = (l: ReturnType<typeof layoutTree>) => l.generations.map((g) => g.genNumber);

  it('one row per generation, numbered like the family (đời 1 → 4)', () => {
    const l = layoutTree(DEMO_PEOPLE, { generations: gens });
    expect(nums(l)).toEqual([1, 2, 3, 4]);
    const [r1, r2] = l.generations;
    expect(r1.yCenter).toBe(r1.yTop + CARD_H / 2);
    expect(r2.yTop).toBeGreaterThan(r1.yBottom);
    expect(r1.count).toBe(2);
    expect(l.generations.reduce((a, g) => a + g.count, 0)).toBe(l.nodes.length);
  });

  it("a branch keeps the family's numbers (nhánh ông Hùng starts at đời 2)", () => {
    expect(nums(layoutTree(DEMO_PEOPLE, { rootId: 'p05', generations: gens }))).toEqual([2, 3, 4]);
  });

  it("another clan's tree counts from its own root (Họ Hoàng: đời 1 → 3)", () => {
    expect(nums(layoutTree(DEMO_PEOPLE, { rootId: 'p20', generations: gens }))).toEqual([1, 2, 3]);
  });

  it('without numbers: 1, 2, 3… from the top', () => {
    expect(nums(layoutTree(family))).toEqual([1, 2, 3]);
  });

  it('a gutter moves the whole tree right, keeping room for the labels', () => {
    const plain = layoutTree(DEMO_PEOPLE);
    const wide = layoutTree(DEMO_PEOPLE, { gutter: 70 });
    expect(wide.nodes[0].x).toBe(plain.nodes[0].x + 70);
    expect(wide.width).toBe(plain.width + 70);
    expect(Math.min(...wide.nodes.map((n) => n.x))).toBeGreaterThanOrEqual(70);
  });
});
