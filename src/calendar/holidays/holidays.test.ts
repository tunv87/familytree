import { describe, expect, it } from 'vitest';
import {
  COUNTRIES,
  countryHolidays,
  customHolidays,
  holidaysInYear,
  mergeSameName,
  upcomingHolidays,
  type CountryCode,
} from '.';
import { easter } from './rules';

const days = (c: CountryCode, y: number, filter?: (n: string) => boolean) =>
  countryHolidays(c, y)
    .filter((h) => !filter || filter(h.name.en))
    .map((h) => `${h.date.day}/${h.date.month}`);
const has = (c: CountryCode, y: number, d: string, name: RegExp) =>
  countryHolidays(c, y).some((h) => `${h.date.day}/${h.date.month}` === d && name.test(h.name.en));

describe('HOL-01 rule helpers', () => {
  it('Easter Sunday', () => {
    expect(easter(2026)).toEqual({ day: 5, month: 4, year: 2026 });
    expect(easter(2027)).toEqual({ day: 28, month: 3, year: 2027 });
    expect(easter(2030)).toEqual({ day: 21, month: 4, year: 2030 });
  });

  it('every country gives holidays for 2020–2040, all inside the asked year', () => {
    for (const c of COUNTRIES)
      for (let y = 2020; y <= 2040; y++) {
        const list = countryHolidays(c, y);
        expect(list.length).toBeGreaterThan(6);
        expect(list.every((h) => h.date.year === y)).toBe(true);
      }
  });
});

describe('HOL-02 Việt Nam', () => {
  it('official Tết breaks are one red block', () => {
    const tet26 = countryHolidays('VN', 2026).filter((h) => h.kind === 'tet');
    expect(tet26.map((h) => h.date.day)).toEqual([14, 15, 16, 17, 18, 19, 20, 21, 22]);
    expect(tet26.every((h) => h.date.month === 2)).toBe(true);
    const tet27 = countryHolidays('VN', 2027).filter((h) => h.kind === 'tet');
    expect(tet27.map((h) => h.date.day)).toEqual([4, 5, 6, 7, 8, 9, 10]);
    expect(tet27.find((h) => h.date.day === 6)!.name.vi).toBe('Tết Nguyên Đán (mùng 1)');
  });

  it('fixed and lunar holidays', () => {
    expect(has('VN', 2026, '26/4', /Hung Kings/)).toBe(true);
    expect(has('VN', 2026, '27/4', /Hung Kings/)).toBe(true); // nghỉ bù
    expect(has('VN', 2027, '16/4', /Hung Kings/)).toBe(true);
    expect(has('VN', 2026, '1/9', /National Day/)).toBe(true);
    expect(has('VN', 2027, '3/9', /National Day/)).toBe(true);
    expect(has('VN', 2027, '3/5', /Labour/)).toBe(true);
  });

  it('new holidays: Culture Day from 2026, Martyrs’ Day from 2027', () => {
    expect(has('VN', 2025, '24/11', /Culture/)).toBe(false);
    expect(has('VN', 2026, '24/11', /Culture/)).toBe(true);
    expect(has('VN', 2026, '27/7', /Martyrs/)).toBe(false);
    expect(has('VN', 2027, '27/7', /Martyrs/)).toBe(true);
  });

  it('years not announced yet: eve + mùng 1–4, weekend days made up after', () => {
    // Tết Mậu Thân: mùng 1 = Wed 26/1/2028, eve Tue 25/1 … Sat 29/1 → made up Mon 31/1
    const tet = countryHolidays('VN', 2028).filter((h) => h.kind === 'tet');
    expect(tet.map((h) => h.date.day)).toEqual([25, 26, 27, 28, 29, 30, 31]);
    // 2/9/2029 is a Sunday → 3/9 given with it, and 2/9 made up on Tue 4/9
    expect(has('VN', 2029, '3/9', /National Day/)).toBe(true);
    expect(has('VN', 2029, '4/9', /National Day/)).toBe(true);
  });
});

