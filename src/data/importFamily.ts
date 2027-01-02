/**
 * "Nhập từ file": adds the people of a backup file (the app's own "Tải file sao lưu" format)
 * to the open family. Nothing that is already in the family is overwritten:
 * - a person of the file that the admin links to someone already in the family ("nối") only
 *   fills that person's empty fields and adds missing parent / spouse / sibling links;
 * - where both have a value and they differ, the family's value is kept and the difference is
 *   listed (`conflicts`) so the admin sees it before importing;
 * - everyone else comes in as a new person with a new id (the rules only take 8–24 letters).
 */
import { normalize, type People, type Updates } from './people';
import { NO_NAME, sanitizeFamily } from './sanitize';
import type { FamilyDate, Person } from './types';

export interface ParsedBackup {
  name: string;
  people: People;
}

export type ParseError = 'not-json' | 'not-backup' | 'empty';

/** Reads a backup file's text; only files made by "Tải file sao lưu" (format 1) are taken. */
export function parseBackup(text: string): ParsedBackup | ParseError {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return 'not-json';
  }
  if (typeof raw !== 'object' || raw === null) return 'not-backup';
  const r = raw as Record<string, unknown>;
  if (r.app !== 'giaphagiadinh.com' || r.format !== 1) return 'not-backup';
  const fam = sanitizeFamily({ meta: r.meta, admins: {}, people: r.people });
  const people = fam?.people ?? {};
  if (Object.keys(people).length === 0) return 'empty';
  return { name: fam!.meta.name, people };
}

/** Names that say nothing about who it is: never matched on their own. */
const UNNAMED = new Set(['khong ten', 'vo danh', normalize(NO_NAME)]);

const key = (p: Person) => normalize(p.name);

/**
 * Suggested links: a person of the file whose name (diacritics ignored) belongs to exactly one
 * person of the family, and no one else in the file has that name. Only a suggestion: the admin
 * confirms or changes each one.
 */
export function suggestMatches(existing: People, incoming: People): Record<string, string> {
  const byName = (people: People) => {
    const m = new Map<string, string[]>();
    for (const [id, p] of Object.entries(people)) {
      const k = key(p);
      if (!k || UNNAMED.has(k)) continue;
      m.set(k, [...(m.get(k) ?? []), id]);
    }
    return m;
  };
  const ours = byName(existing);
  const theirs = byName(incoming);
  const out: Record<string, string> = {};
  for (const [k, ids] of theirs) {
    const hit = ours.get(k);
    if (ids.length === 1 && hit?.length === 1) out[ids[0]] = hit[0];
  }
  return out;
}

export interface ImportConflict {
  /** id in the family (the person who is kept as is) */
  id: string;
  field: 'birth' | 'death' | 'gender' | 'place' | 'note' | 'fatherId' | 'motherId' | 'order';
  ours: unknown;
  theirs: unknown;
}

export interface ImportPlan {
  updates: Updates;
  added: string[];
  merged: string[];
  conflicts: ImportConflict[];
}

const sameDate = (a?: FamilyDate, b?: FamilyDate) =>
  JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/**
 * The one multi-path write that brings the file in. `links` maps a person of the file to the
 * family member they are (chosen by the admin); `newId` mints ids for everyone else.
 */
export function planImport(
  existing: People,
  incoming: People,
  links: Record<string, string>,
  newId: () => string,
  now: number,
): ImportPlan {
  const idMap: Record<string, string> = {};
  const merged: string[] = [];
  const added: string[] = [];
  const taken = new Set(Object.keys(existing));
  for (const id of Object.keys(incoming)) {
    const to = links[id];
    if (to && existing[to]) {
      idMap[id] = to;
      merged.push(to);
    } else {
      let n = newId();
      while (taken.has(n)) n = newId();
      taken.add(n);
      idMap[id] = n;
      added.push(n);
    }
  }
  const map = (id?: string) => (id && idMap[id] ? idMap[id] : undefined);
  const mapSet = (s?: Record<string, true>) => {
    const out: Record<string, true> = {};
    for (const k of Object.keys(s ?? {})) {
      const m = map(k);
      if (m) out[m] = true;
    }
    return out;
  };

  const u: Updates = {};
  const conflicts: ImportConflict[] = [];
  const isNew = new Set(added);

  for (const [fid, p] of Object.entries(incoming)) {
    const id = idMap[fid];
    const spouses = mapSet(p.spouses);
    const siblings = mapSet(p.siblings);
    delete spouses[id];
    delete siblings[id];
    if (isNew.has(id)) {
      const np: Person = { name: p.name, gender: p.gender };
      if (p.deceased) np.deceased = true;
      if (p.birth) np.birth = p.birth;
      if (p.death) np.death = p.death;
      if (map(p.fatherId)) np.fatherId = map(p.fatherId);
      if (map(p.motherId)) np.motherId = map(p.motherId);
      if (Object.keys(spouses).length) np.spouses = spouses;
      if (Object.keys(siblings).length) np.siblings = siblings;
      if (p.order !== undefined) np.order = p.order;
      if (p.note) np.note = p.note;
      if (p.place) np.place = p.place;
      np.updatedAt = now;
      u[`people/${id}`] = np;
    } else {
      const o = existing[id];
      const path = (f: string) => `people/${id}/${f}`;
      const fill = <K extends ImportConflict['field']>(f: K, theirs: unknown, same: boolean) => {
        if (theirs === undefined || theirs === '' || theirs === null) return;
        const ours = (o as unknown as Record<string, unknown>)[f];
        if (ours === undefined || ours === '') u[path(f)] = theirs;
        else if (!same) conflicts.push({ id, field: f, ours, theirs });
      };
      fill('birth', p.birth, sameDate(o.birth, p.birth));
      fill('death', p.death, sameDate(o.death, p.death));
      fill('place', p.place, o.place === p.place);
      fill('note', p.note, o.note === p.note);
      fill('order', p.order, o.order === p.order);
      fill('fatherId', map(p.fatherId), o.fatherId === map(p.fatherId));
      fill('motherId', map(p.motherId), o.motherId === map(p.motherId));
      if (o.gender === 'u' && p.gender !== 'u') u[path('gender')] = p.gender;
      else if (p.gender !== 'u' && o.gender !== p.gender)
        conflicts.push({ id, field: 'gender', ours: o.gender, theirs: p.gender });
      if (p.deceased && !o.deceased) u[path('deceased')] = true;
      for (const s of Object.keys(spouses))
        if (!o.spouses?.[s]) u[`people/${id}/spouses/${s}`] = true;
      for (const s of Object.keys(siblings))
        if (!o.siblings?.[s]) u[`people/${id}/siblings/${s}`] = true;
      if (Object.keys(u).some((k) => k.startsWith(`people/${id}/`))) u[path('updatedAt')] = now;
    }
  }

  // a new person married to (or sibling of) someone already here: link both sides
  for (const id of added) {
    const np = u[`people/${id}`] as Person;
    for (const s of Object.keys(np.spouses ?? {}))
      if (existing[s] && !existing[s].spouses?.[id]) u[`people/${s}/spouses/${id}`] = true;
    for (const s of Object.keys(np.siblings ?? {}))
      if (existing[s] && !existing[s].siblings?.[id]) u[`people/${s}/siblings/${id}`] = true;
  }

  return { updates: u, added, merged, conflicts };
}
