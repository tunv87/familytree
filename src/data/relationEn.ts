/**
 * The "how they are related" line in English (QA 1.6). What people CALL each other (ông nội,
 * chú, mợ…) stays Vietnamese — those are the words to say — but the description of the
 * relation ("em trai của ba (bên chồng)") is translated: "father's younger brother (husband's
 * side)". Built from the small grammar kinship.ts writes: "<A> của <B>", "(bên …)", "… họ".
 * Anything not recognised is left as it was, so nothing is ever lost.
 */

const SIDE: Record<string, string> = {
  vợ: "wife's side",
  chồng: "husband's side",
  ba: "father's side",
  bố: "father's side",
  má: "mother's side",
  mẹ: "mother's side",
};

/** Whole phrases, longest first where one is a prefix of another. */
const ATOMS: [string, string][] = [
  ['chính bạn', 'yourself'],
  ['bố/mẹ', 'parent'],
  ['ba', 'father'],
  ['bố', 'father'],
  ['má', 'mother'],
  ['mẹ', 'mother'],
  ['ông nội', 'paternal grandfather'],
  ['bà nội', 'paternal grandmother'],
  ['ông ngoại', 'maternal grandfather'],
  ['bà ngoại', 'maternal grandmother'],
  ['ông cố (3 đời trên)', 'great-grandfather'],
  ['bà cố (3 đời trên)', 'great-grandmother'],
  ['ông/bà cố (3 đời trên)', 'great-grandparent'],
  ['4 đời trên', 'great-great-grandparent'],
  ['con trai', 'son'],
  ['con gái', 'daughter'],
  ['con dâu', 'daughter-in-law'],
  ['con rể', 'son-in-law'],
  ['con dâu/rể', 'child-in-law'],
  ['con', 'child'],
  ['cháu nội', "grandchild (son's child)"],
  ['cháu ngoại', "grandchild (daughter's child)"],
  ['cháu ruột', 'nephew / niece'],
  ['cháu họ', "cousin's child"],
  ['cháu dâu', "grandchild's or nephew's wife"],
  ['cháu rể', "grandchild's or niece's husband"],
  ['cháu dâu/rể', 'grandchild-in-law'],
  ['cháu', 'grandchild / nephew / niece'],
  ['chắt (3 đời dưới)', 'great-grandchild'],
  ['chút (4 đời dưới)', 'great-great-grandchild'],
  ['anh ruột', 'older brother'],
  ['chị ruột', 'older sister'],
  ['em trai ruột', 'younger brother'],
  ['em gái ruột', 'younger sister'],
  ['em ruột', 'younger sibling'],
  ['anh họ', 'older male cousin'],
  ['chị họ', 'older female cousin'],
  ['em trai họ', 'younger male cousin'],
  ['em gái họ', 'younger female cousin'],
  ['em họ', 'younger cousin'],
  ['anh rể', "older sister's husband"],
  ['chị dâu', "older brother's wife"],
  ['em rể', "younger sister's husband"],
  ['em dâu', "younger brother's wife"],
  ['em dâu/rể', "younger sibling's spouse"],
  ['anh rể/chị dâu', "older sibling's spouse"],
  ['chồng', 'husband'],
  ['vợ', 'wife'],
  ['vợ/chồng', 'spouse'],
  ['anh', 'older brother'],
  ['chị', 'older sister'],
  ['em trai', 'younger brother'],
  ['em gái', 'younger sister'],
  ['em', 'younger sibling'],
  ['anh/em trai', 'brother'],
  ['chị/em gái', 'sister'],
  ['anh chị em', 'sibling'],
  ['anh/chị hoặc em', 'sibling or cousin'],
  ['ông chú', 'great-uncle'],
  ['ông bác', 'great-uncle'],
  ['ông cậu', 'great-uncle'],
  ['bà cô', 'great-aunt'],
  ['bà dì', 'great-aunt'],
  ['bà bác', 'great-aunt'],
  // Vietnamese address words used inside a description ("vợ của chú")
  ['bác', 'uncle / aunt (bác)'],
  ['chú', 'uncle (chú)'],
  ['cô', 'aunt (cô)'],
  ['dì', 'aunt (dì)'],
  ['cậu', 'uncle (cậu)'],
  ['mợ', 'aunt (mợ)'],
  ['thím', 'aunt (thím)'],
  ['dượng', 'uncle (dượng)'],
  ['ông', 'grandfather'],
  ['bà', 'grandmother'],
  ['cụ', 'great-grandparent (cụ)'],
  ['cụ tổ', 'ancestor (cụ tổ)'],
  ['kỵ', 'great-great-grandparent (kỵ)'],
  ['anh hoặc em ruột', 'brother'],
  ['chị hoặc em ruột', 'sister'],
  ['anh hoặc em họ', 'male cousin'],
  ['chị hoặc em họ', 'female cousin'],
  ['anh hoặc em', 'brother'],
  ['chị hoặc em', 'sister'],
];
/** address words for the row above me: male / female */
const UNCLE: Record<string, 'uncle' | 'aunt' | 'uncle / aunt'> = {
  bác: 'uncle / aunt',
  chú: 'uncle',
  cậu: 'uncle',
  dượng: 'uncle',
  cô: 'aunt',
  dì: 'aunt',
  mợ: 'aunt',
  thím: 'aunt',
};
const DESC: Record<string, string> = {
  cháu: 'grandchild',
  chắt: 'great-grandchild',
  chút: 'great-great-grandchild',
  chít: 'descendant',
};
const ATOM = new Map(ATOMS);