describe('HOL-03 United States', () => {
  it('Monday holidays and Thanksgiving 2026', () => {
    expect(has('US', 2026, '19/1', /Luther King/)).toBe(true);
    expect(has('US', 2026, '16/2', /Presidents/)).toBe(true);
    expect(has('US', 2026, '25/5', /Memorial/)).toBe(true);
    expect(has('US', 2026, '7/9', /Labor/)).toBe(true);
    expect(has('US', 2026, '26/11', /Thanksgiving/)).toBe(true);
  });

  it('observed days: Saturday → Friday, Sunday → Monday, across the year end', () => {
    expect(has('US', 2026, '3/7', /Independence.*observed/)).toBe(true);
    expect(has('US', 2027, '24/12', /Christmas.*observed/)).toBe(true);
    // 1/1/2028 is a Saturday: observed on Friday 31/12/2027
    expect(has('US', 2027, '31/12', /New Year.*observed/)).toBe(true);
  });
});

describe('HOL-04 Japan, Korea, Taiwan', () => {
  it('Japan 2026: equinoxes, Silver Week, Golden Week substitute', () => {
    expect(has('JP', 2026, '20/3', /Vernal/)).toBe(true);
    expect(has('JP', 2026, '23/9', /Autumnal/)).toBe(true);
    expect(has('JP', 2026, '22/9', /Citizens/)).toBe(true);
    expect(has('JP', 2026, '6/5', /Substitute/)).toBe(true);
  });

  it('Korea 2026: Seollal, Chuseok (UTC+9), substitutes', () => {
    expect(days('KR', 2026, (n) => /Seollal/.test(n))).toEqual(['16/2', '17/2', '18/2']);
    expect(days('KR', 2026, (n) => /^Chuseok$/.test(n))).toEqual(['24/9', '25/9', '26/9']);
    expect(has('KR', 2026, '25/5', /Substitute.*Buddha/)).toBe(true);
    expect(has('KR', 2026, '17/8', /Substitute.*Liberation/)).toBe(true);
    expect(has('KR', 2026, '5/10', /Substitute.*Foundation/)).toBe(true);
  });

  it('Taiwan 2026: Lunar New Year with the extra day, Qingming', () => {
    expect(has('TW', 2026, '15/2', /Lunar New Year/)).toBe(true);
    expect(has('TW', 2026, '16/2', /Lunar New Year/)).toBe(true);
    expect(has('TW', 2026, '5/4', /Tomb/)).toBe(true);
    expect(has('TW', 2027, '5/4', /Tomb/)).toBe(true);
  });
});

describe('HOL-05 Europe, Australia, Canada, Russia', () => {
  it('Easter-based and Monday holidays', () => {
    expect(has('GB', 2026, '3/4', /Good Friday/)).toBe(true);
    expect(has('GB', 2026, '4/5', /Early May/)).toBe(true);
    expect(has('GB', 2026, '31/8', /Summer/)).toBe(true);
    expect(has('GB', 2026, '28/12', /Boxing.*observed/)).toBe(true);
    expect(has('DE', 2026, '14/5', /Ascension/)).toBe(true);
    expect(has('FR', 2026, '25/5', /Whit/)).toBe(true);
    expect(has('CA', 2026, '18/5', /Victoria/)).toBe(true);
    expect(has('AU', 2026, '8/6', /King/)).toBe(true);
    expect(has('CZ', 2026, '17/11', /Freedom/)).toBe(true);
    expect(has('RU', 2026, '9/5', /Victory/)).toBe(true);
  });
});

describe('HOL-06 combining and custom holidays', () => {
  const prefs = { country: 'VN' as const, extraCountries: ['US' as const], customHolidays: [] };

  it('main country plus the extra ones, in date order', () => {
    const feb = holidaysInYear(prefs, 2027).filter((h) => h.date.month === 2);
    expect(feb.some((h) => h.country === 'VN' && h.kind === 'tet')).toBe(true);
    expect(feb.some((h) => h.country === 'US' && h.date.day === 15)).toBe(true);
  });

  it('custom holidays: lunar every year, solar once, 29/2', () => {
    const list = customHolidays(
      [
        { id: 'a', name: 'Họp họ', cal: 'l', d: 15, m: 7 },
        { id: 'b', name: 'Cưới', cal: 's', d: 10, m: 10, y: 2027 },
        { id: 'c', name: 'Nhuận', cal: 's', d: 29, m: 2 },
      ],
      2026,
    );
    expect(list.map((h) => `${h.name.vi} ${h.date.day}/${h.date.month}`)).toEqual([
      'Họp họ 27/8',
      'Nhuận 28/2',
    ]);
  });

  it('upcoming: a Tết break is one row with its last day', () => {
    const up = upcomingHolidays(prefs, { day: 1, month: 2, year: 2027 }, 30);
    const tet = up.filter((h) => h.kind === 'tet');
    expect(tet).toHaveLength(1);
    expect(tet[0].date).toEqual({ day: 4, month: 2, year: 2027 });
    expect(tet[0].until).toEqual({ day: 10, month: 2, year: 2027 });
  });
});

