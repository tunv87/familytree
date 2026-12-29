/**
 * Older data often links a child to only one parent: the children of "cụ ông" were added from
 * "cụ bà" and got only `motherId`. Then cụ ông's page shows no children, and xưng hô reaches his
 * grandson through his wife ("cháu nội (bên vợ)").
 *
 * When it is safe, the missing parent is filled in on a COPY of the family, used for display and
 * xưng hô only — nothing is written back to the database (the admin can link it for real in the
 * editor). Safe means: the one known parent A has exactly one spouse B, B has exactly one spouse
 * (A), and B's gender fits the empty slot (a wife is never made a father).
 */
import type { People } from './people';

const cache = new WeakMap<People, People>();

/** Only the spouse ids that point to people who exist (links may be one-sided). */
function spouseMap(people: People): Record<string, Set<string>> {
  const out: Record<string, Set<string>> = {};
  for (const [id, p] of Object.entries(people))
    for (const s of Object.keys(p.spouses ?? {}))
      if (s !== id && people[s]) {
        (out[id] ??= new Set()).add(s);
        (out[s] ??= new Set()).add(id);
      }
  return out;
}

/** The only spouse of `id`, if `id` has exactly one and that spouse has only `id`. */
function soleCouple(sp: Record<string, Set<string>>, id: string): string | null {
  const mine = sp[id];
  if (!mine || mine.size !== 1) return null;
  const [other] = mine;
  const theirs = sp[other];
  return theirs && theirs.size === 1 && theirs.has(id) ? other : null;
}

export function withInferredParents(people: People): People {
  const hit = cache.get(people);
  if (hit) return hit;
  const sp = spouseMap(people);
  let out: People | null = null;
  for (const [id, p] of Object.entries(people)) {
    const hasF = Boolean(p.fatherId && people[p.fatherId]);
    const hasM = Boolean(p.motherId && people[p.motherId]);
    if (hasF === hasM) continue; // both known, or none to start from
    const known = (hasF ? p.fatherId : p.motherId)!;
    const other = soleCouple(sp, known);
    if (!other || other === id) continue;
    const g = people[other].gender;
    if (hasF && g === 'm') continue; // would be a second father
    if (hasM && g === 'f') continue;
    out ??= { ...people };
    out[id] = hasF ? { ...p, motherId: other } : { ...p, fatherId: other };
  }
  const result = out ?? people;
  cache.set(people, result);
  return result;
}
