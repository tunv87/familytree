/**
 * Family-tree layout ("tidy tree" by generation), shared by the on-screen SVG and the PDF.
 *
 * Each row is a generation. A blood-line person is drawn with the spouses who married
 * into the family beside them (a "unit"); the unit's children hang below, in birth
 * order. Every person is drawn once, even when two relatives married each other.
 */
import type { Generations } from '../data/generations';
import { childrenOf, spousesOf, type People } from '../data/people';
import { clanIndex, findRoots, linkedClans } from './clans';
import { withSiblingLinks } from '../data/siblings';
import type { Person } from '../data/types';

export const CARD_W = 150;
/** card with a small round photo left of the name (kiểu B) */
export const PHOTO_CARD_W = 190;
/** tall enough for two name lines plus two small lines (years, then the giỗ date) */
export const CARD_H = 78;
export const SPOUSE_GAP = 14;
export const SIBLING_GAP = 22;
export const ROW_GAP = 64;
export const MARGIN = 24;

export interface TreeNode {
  id: string;
  x: number;
  y: number;
  /** married into the family (drawn beside their spouse) */
  inLaw: boolean;
  /** has children (shown or collapsed) */
  hasChildren: boolean;
  collapsed: boolean;
  depth: number;
  /** a spouse from another clan: the root of that clan and how many people it has */
  portal?: { rootId: string; count: number };
  /** which marriage of a person with two or more spouses (0, 1, 2…), for its colour */
  tone?: number;
}

/** One row of the tree: a generation, for the "Đời N" labels (QA 2.1). */
export interface GenerationRow {
  /** "đời thứ" (the family's own numbering; in another clan's tree, counted from its root) */
  genNumber: number;
  yTop: number;
  yCenter: number;
  yBottom: number;
  /** people drawn in this row */
  count: number;
}

export interface TreeLayout {
  nodes: TreeNode[];
  /** polylines, each a list of [x, y] points */
  lines: [number, number][][];
  /** marriage links between spouses in the same row */
  marriages: [number, number, number, number][];
  /** colour of each line / marriage when a person has two or more spouses (else undefined) */
  lineTones: (number | undefined)[];
  marriageTones: (number | undefined)[];
  /** the clan drawn (its root), and the main clan of the file */
  clanRoot?: string;
  primaryRoot?: string;
  /** clans joined by marriage to the ones drawn, reached through the spouse's link */
  otherClans: string[];
  /** the rows, top to bottom */
  generations: GenerationRow[];
  /** room kept on the left for the generation labels (PDF), in px */
  gutter: number;
  width: number;
  height: number;
  /** width of every card in this layout (CARD_W, or PHOTO_CARD_W with photos) */
  cardW: number;
}

interface Unit {
  main: string;
  spouses: string[];
  /** spouse id → root of their own clan (married in from another clan of the file) */
  portals: Record<string, string>;
  /** child id → index of the spouse who is the other parent (spouses.length: unknown) */
  kidTone: Record<string, number>;
  children: Unit[];
  hasChildren: boolean;
  collapsed: boolean;
  /** computed */
  width: number;
}

export { countDescendants, findRoots } from './clans';

function hasParents(people: People, id: string): boolean {
  const p = people[id];
  return Boolean((p.fatherId && people[p.fatherId]) || (p.motherId && people[p.motherId]));
}

function buildUnit(
  people: People,
  id: string,
  placed: Set<string>,
  collapsed: ReadonlySet<string>,
): Unit {
  placed.add(id);
  const clans = clanIndex(people).clanOf;
  // spouses not already drawn elsewhere. A spouse from another clan of the file (with parents
  // there) stands here too, with a link to that clan; a spouse who is a blood relative of the
  // same clan stays in their own place.
  const portals: Record<string, string> = {};
  const spouses = spousesOf(people, id).filter((s) => {
    if (placed.has(s)) return false;
    if (!hasParents(people, s)) return true;
    const own = clans.get(s);
    if (!own || own === clans.get(id)) return false;
    portals[s] = own;
    return true;
  });
  spouses.forEach((s) => placed.add(s));
  // children of this person and of the spouses drawn with them, grouped by spouse order
  const kidIds: string[] = [];
  for (const parent of [id, ...spouses]) {
    for (const c of childrenOf(people, parent)) if (!kidIds.includes(c)) kidIds.push(c);
  }
  const order = (c: string) => {
    const p = people[c];
    const other = p.fatherId === id ? p.motherId : p.fatherId;
    const i = other ? spouses.indexOf(other) : -1;
    return i < 0 ? spouses.length : i;
  };
  const sorted = kidIds
    .map((c, i) => ({ c, i }))
    .sort((a, b) => order(a.c) - order(b.c) || a.i - b.i)
    .map((x) => x.c);
  const isCollapsed = collapsed.has(id);
  const children: Unit[] = [];
  // the (−)/(+) shows only when it hides or shows someone (never for children drawn elsewhere)
  let hidden = 0;
  if (isCollapsed) {
    // hidden, but counted as placed so they don't pop up elsewhere as roots
    const hide = (x: string) => {
      if (placed.has(x)) return;
      placed.add(x);
      hidden++;
      for (const s of spousesOf(people, x)) if (!hasParents(people, s)) placed.add(s);
      for (const parent of [x, ...spousesOf(people, x)]) childrenOf(people, parent).forEach(hide);
    };
    sorted.forEach(hide);
  } else {
    for (const c of sorted)
      if (!placed.has(c)) children.push(buildUnit(people, c, placed, collapsed));
  }
  const kidTone: Record<string, number> = {};
  for (const c of sorted) kidTone[c] = order(c);
  const shown = isCollapsed ? hidden > 0 : children.length > 0;
  return {
    main: id,
    spouses,
    portals,
    kidTone,
    children,
    hasChildren: shown,
    collapsed: isCollapsed && shown,
    width: 0,
  };
}

