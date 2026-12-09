/** Small date helpers the country rules are built from. */
import { jdFromDate, jdToDate, lunarToSolar, type SolarDate } from '../../lib/lunar';
import type { Holiday, Name } from './types';

export const sd = (day: number, month: number, year: number): SolarDate => ({ day, month, year });
export const jd = (d: SolarDate) => jdFromDate(d.day, d.month, d.year);
export const addDays = (d: SolarDate, n: number) => jdToDate(jd(d) + n);
export const key = (d: SolarDate) => `${d.year}-${d.month}-${d.day}`;

/** 0 = Sunday … 6 = Saturday */
export const dow = (d: SolarDate) => (jd(d) + 1) % 7;
export const isWeekend = (d: SolarDate) => dow(d) === 0 || dow(d) === 6;

/**
 * The n-th given weekday of a month (n = 1…5), or the last one with n = -1.
 * weekday: 0 = Sunday … 6 = Saturday.
 */
export function nthWeekday(year: number, month: number, weekday: number, n: number): SolarDate {
  if (n > 0) {
    const first = sd(1, month, year);
    const shift = (weekday - dow(first) + 7) % 7;
    return addDays(first, shift + (n - 1) * 7);
  }
  const last = addDays(sd(1, month === 12 ? 1 : month + 1, month === 12 ? year + 1 : year), -1);
  return addDays(last, -((dow(last) - weekday + 7) % 7));
}

/** Monday before the given date (Victoria Day: Monday before 25 May). */
export function weekdayBefore(d: SolarDate, weekday: number): SolarDate {
  const back = (dow(d) - weekday + 7) % 7 || 7;
  return addDays(d, -back);
}

/** Western Easter Sunday (anonymous Gregorian algorithm). */
export function easter(year: number): SolarDate {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return sd(day, month, year);
}

/**
 * Solar date of a lunar date in a given time zone (UTC+7 Việt Nam, +8 Taiwan, +9 Korea):
 * the countries occasionally start a lunar month on different days.
 */
export function lunar(day: number, month: number, lunarYear: number, tz: number) {
  return lunarToSolar(day, month, lunarYear, false, tz);
}

/** Last day of the lunar year before `lunarYear` (Lunar New Year's Eve: the 29th or 30th). */
export function lunarNewYearEve(lunarYear: number, tz: number): SolarDate {
  return addDays(lunarToSolar(1, 1, lunarYear, false, tz)!, -1);
}

/** Lunar dates whose solar date falls in `year` (a lunar date can land in Jan or Dec). */
export function lunarInYear(day: number, month: number, year: number, tz: number): SolarDate[] {
  return [year - 1, year, year + 1]
    .map((ly) => lunar(day, month, ly, tz))
    .filter((d): d is SolarDate => d !== null && d.year === year);
}

export function h(
  date: SolarDate,
  name: Name,
  extra: Partial<Pick<Holiday, 'kind' | 'substitute'>> = {},
): Omit<Holiday, 'country'> {
  return { date, name, kind: 'public', ...extra };
}

export type Rule = Omit<Holiday, 'country'>;

/**
 * Adds substitute days off for holidays on a weekend, as `pick` decides
 * (returns the substitute date or null). Substitutes skip other holidays and earlier substitutes.
 */
export function withSubstitutes(
  list: Rule[],
  pick: (r: Rule, taken: Set<string>) => SolarDate | null,
  name: (r: Rule) => Name = (r) => ({
    vi: `Nghỉ bù ${r.name.vi}`,
    en: `${r.name.en} (observed)`,
  }),
): Rule[] {
  const taken = new Set(list.map((r) => key(r.date)));
  const out = [...list];
  for (const r of list) {
    const s = pick(r, taken);
    if (s) {
      taken.add(key(s));
      out.push({ date: s, name: name(r), kind: r.kind, substitute: true });
    }
  }
  return out;
}

/** The next day (from d + 1) that is not a weekend and not taken. */
export function nextFreeWeekday(d: SolarDate, taken: Set<string>): SolarDate {
  let x = addDays(d, 1);
  while (isWeekend(x) || taken.has(key(x))) x = addDays(x, 1);
  return x;
}
