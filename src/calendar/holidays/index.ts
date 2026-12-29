import { lunarToSolar, type SolarDate } from '../../lib/lunar';

export { traditionalHolidays } from './traditional';
import { COUNTRY_RULES } from './countries';
import { addDays, jd, key } from './rules';
import { traditionalHolidays } from './traditional';
import type { CountryCode, CustomHoliday, Holiday, HolidaySource } from './types';

export * from './types';

const cache = new Map<string, Holiday[]>();

/** One country's holidays in a solar year (rules for the years around it, so spill-overs count). */
export function countryHolidays(country: CountryCode, year: number): Holiday[] {
  const k = `${country}:${year}`;
  let list = cache.get(k);
  if (!list) {
    const seen = new Set<string>();
    list = [year - 1, year, year + 1]
      .flatMap((y) => COUNTRY_RULES[country](y))
      .filter((r) => r.date.year === year)
      .map((r) => ({ ...r, country }))
      .sort(
        (a, b) => jd(a.date) - jd(b.date) || Number(a.kind !== 'tet') - Number(b.kind !== 'tet'),
      )
      // one name per day and country (a Tết day that is also a substitute keeps the first)
      .filter((r) => {
        const id = key(r.date) + r.name.vi;
        if (seen.has(id)) return false;
        seen.add(id);
        return true;
      });
    cache.set(k, list);
  }
  return list;
}

export function customHolidays(list: CustomHoliday[], year: number): Holiday[] {
  const out: Holiday[] = [];
  for (const c of list) {
    const name = { vi: c.name, en: c.name };
    if (c.cal === 's') {
      if (c.y !== undefined && c.y !== year) continue;
      const date = { day: c.d, month: c.m, year };
      // 29/2 every year → 28/2 in other years
      const real = validSolar(date) ? date : { ...date, day: 28 };
      out.push({ date: real, name, country: 'custom', kind: 'public' });
    } else {
      const lunarYears = c.y !== undefined ? [c.y] : [year - 1, year];
      for (const ly of lunarYears) {
        const s =
          lunarToSolar(c.d, c.m, ly, Boolean(c.leap)) ??
          (c.d === 30 ? lunarToSolar(29, c.m, ly, Boolean(c.leap)) : null);
        if (s && s.year === year) out.push({ date: s, name, country: 'custom', kind: 'public' });
      }
    }
  }
  return out;
}

function validSolar(d: SolarDate) {
  const dt = new Date(Date.UTC(d.year, d.month - 1, d.day));
  return dt.getUTCMonth() === d.month - 1;
}

export interface HolidayPrefs {
  country: CountryCode;
  extraCountries: CountryCode[];
  customHolidays: CustomHoliday[];
  /** "Ngày lễ cổ truyền Việt Nam" (default on) */
  traditional?: boolean;
  /** false: "Không hiện ngày lễ quốc gia (chỉ âm lịch & giỗ họ)" */
  national?: boolean;
}

/** Every holiday to show in a year: the main country, the extra ones, the lunar feasts, then
 *  the user's own. A lunar feast a country already gives (Tết in Việt Nam) is listed once. */
export function holidaysInYear(prefs: HolidayPrefs, year: number): Holiday[] {
  const countries =
    prefs.national === false
      ? []
      : [prefs.country, ...prefs.extraCountries.filter((c) => c !== prefs.country)];
  const national = countries.flatMap((c) => countryHolidays(c, year));
  const taken = new Set(national.map((h) => key(h.date) + h.name.vi));
  const trad =
    prefs.traditional === false
      ? []
      : traditionalHolidays(year).filter((h) => !taken.has(key(h.date) + h.name.vi));
  return [...national, ...trad, ...customHolidays(prefs.customHolidays, year)].sort(
    (a, b) => jd(a.date) - jd(b.date),
  );
}

/** A holiday with the same name in several countries, on one line: "🇻🇳 🇺🇸 🇦🇺 Tết Dương lịch". */
export type MergedHoliday = Holiday & { countries: HolidaySource[]; until?: SolarDate };

export function mergeSameName<T extends Holiday & { until?: SolarDate }>(
  list: T[],
): (T & { countries: HolidaySource[] })[] {
  const out: (T & { countries: HolidaySource[] })[] = [];
  const byKey = new Map<string, T & { countries: HolidaySource[] }>();
  for (const h of list) {
    // "New Year's Day" is the same day everywhere; compare the English name too, since a
    // country may word it differently in Vietnamese
    const k = `${key(h.date)}|${h.until ? key(h.until) : ''}|${h.name.en.toLowerCase()}`;
    const hit = byKey.get(k);
    if (hit) {
      if (!hit.countries.includes(h.country)) hit.countries.push(h.country);
      // a day off somewhere wins over a day only marked elsewhere
      if (hit.kind === 'observance' && h.kind !== 'observance') hit.kind = h.kind;
      continue;
    }
    const row = { ...h, countries: [h.country] };
    byKey.set(k, row);
    out.push(row);
  }
  return out;
}

/** day of month → holidays, for one solar month */
export function holidaysByDay(prefs: HolidayPrefs, year: number, month: number) {
  const map = new Map<number, Holiday[]>();
  for (const h of holidaysInYear(prefs, year)) {
    if (h.date.month !== month) continue;
    map.set(h.date.day, [...(map.get(h.date.day) ?? []), h]);
  }
  return map;
}

/** Holidays from `from` (inclusive) over the next `days` days. A Tết break counts once. */
export function upcomingHolidays(
  prefs: HolidayPrefs,
  from: SolarDate,
  days: number,
): (Holiday & { until?: SolarDate })[] {
  const end = jd(from) + days;
  const years = [from.year, addDays(from, days).year].filter((y, i, a) => a.indexOf(y) === i);
  const out: (Holiday & { until?: SolarDate })[] = [];
  for (const h of years.flatMap((y) => holidaysInYear(prefs, y))) {
    if (jd(h.date) < jd(from)) continue;
    // the days of one Tết break (it may have started before today) become one row
    if (h.kind === 'tet' && (h.country === 'VN' || h.country === 'trad')) {
      const last = [...out].reverse().find((x) => x.kind === 'tet' && x.country === h.country);
      if (last && jd(h.date) - jd(last.until ?? last.date) === 1) {
        last.until = h.date;
        continue;
      }
      if (jd(h.date) > end) continue;
      out.push({ ...h, name: h.country === 'VN' ? TET_BREAK : TET });
      continue;
    }
    if (jd(h.date) <= end) out.push(h);
  }
  return out;
}

const TET_BREAK = { vi: 'Nghỉ Tết Nguyên Đán', en: 'Lunar New Year (Tết) break' };
const TET = { vi: 'Tết Nguyên Đán', en: 'Lunar New Year (Tết)' };