function unitCardsWidth(u: Unit, cardW: number): number {
  const n = 1 + u.spouses.length;
  return n * cardW + (n - 1) * SPOUSE_GAP;
}

function measure(u: Unit, cardW: number): number {
  const kids = u.children.map((c) => measure(c, cardW));
  const kidsWidth = kids.length
    ? kids.reduce((a, b) => a + b, 0) + SIBLING_GAP * (kids.length - 1)
    : 0;
  u.width = Math.max(unitCardsWidth(u, cardW), kidsWidth);
  return u.width;
}

export function layoutTree(
  people: People,
  opts: {
    collapsed?: ReadonlySet<string>;
    rootId?: string;
    cardW?: number;
    /** "đời thứ" by person (familyGenerations), for the row labels */
    generations?: Generations;
    /** room on the left for the labels (the PDF draws them there) */
    gutter?: number;
  } = {},
): TreeLayout {
  // a brother or sister linked directly stands with the others under their parents, when one of
  // them has parents in the family (siblings.ts); no made-up parent is ever drawn
  people = withSiblingLinks(people, false);
  const CARD_W = opts.cardW ?? 150;
  const collapsed = opts.collapsed ?? new Set<string>();
  const placed = new Set<string>();
  const clans = clanIndex(people);
  const units: Unit[] = [];
  let clanRoot: string | undefined;
  const elsewhere = new Set<string>();
  if (opts.rootId && people[opts.rootId]) {
    units.push(buildUnit(people, opts.rootId, placed, collapsed));
    clanRoot = clans.clanOf.get(opts.rootId);
    if (clanRoot) for (const c of linkedClans(people, clanRoot)) elsewhere.add(c);
  } else {
    // one clan at a time: clans joined by marriage to one already drawn are reached through
    // the link on the spouse's card, not drawn beside it; unrelated families still are
    for (const r of findRoots(people)) {
      if (placed.has(r) || elsewhere.has(r)) continue;
      units.push(buildUnit(people, r, placed, collapsed));
      clanRoot ??= r;
      for (const c of linkedClans(people, r)) elsewhere.add(c);
    }
    // anyone still unplaced (e.g. a loop in the data) becomes a root of their own
    for (const id of Object.keys(people)) {
      const clan = clans.clanOf.get(id);
      if (!placed.has(id) && !(clan && elsewhere.has(clan)))
        units.push(buildUnit(people, id, placed, collapsed));
    }
  }

  const nodes: TreeNode[] = [];
  const lines: [number, number][][] = [];
  const marriages: [number, number, number, number][] = [];
  const lineTones: (number | undefined)[] = [];
  const marriageTones: (number | undefined)[] = [];
  const line = (pts: [number, number][], tone?: number) => {
    lines.push(pts);
    lineTones.push(tone);
  };
  let maxDepth = 0;

  const place = (u: Unit, left: number, depth: number) => {
    maxDepth = Math.max(maxDepth, depth);
    const y = MARGIN + depth * (CARD_H + ROW_GAP);
    const cards = unitCardsWidth(u, CARD_W);
    const startX = left + (u.width - cards) / 2;
    const ids = [u.main, ...u.spouses];
    // two or more marriages: each marriage and its children get their own colour
    const toned = u.spouses.length > 1;
    ids.forEach((id, i) => {
      const x = startX + i * (CARD_W + SPOUSE_GAP);
      const portal = u.portals[id];
      nodes.push({
        id,
        x,
        y,
        inLaw: i > 0,
        hasChildren: i === 0 && u.hasChildren,
        collapsed: i === 0 && u.collapsed,
        depth,
        ...(portal ? { portal: { rootId: portal, count: clans.size.get(portal) ?? 0 } } : {}),
        ...(toned && i > 0 ? { tone: i - 1 } : {}),
      });
      if (i > 0) {
        marriages.push([x - SPOUSE_GAP, y + CARD_H / 2, x, y + CARD_H / 2]);
        marriageTones.push(toned ? i - 1 : undefined);
      }
    });
    if (u.children.length === 0) return;
    // children first, so we know where their tops are
    let cx =
      left +
      (u.width -
        (u.children.reduce((a, c) => a + c.width, 0) + SIBLING_GAP * (u.children.length - 1))) /
        2;
    const groups = new Map<number, number[]>();
    for (const c of u.children) {
      place(c, cx, depth + 1);
      const childCards = unitCardsWidth(c, CARD_W);
      const g = toned ? (u.kidTone[c.main] ?? u.spouses.length) : 0;
      groups.set(g, [...(groups.get(g) ?? []), cx + (c.width - childCards) / 2 + CARD_W / 2]);
      cx += c.width + SIBLING_GAP;
    }
    // connector: from under the couple down to a bar, then down to each child. With two or more
    // marriages, each one has its own (from the link between the two parents), in its colour,
    // on a bar a little higher or lower so the bars never run into one another.
    const childY = y + CARD_H + ROW_GAP;
    const order = [...groups.keys()].sort((a, b) => a - b);
    order.forEach((g, k) => {
      const tops = groups.get(g)!;
      const withSpouse = g < u.spouses.length && u.spouses.length > 0;
      const fromX = withSpouse
        ? startX + (g + 1) * (CARD_W + SPOUSE_GAP) - SPOUSE_GAP / 2
        : startX + CARD_W / 2;
      const fromY = withSpouse ? y + CARD_H / 2 : y + CARD_H;
      const barY = y + CARD_H + ROW_GAP / 2 + (k - (order.length - 1) / 2) * 8;
      const tone = toned && withSpouse ? g : undefined;
      line(
        [
          [fromX, fromY],
          [fromX, barY],
        ],
        tone,
      );
      const minX = Math.min(fromX, ...tops);
      const maxX = Math.max(fromX, ...tops);
      if (maxX > minX)
        line(
          [
            [minX, barY],
            [maxX, barY],
          ],
          tone,
        );
      for (const tx of tops)
        line(
          [
            [tx, barY],
            [tx, childY],
          ],
          tone,
        );
    });
  };

  const gutter = opts.gutter ?? 0;
  let left = MARGIN + gutter;
  for (const u of units) {
    measure(u, CARD_W);
    place(u, left, 0);
    left += u.width + SIBLING_GAP * 2;
  }
  // another clan's own tree counts its generations from its own root (Họ Hoàng: đời 1)
  const ownCount = Boolean(opts.rootId) && clanRoot === opts.rootId && clanRoot !== clans.roots[0];
  const generations = generationRows(nodes, maxDepth, ownCount ? undefined : opts.generations);
  return {
    nodes,
    generations,
    gutter,
    lines,
    marriages,
    lineTones,
    marriageTones,
    clanRoot,
    primaryRoot: clans.roots[0],
    otherClans: [...elsewhere],
    width: Math.max(left - SIBLING_GAP * 2 + MARGIN, 2 * MARGIN + CARD_W),
    height: MARGIN * 2 + (maxDepth + 1) * CARD_H + maxDepth * ROW_GAP,
    cardW: CARD_W,
  };
}

