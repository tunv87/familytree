/**
 * Ngày lễ cổ truyền Việt Nam: the lunar feasts families keep wherever they live (QA 3.3).
 * A layer of its own, on by default and independent of the country chosen, so a family in
 * the US or Australia still sees Tết, Rằm tháng Giêng or Trung Thu on the calendar.
 * Only mùng 1–3 Tết are painted red; the others are named, not marked as days off.
 */
import { h, lunarInYear, type Rule } from './rules';
import type { Holiday, Name } from './types';

/** Việt Nam's time zone: the lunar calendar as Vietnam counts it */
const VN_TZ = 7;

const FEASTS: { d: number; m: number; name: Name; tet?: boolean }[] = [
  { d: 23, m: 12, name: { vi: 'Ông Công Ông Táo (23 tháng Chạp)', en: 'Kitchen Gods’ Day' } },
  {
    d: 1,
    m: 1,
    name: { vi: 'Tết Nguyên Đán (mùng 1)', en: 'Lunar New Year (Tết), day 1' },
    tet: true,
  },
  {
    d: 2,
    m: 1,
    name: { vi: 'Tết Nguyên Đán (mùng 2)', en: 'Lunar New Year (Tết), day 2' },
    tet: true,
  },
  {
    d: 3,
    m: 1,
    name: { vi: 'Tết Nguyên Đán (mùng 3)', en: 'Lunar New Year (Tết), day 3' },
    tet: true,
  },
  { d: 15, m: 1, name: { vi: 'Rằm tháng Giêng (Tết Nguyên Tiêu)', en: 'Lantern Festival' } },
  { d: 3, m: 3, name: { vi: 'Tết Hàn Thực', en: 'Cold Food Festival' } },
  { d: 15, m: 4, name: { vi: 'Lễ Phật Đản', en: 'Buddha’s Birthday' } },
  { d: 5, m: 5, name: { vi: 'Tết Đoan Ngọ', en: 'Double Fifth Festival' } },
  { d: 15, m: 7, name: { vi: 'Lễ Vu Lan', en: 'Vu Lan (Ghost Festival)' } },
  { d: 15, m: 8, name: { vi: 'Tết Trung Thu', en: 'Mid-Autumn Festival' } },
];

export function traditionalHolidays(year: number): Holiday[] {
  const out: Rule[] = [];
  for (const f of FEASTS)
    for (const date of lunarInYear(f.d, f.m, year, VN_TZ))
      out.push(h(date, f.name, { kind: f.tet ? 'tet' : 'observance' }));
  return out.map((r) => ({ ...r, country: 'trad' as const }));
}