describe('QA 3.3 lunar feasts, observances and merged rows', () => {
  const base = { country: 'US' as const, extraCountries: [], customHolidays: [] };
  const on = <T extends { date: { day: number; month: number } }>(list: T[], d: string) =>
    list.filter((h) => `${h.date.day}/${h.date.month}` === d);

  it('Tết is named on mùng 1–3 even when the US is chosen', () => {
    const y27 = holidaysInYear(base, 2027);
    // Tết Đinh Mùi: mùng 1 = 6/2/2027
    expect(on(y27, '6/2').map((h) => h.name.vi)).toContain('Tết Nguyên Đán (mùng 1)');
    expect(on(y27, '6/2')[0].kind).toBe('tet');
    expect(on(y27, '8/2').map((h) => h.name.vi)).toContain('Tết Nguyên Đán (mùng 3)');
    // the rest of the feasts, lunar dates as Việt Nam counts them
    const names = y27.filter((h) => h.country === 'trad').map((h) => h.name.vi);
    for (const n of [
      'Rằm tháng Giêng',
      'Tết Hàn Thực',
      'Lễ Phật Đản',
      'Tết Đoan Ngọ',
      'Lễ Vu Lan',
      'Tết Trung Thu',
      'Ông Công',
    ])
      expect(names.some((x) => x.startsWith(n))).toBe(true);
    // Trung Thu 2027 = 15/8 âm = 15/9/2027, named but not a day off
    const tt = on(y27, '15/9').find((h) => h.name.vi === 'Tết Trung Thu')!;
    expect(tt.kind).toBe('observance');
  });

  it('turning the layer off removes them; "no national holidays" keeps only the feasts', () => {
    expect(
      holidaysInYear({ ...base, traditional: false }, 2027).some((h) => h.country === 'trad'),
    ).toBe(false);
    const lunarOnly = holidaysInYear({ ...base, national: false }, 2027);
    expect(lunarOnly.every((h) => h.country === 'trad')).toBe(true);
  });

  it('in Việt Nam a Tết day the state gives is not listed twice', () => {
    const vn = holidaysInYear({ ...base, country: 'VN' }, 2027);
    expect(on(vn, '6/2').filter((h) => /mùng 1/.test(h.name.vi))).toHaveLength(1);
  });

  it('VN: 20/10, 20/11, 27/7, 24/11 are observances, not days off', () => {
    const vn = countryHolidays('VN', 2027);
    for (const d of ['20/10', '20/11', '27/7', '24/11']) {
      const hit = on(vn, d);
      expect(hit.length, d).toBe(1);
      expect(hit[0].kind, d).toBe('observance');
    }
    expect(on(vn, '30/4')[0].kind).toBe('public');
  });

  it('the same holiday in several countries is one row with every flag', () => {
    const list = holidaysInYear({ ...base, country: 'VN', extraCountries: ['US', 'AU'] }, 2027);
    const merged = mergeSameName(on(list, '1/1'));
    expect(merged).toHaveLength(1);
    expect(merged[0].countries).toEqual(['VN', 'US', 'AU']);
    expect(merged[0].name.vi).toBe('Tết Dương lịch');
  });

  it('upcoming: the lunar Tết days are one row abroad', () => {
    const up = upcomingHolidays(
      { ...base, traditional: true },
      { day: 1, month: 2, year: 2027 },
      30,
    );
    const tet = up.filter((h) => h.country === 'trad' && h.kind === 'tet');
    expect(tet).toHaveLength(1);
    expect(tet[0].name.vi).toBe('Tết Nguyên Đán');
    expect(tet[0].until).toEqual({ day: 8, month: 2, year: 2027 });
  });
});