function generationRows(
  nodes: TreeNode[],
  maxDepth: number,
  gens: Generations | undefined,
): GenerationRow[] {
  const rows: GenerationRow[] = [];
  for (let depth = 0; depth <= maxDepth; depth++) {
    const row = nodes.filter((n) => n.depth === depth);
    if (row.length === 0) continue;
    // the number most people of the row have (a spouse from elsewhere may be counted apart)
    const tally = new Map<number, number>();
    for (const n of row) {
      const g = gens?.[n.id];
      if (g !== undefined) tally.set(g, (tally.get(g) ?? 0) + 1);
    }
    const best = [...tally].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0]?.[0];
    const prev = rows[rows.length - 1];
    const genNumber = best ?? (prev ? prev.genNumber + 1 : depth + 1);
    const yTop = row[0].y;
    rows.push({
      genNumber,
      yTop,
      yCenter: yTop + CARD_H / 2,
      yBottom: yTop + CARD_H,
      count: row.length,
    });
  }
  return rows;
}

/** Splits a name into at most `maxLines` lines of about `perLine` characters. */
export function wrapName(name: string, perLine = 17, maxLines = 2): string[] {
  // a "word" longer than a line (name typed without spaces) is cut into line-sized pieces
  const words = name
    .trim()
    .split(/\s+/)
    .flatMap((w) =>
      [...w].length <= perLine ? [w] : (w.match(new RegExp(`.{1,${perLine}}`, 'gu')) ?? [w]),
    );
  const out: string[] = [];
  let line = '';
  for (const w of words) {
    if (!line) line = w;
    else if ((line + ' ' + w).length <= perLine) line += ' ' + w;
    else {
      out.push(line);
      line = w;
    }
  }
  if (line) out.push(line);
  if (out.length <= maxLines) return out;
  const kept = out.slice(0, maxLines);
  kept[maxLines - 1] = `${kept[maxLines - 1]}…`;
  return kept;
}

/** Card colour key for a person. */
export function cardKind(p: Person): 'm' | 'f' | 'u' {
  return p.gender;
}
