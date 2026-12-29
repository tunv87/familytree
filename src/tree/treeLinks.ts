/**
 * Where a person can be seen on the tree, now that the tree shows one dòng họ at a time
 * (QA 2.2): the main tree, their own clan's tree, and the clan of a husband / wife who came
 * from another clan of the file.
 */
import { spousesOf, type People } from '../data/people';
import { withSiblingLinks } from '../data/siblings';
import { clanIndex } from './clans';
import { layoutTree } from './layout';

export interface TreeLinks {
  /** the person is on the main tree (otherwise `onTree` opens their own clan's tree) */
  onMain: boolean;
  onTree: string;
  /** the file has more than one clan */
  manyClans: boolean;
  /** a spouse from another clan: open that clan, centred on them */
  spouseClans: { spouseId: string; gender: 'm' | 'f' | 'u'; url: string }[];
}

const mainCache = new WeakMap<People, Set<string>>();

function mainIds(people: People): Set<string> {
  let ids = mainCache.get(people);
  if (!ids) {
    ids = new Set(layoutTree(people).nodes.map((n) => n.id));
    mainCache.set(people, ids);
  }
  return ids;
}

/** `/tree?…` for a clan: the main one needs no root; another one remembers where we came from. */
export function clanUrl(people: People, root: string, focus: string, from?: string): string {
  const clans = clanIndex(withSiblingLinks(people, false));
  const q = new URLSearchParams();
  if (root !== clans.roots[0]) {
    q.set('root', root);
    if (from && from !== root) q.set('from', from);
  }
  q.set('focus', focus);
  return `/tree?${q}`;
}

export function treeLinks(people: People, id: string): TreeLinks {
  const clans = clanIndex(withSiblingLinks(people, false));
  const own = clans.clanOf.get(id);
  const onMain = mainIds(people).has(id);
  const onTree = onMain || !own ? `/tree?focus=${id}` : clanUrl(people, own, id, clans.roots[0]);
  const spouseClans = spousesOf(people, id)
    .map((s) => ({ s, clan: clans.clanOf.get(s) }))
    .filter((x): x is { s: string; clan: string } => Boolean(x.clan) && x.clan !== own)
    .map(({ s, clan }) => ({
      spouseId: s,
      gender: people[s].gender,
      url: clanUrl(people, clan, s, own),
    }));
  return { onMain, onTree, manyClans: clans.roots.length > 1, spouseClans };
}