/** "bác/cô" → "uncle / aunt (bác/cô)"; null when these aren't uncle / aunt words */
function uncleWords(t: string): string | null {
  const parts = t.split('/');
  if (parts.length < 2 || !parts.every((p) => UNCLE[p])) return null;
  const en = [...new Set(parts.flatMap((p) => UNCLE[p].split(' / ')))].join(' / ');
  return `${en} (${t})`;
}

function atom(s: string): string {
  const t = s.trim();
  const hit = ATOM.get(t);
  if (hit) return hit;
  const uw = uncleWords(t);
  if (uw) return uw;
  const inLaw = t.match(/^(\S+) (dâu|rể)$/);
  if (inLaw && DESC[inLaw[1]])
    return `${DESC[inLaw[1]]}'s ${inLaw[2] === 'dâu' ? 'wife' : 'husband'}`;
  // "chú họ", "cô họ": a cousin of a parent
  const ho = t.match(/^(\S+) họ$/);
  if (ho && (UNCLE[ho[1]] || uncleWords(ho[1])))
    return `${uncleWords(ho[1]) ?? ATOM.get(ho[1])}, a cousin of a parent`;
  // "anh (cùng bố hoặc cùng mẹ)": half-siblings
  const half = t.match(/^(.+) \(cùng bố hoặc cùng mẹ\)$/);
  if (half) return `half-${atom(half[1])}`;
  // "ông bác/chú", "bà cô": a brother / sister of a grandparent
  const great = t.match(/^(ông|bà) (\S+)$/);
  if (great) return great[1] === 'ông' ? 'great-uncle' : 'great-aunt';
  const up = t.match(/^(\d+) đời trên$/);
  if (up) return `ancestor ${up[1]} generations up`;
  const down = t.match(/^\S+ \((\d+) đời dưới\)$/);
  if (down) return `descendant ${down[1]} generations down`;
  return t;
}

/** "em trai của ba (bên chồng)" → "father's younger brother (husband's side)". */
export function relationEn(vi: string): string {
  let s = vi.trim();
  // "thông gia (ba của con dâu)": the parents of a married couple (Phase 5)
  const tg = s.match(/^thông gia \((.+)\)$/);
  if (tg) return `co-parent-in-law (${relationEn(tg[1])})`;
  let side = '';
  // "cô họ (bên ba) (bên vợ)": peel every "(bên …)" off the end
  for (
    let m = s.match(/^(.*) \(bên (\S+)\)$/);
    m && SIDE[m[2]];
    m = s.match(/^(.*) \(bên (\S+)\)$/)
  ) {
    s = m[1];
    side = ` (${SIDE[m[2]]})${side}`;
  }
  // "A của B của C" → "C's B's A"
  const parts = s.split(' của ');
  const en = parts
    .reverse()
    .map((p, i) => (i < parts.length - 1 ? `${atom(p)}'s` : atom(p)))
    .join(' ');
  return en + side;
}
