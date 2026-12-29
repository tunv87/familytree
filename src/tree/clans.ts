/**
 * Dòng họ (clans) in one family file. A family tree often holds the husband's clan and, for
 * a wife whose parents were also entered, her own clan ("họ nhà ngoại"). Each clan starts
 * from a root (findRoots); everyone belongs to the clan of their father's line, and a spouse
 * with no parents in the file belongs to the clan they married into.
 *
 * The tree draws one clan at a time: a wife from another clan stands beside her husband with
 * a link ("↗ Họ nhà ngoại (7)") that opens her clan, instead of being drawn twice or far away.
 */
import { linkIndex, type LinkIndex, type People } from '../data/people';
import { isVirtual } from '../data/siblings';

/** People drawn as roots: no parents recorded and not married into a blood line.
 *  The first one is the main line (the biggest), which is also generation `top`. */
export function findRoots(people: People, index: LinkIndex = linkIndex(people)): string[] {
  const hasParent = (id: string) => {
    const p = people[id];
    return Boolean((p.fatherId && people[p.fatherId]) || (p.motherId && people[p.motherId]));
  };
  const spouses = (id: string) => index.spouses[id] ?? [];
  const isInLaw = (id: string) => !hasParent(id) && spouses(id).some(hasParent);
  const roots = Object.keys(people).filter((id) => !hasParent(id) && !isInLaw(id));
  const size = new Map(roots.map((id) => [id, descendantsCount(index, id)]));
  // the main line (drawn first) is the biggest one; husband before wife for founding couples
  roots.sort(
    (a, b) =>
      size.get(b)! - size.get(a)! ||
      (people[a].gender === 'm' ? 0 : 1) - (people[b].gender === 'm' ? 0 : 1) ||
      a.localeCompare(b),
  );
  // a founding couple has two parentless spouses: keep one (the husband) as the root
  const chosen: string[] = [];
  const taken = new Set<string>();
  for (const id of roots) {
    if (taken.has(id)) continue;
    chosen.push(id);
    taken.add(id);
    for (const s of spouses(id)) taken.add(s);
  }
  return chosen;
}

/** Children, grandchildren… of a person and their spouses (each counted once). */
function descendantsCount(index: LinkIndex, id: string): number {
  const seen = new Set([id]);
  const stack = [id];
  let n = 0;
  while (stack.length) {
    const x = stack.pop()!;
    for (const parent of [x, ...(index.spouses[x] ?? [])])
      for (const c of index.children[parent] ?? [])
        if (!seen.has(c)) {
          seen.add(c);
          n++;
          stack.push(c);
        }
  }
  return n;
}

export function countDescendants(people: People, id: string): number {
  return descendantsCount(linkIndex(people), id);
}

export interface ClanIndex {
  /** clan roots, the main line first (same order as findRoots) */
  roots: string[];
  /** root of the clan each person belongs to (missing only inside a loop in the data) */
  clanOf: Map<string, string>;
  /** people per clan, its own members only (not the wives' children counted elsewhere) */
  size: Map<string, number>;
  /** clans joined by a marriage between two people who both have parents in the file */
  links: Map<string, Set<string>>;
}

const cache = new WeakMap<People, ClanIndex>();

export function clanIndex(people: People): ClanIndex {
  const hit = cache.get(people);
  if (hit) return hit;
  const index = linkIndex(people);
  const roots = findRoots(people, index);
  const parentOf = (id: string) => {
    const p = people[id];
    if (p?.fatherId && people[p.fatherId]) return p.fatherId;
    if (p?.motherId && people[p.motherId]) return p.motherId;
    return undefined;
  };
  const rootOf = new Map<string, string>();
  for (const r of roots) {
    rootOf.set(r, r);
    for (const s of index.spouses[r] ?? []) if (!parentOf(s) && !rootOf.has(s)) rootOf.set(s, r);
  }
  const clanOf = new Map<string, string>();
  const resolve = (id: string, seen: Set<string>): string | undefined => {
    if (clanOf.has(id)) return clanOf.get(id);
    if (seen.has(id)) return undefined; // a loop in the data
    seen.add(id);
    // up the father's line (the mother's when no father is recorded) to the oldest ancestor
    let top = id;
    const up = new Set([id]);
    for (let par = parentOf(top); par && !up.has(par); par = parentOf(top)) {
      up.add(par);
      top = par;
    }
    let clan = rootOf.get(top);
    if (!clan) {
      // the oldest ancestor married in: their clan is their spouse's
      const spouse = (index.spouses[top] ?? []).find((s) => s !== top && parentOf(s));
      if (spouse) clan = resolve(spouse, seen);
    }
    if (clan) clanOf.set(id, clan);
    return clan;
  };
  for (const id of Object.keys(people)) resolve(id, new Set());
  const size = new Map<string, number>();
  for (const c of clanOf.values()) size.set(c, (size.get(c) ?? 0) + 1);
  const links = new Map<string, Set<string>>();
  for (const [a, spouses] of Object.entries(index.spouses))
    for (const b of spouses) {
      const ca = clanOf.get(a);
      const cb = clanOf.get(b);
      if (!ca || !cb || ca === cb) continue;
      if (!links.has(ca)) links.set(ca, new Set());
      links.get(ca)!.add(cb);
    }
  const out = { roots, clanOf, size, links };
  cache.set(people, out);
  return out;
}

/** The clan root of a person (the person themself when the data has a loop). */
export function clanOf(people: People, id: string): string {
  return clanIndex(people).clanOf.get(id) ?? id;
}

/** Clans reachable by marriage from `root` (not counting `root`). */
export function linkedClans(people: People, root: string): string[] {
  const { links } = clanIndex(people);
  const seen = new Set([root]);
  const queue = [root];
  while (queue.length)
    for (const c of links.get(queue.shift()!) ?? [])
      if (!seen.has(c)) {
        seen.add(c);
        queue.push(c);
      }
  seen.delete(root);
  return [...seen];
}

/** "Họ Hoàng": the clan's name, from the family name of its root. */
export function clanName(people: People, root: string): string {
  const name = people[root]?.name.trim() ?? '';
  return name.split(/\s+/)[0] ?? name;
}

/**
 * Two clans with the same surname (a Nguyễn woman married into a Nguyễn family) can't be told
 * apart by "Họ Nguyễn": name such a clan by its eldest, "Nhánh ông Nguyễn Quang Liệu" (Phase 5).
 */
export function sameSurnameAsAnother(people: People, root: string, roots: string[]): boolean {
  const name = clanName(people, root).toLocaleLowerCase('vi');
  return roots.some((r) => r !== root && clanName(people, r).toLocaleLowerCase('vi') === name);
}

/**
 * People who belong neither to the main clan nor to a clan married into it: someone added and
 * not yet linked to anyone, or a little family of their own. The main tree shows them off to
 * the side where nobody looks, so the tree page lists them (Phase 5, 7a). Oldest first.
 */
export function unattached(people: People): string[] {
  const { roots, clanOf } = clanIndex(people);
  const main = roots[0];
  if (!main) return [];
  const ok = new Set([main, ...linkedClans(people, main)]);
  return Object.keys(people)
    .filter((id) => !isVirtual(id) && !ok.has(clanOf.get(id) ?? id))
    .sort((a, b) => (people[a].birth?.y ?? 9999) - (people[b].birth?.y ?? 9999));
}
