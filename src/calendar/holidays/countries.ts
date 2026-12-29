/**
 * Public holidays by rule, so any year works offline. National holidays only (no state or
 * regional ones). Vietnam's yearly official days off (Tết break, swapped days) come from
 * vnOfficial.ts on top of these rules.
 */
import { solarToLunar, type SolarDate } from '../../lib/lunar';
import {
  addDays,
  dow,
  easter,
  h,
  isWeekend,
  jd,
  key,
  lunarInYear,
  lunarNewYearEve,
  nextFreeWeekday,
  nthWeekday,
  sd,
  weekdayBefore,
  withSubstitutes,
  type Rule,
} from './rules';
import type { CountryCode, Name } from './types';
import { VN_OFFICIAL } from './vnOfficial';

const SUN = 0;
const MON = 1;
const THU = 4;
const SAT = 6;

const n = (vi: string, en: string): Name => ({ vi, en });
const NEW_YEAR = n('Tết Dương lịch', 'New Year’s Day');
const CHRISTMAS = n('Lễ Giáng sinh', 'Christmas Day');
const BOXING = n('Ngày tặng quà (sau Giáng sinh)', 'Boxing Day');
const GOOD_FRIDAY = n('Thứ Sáu Tuần Thánh', 'Good Friday');
const EASTER_MONDAY = n('Thứ Hai Phục Sinh', 'Easter Monday');
const LABOUR = n('Quốc tế Lao động', 'Labour Day');

/** Sat → Friday before, Sun → Monday after (US federal, Taiwan). */
const satFriSunMon = (r: Rule, taken: Set<string>) => {
  const w = dow(r.date);
  if (w === SAT) {
    const fri = addDays(r.date, -1);
    return taken.has(key(fri)) ? null : fri;
  }
  return w === SUN ? nextFreeWeekday(r.date, taken) : null;
};

/** On a weekend → the next free weekday (Mon, or Tue when Mon is taken). */
const weekendToNext = (r: Rule, taken: Set<string>) =>
  isWeekend(r.date) ? nextFreeWeekday(r.date, taken) : null;

// ---------------------------------------------------------------- Việt Nam

const VN_TZ = 7;

/** The day next to 2/9 given off with Quốc khánh when the government hasn't said yet. */
function vnNationalDayPair(year: number): SolarDate {
  // matches 2021–2027: Thu/Mon/Sun → 3/9, otherwise 1/9
  const w = dow(sd(2, 9, year));
  return w === THU || w === MON || w === SUN ? sd(3, 9, year) : sd(1, 9, year);
}

function tetName(d: SolarDate): Name {
  const l = solarToLunar(d.day, d.month, d.year, VN_TZ);
  if (l.month === 1)
    return n(`Tết Nguyên Đán (mùng ${l.day})`, `Lunar New Year (Tết), day ${l.day}`);
  return n(`Nghỉ Tết Nguyên Đán (${l.day} tháng Chạp)`, 'Lunar New Year (Tết) holiday');
}

function vietnam(year: number): Rule[] {
  const official = VN_OFFICIAL[year];
  const list: Rule[] = [h(sd(1, 1, year), NEW_YEAR)];
  for (const d of lunarInYear(10, 3, year, VN_TZ))
    list.push(h(d, n('Giỗ Tổ Hùng Vương', 'Hung Kings’ Commemoration Day')));
  list.push(h(sd(30, 4, year), n('Giải phóng miền Nam, thống nhất đất nước', 'Reunification Day')));
  list.push(h(sd(1, 5, year), LABOUR));
  list.push(h(sd(2, 9, year), n('Quốc khánh', 'National Day')));
  if (!official?.nationalDay)
    list.push(h(vnNationalDayPair(year), n('Nghỉ lễ Quốc khánh', 'National Day holiday')));
  // days marked but worked as usual: named on the calendar, not painted as days off (QA 3.3)
  const obs = (d: SolarDate, vi: string, en: string) => h(d, n(vi, en), { kind: 'observance' });
  const observances: Rule[] = [
    obs(sd(20, 10, year), 'Ngày Phụ nữ Việt Nam', 'Vietnamese Women’s Day'),
    obs(sd(20, 11, year), 'Ngày Nhà giáo Việt Nam', 'Vietnamese Teachers’ Day'),
  ];
  if (year >= 2027)
    observances.push(
      obs(sd(27, 7, year), 'Ngày Thương binh – Liệt sĩ', 'War Invalids and Martyrs’ Day'),
    );
  if (year >= 2026)
    observances.push(obs(sd(24, 11, year), 'Ngày Văn hóa Việt Nam', 'Vietnamese Culture Day'));

  // Tết: the government's announced break, else the 5 days the law gives (eve + mùng 1–4)
  const tet: SolarDate[] = [];
  const tetRange = official?.tet;
  if (tetRange) {
    for (let d = tetRange[0]; jd(d) <= jd(tetRange[1]); d = addDays(d, 1)) tet.push(d);
  } else {
    const eve = lunarNewYearEve(year, VN_TZ);
    for (let i = 0; i < 5; i++) tet.push(addDays(eve, i));
  }

  let all: Rule[];
  if (official) {
    all = [...list, ...official.off.map((o) => h(o.date, o.name, { substitute: true }))];
  } else {
    // Bộ luật Lao động: a holiday on the weekly day off is made up on the next working day
    all = withSubstitutes(list, weekendToNext);
    const subs: Rule[] = [];
    const taken = new Set([...all, ...tet.map((date) => ({ date }))].map((r) => key(r.date)));
    for (const d of tet) {
      if (!isWeekend(d)) continue;
      const s = nextFreeWeekday(d, taken);
      taken.add(key(s));
      subs.push({
        date: s,
        name: n('Nghỉ Tết Nguyên Đán', 'Lunar New Year (Tết) holiday'),
        kind: 'tet',
      });
      tet.push(s);
    }
  }
  // the Tết break is one red block, weekends inside it included
  const first = tet.reduce((a, b) => (jd(b) < jd(a) ? b : a));
  const last = tet.reduce((a, b) => (jd(b) > jd(a) ? b : a));
  for (let d = first; jd(d) <= jd(last); d = addDays(d, 1))
    all.push(h(d, tetName(d), { kind: 'tet' }));
  return [...all, ...observances];
}

// ---------------------------------------------------------------- United States (federal)

function unitedStates(year: number): Rule[] {
  const list = [
    h(sd(1, 1, year), NEW_YEAR),
    h(nthWeekday(year, 1, MON, 3), n('Ngày Martin Luther King', 'Martin Luther King Jr. Day')),
    h(nthWeekday(year, 2, MON, 3), n('Ngày Tổng thống', 'Presidents’ Day')),
    h(nthWeekday(year, 5, MON, -1), n('Ngày Tưởng niệm', 'Memorial Day')),
    ...(year >= 2021 ? [h(sd(19, 6, year), n('Ngày Juneteenth', 'Juneteenth'))] : []),
    h(sd(4, 7, year), n('Quốc khánh Mỹ', 'Independence Day')),
    h(nthWeekday(year, 9, MON, 1), n('Ngày Lao động', 'Labor Day')),
    h(nthWeekday(year, 10, MON, 2), n('Ngày Columbus', 'Columbus Day')),
    h(sd(11, 11, year), n('Ngày Cựu chiến binh', 'Veterans Day')),
    h(nthWeekday(year, 11, THU, 4), n('Lễ Tạ ơn', 'Thanksgiving Day')),
    h(sd(25, 12, year), CHRISTMAS),
  ];
  return withSubstitutes(list, satFriSunMon);
}

// ---------------------------------------------------------------- Japan

/** Shunbun / Shūbun no hi (valid 1980–2099). */
function equinox(year: number, base: number): number {
  return Math.floor(base + 0.242194 * (year - 1980) - Math.floor((year - 1980) / 4));
}

function japan(year: number): Rule[] {
  const list = [
    h(sd(1, 1, year), NEW_YEAR),
    h(nthWeekday(year, 1, MON, 2), n('Ngày Thành nhân', 'Coming of Age Day')),
    h(sd(11, 2, year), n('Ngày Kiến quốc', 'National Foundation Day')),
    h(sd(23, 2, year), n('Sinh nhật Thiên hoàng', 'Emperor’s Birthday')),
    h(sd(equinox(year, 20.8431), 3, year), n('Ngày Xuân phân', 'Vernal Equinox Day')),
    h(sd(29, 4, year), n('Ngày Chiêu Hòa', 'Shōwa Day')),
    h(sd(3, 5, year), n('Ngày Hiến pháp', 'Constitution Memorial Day')),
    h(sd(4, 5, year), n('Ngày Xanh', 'Greenery Day')),
    h(sd(5, 5, year), n('Ngày Thiếu nhi', 'Children’s Day')),
    h(nthWeekday(year, 7, MON, 3), n('Ngày của Biển', 'Marine Day')),
    h(sd(11, 8, year), n('Ngày của Núi', 'Mountain Day')),
    h(nthWeekday(year, 9, MON, 3), n('Ngày Kính lão', 'Respect for the Aged Day')),
    h(sd(equinox(year, 23.2488), 9, year), n('Ngày Thu phân', 'Autumnal Equinox Day')),
    h(nthWeekday(year, 10, MON, 2), n('Ngày Thể thao', 'Sports Day')),
    h(sd(3, 11, year), n('Ngày Văn hóa', 'Culture Day')),
    h(sd(23, 11, year), n('Ngày Cảm tạ Lao động', 'Labour Thanksgiving Day')),
  ];
  // a weekday squeezed between two holidays is a holiday too (kokumin no kyūjitsu)
  const days = new Set(list.map((r) => key(r.date)));
  for (const r of [...list]) {
    const mid = addDays(r.date, 1);
    if (!days.has(key(mid)) && days.has(key(addDays(r.date, 2))) && dow(mid) !== SUN) {
      list.push(h(mid, n('Ngày nghỉ quốc dân', 'Citizens’ Holiday')));
      days.add(key(mid));
    }
  }
  // a holiday on Sunday → the next day that isn't a holiday (furikae kyūjitsu)
  return withSubstitutes(
    list,
    (r, taken) => {
      if (dow(r.date) !== SUN) return null;
      let d = addDays(r.date, 1);
      while (taken.has(key(d))) d = addDays(d, 1);
      return d;
    },
    () => n('Nghỉ bù', 'Substitute holiday'),
  );
}

// ---------------------------------------------------------------- South Korea

const KR_TZ = 9;

function korea(year: number): Rule[] {
  const seollal = n('Seollal (Tết Hàn Quốc)', 'Seollal (Lunar New Year)');
  const chuseok = n('Chuseok (Trung thu Hàn Quốc)', 'Chuseok');
  const lunarDays = (d: number, m: number, name: Name) =>
    lunarInYear(d, m, year, KR_TZ).map((x) => h(x, name));
  const seollalDays = [year, year + 1].flatMap((ly) => {
    const eve = lunarNewYearEve(ly, KR_TZ);
    return [eve, addDays(eve, 1), addDays(eve, 2)].filter((d) => d.year === year);
  });
  const big = [
    ...seollalDays.map((d) => h(d, seollal)),
    ...[14, 15, 16].flatMap((d) => lunarDays(d, 8, chuseok)),
  ];
  const weekendSub = [
    h(sd(1, 3, year), n('Ngày Phong trào Độc lập', 'Independence Movement Day')),
    h(sd(5, 5, year), n('Ngày Thiếu nhi', 'Children’s Day')),
    ...lunarDays(8, 4, n('Lễ Phật đản', 'Buddha’s Birthday')),
    h(sd(15, 8, year), n('Ngày Giải phóng', 'Liberation Day')),
    h(sd(3, 10, year), n('Ngày Lập quốc', 'National Foundation Day')),
    h(sd(9, 10, year), n('Ngày Hangul', 'Hangul Day')),
    h(sd(25, 12, year), CHRISTMAS),
  ];
  const plain = [
    h(sd(1, 1, year), NEW_YEAR),
    h(sd(6, 6, year), n('Ngày Tưởng niệm', 'Memorial Day')),
  ];
  const all = [...big, ...weekendSub, ...plain];
  const count = new Map<string, number>();
  for (const r of all) count.set(key(r.date), (count.get(key(r.date)) ?? 0) + 1);
  const bigKeys = new Set(big.map((r) => key(r.date)));
  return withSubstitutes(
    all,
    (r, taken) => {
      const k = key(r.date);
      const clash = (count.get(k) ?? 0) > 1;
      // Seollal / Chuseok: on a Sunday or on another holiday; the others: on a weekend
      if (
        bigKeys.has(k)
          ? dow(r.date) === SUN || clash
          : weekendSub.includes(r) && (isWeekend(r.date) || clash)
      )
        return nextFreeWeekday(r.date, taken);
      return null;
    },
    (r) => n(`Nghỉ bù ${r.name.vi}`, `Substitute holiday (${r.name.en})`),
  );
}

// ---------------------------------------------------------------- Taiwan

const TW_TZ = 8;

/** Qingming (清明) for 2001–2099: 4 or 5 April. */
function qingming(year: number): SolarDate {
  const y = year % 100;
  return sd(Math.floor(y * 0.2422 + 4.81) - Math.floor(y / 4), 4, year);
}

function taiwan(year: number): Rule[] {
  const cny = n('Tết Âm lịch', 'Lunar New Year');
  const lunarNY = [year, year + 1].flatMap((ly) => {
    const eve = lunarNewYearEve(ly, TW_TZ);
    const days = [eve, addDays(eve, 1), addDays(eve, 2), addDays(eve, 3)];
    if (ly >= 2026) days.unshift(addDays(eve, -1)); // the day before New Year's Eve, from 2026
    return days.filter((d) => d.year === year).map((d) => h(d, cny));
  });
  const qm = qingming(year);
  const children = sd(4, 4, year);
  const list = [
    h(sd(1, 1, year), n('Ngày Lập quốc Trung Hoa Dân Quốc', 'Founding Day of the ROC')),
    h(sd(28, 2, year), n('Ngày Tưởng niệm Hòa bình', 'Peace Memorial Day')),
    // when Children's Day and Qingming are the same day, Children's Day moves a day earlier
    h(jd(qm) === jd(children) ? sd(3, 4, year) : children, n('Ngày Thiếu nhi', 'Children’s Day')),
    h(qm, n('Tết Thanh minh', 'Tomb Sweeping Day')),
    h(sd(1, 5, year), LABOUR),
    ...lunarInYear(5, 5, year, TW_TZ).map((d) => h(d, n('Tết Đoan ngọ', 'Dragon Boat Festival'))),
    ...lunarInYear(15, 8, year, TW_TZ).map((d) => h(d, n('Tết Trung thu', 'Mid-Autumn Festival'))),
    ...(year >= 2025
      ? [h(sd(28, 9, year), n('Ngày Khổng Tử (Ngày Nhà giáo)', 'Confucius’ Birthday'))]
      : []),
    h(sd(10, 10, year), n('Quốc khánh', 'National Day')),
    ...(year >= 2025
      ? [
          h(sd(25, 10, year), n('Ngày Quang phục Đài Loan', 'Retrocession Day')),
          h(sd(25, 12, year), n('Ngày Hiến pháp', 'Constitution Day')),
        ]
      : []),
  ];
  return withSubstitutes([...lunarNY, ...list], (r, taken) =>
    lunarNY.includes(r) ? weekendToNext(r, taken) : satFriSunMon(r, taken),
  );
}

// ---------------------------------------------------------------- Europe, Australia, Canada

function easterBased(year: number) {
  const e = easter(year);
  return {
    goodFriday: addDays(e, -2),
    easterMonday: addDays(e, 1),
    ascension: addDays(e, 39),
    whitMonday: addDays(e, 50),
  };
}

function france(year: number): Rule[] {
  const e = easterBased(year);
  return [
    h(sd(1, 1, year), NEW_YEAR),
    h(e.easterMonday, EASTER_MONDAY),
    h(sd(1, 5, year), LABOUR),
    h(sd(8, 5, year), n('Ngày Chiến thắng 1945', 'Victory in Europe Day')),
    h(e.ascension, n('Lễ Thăng Thiên', 'Ascension Day')),
    h(e.whitMonday, n('Thứ Hai Lễ Ngũ Tuần', 'Whit Monday')),
    h(sd(14, 7, year), n('Quốc khánh Pháp', 'Bastille Day')),
    h(sd(15, 8, year), n('Lễ Đức Mẹ Lên Trời', 'Assumption Day')),
    h(sd(1, 11, year), n('Lễ Các Thánh', 'All Saints’ Day')),
    h(sd(11, 11, year), n('Ngày Đình chiến 1918', 'Armistice Day')),
    h(sd(25, 12, year), CHRISTMAS),
  ];
}

function germany(year: number): Rule[] {
  const e = easterBased(year);
  return [
    h(sd(1, 1, year), NEW_YEAR),
    h(e.goodFriday, GOOD_FRIDAY),
    h(e.easterMonday, EASTER_MONDAY),
    h(sd(1, 5, year), LABOUR),
    h(e.ascension, n('Lễ Thăng Thiên', 'Ascension Day')),
    h(e.whitMonday, n('Thứ Hai Lễ Ngũ Tuần', 'Whit Monday')),
    h(sd(3, 10, year), n('Ngày Thống nhất nước Đức', 'German Unity Day')),
    h(sd(25, 12, year), CHRISTMAS),
    h(sd(26, 12, year), n('Ngày thứ hai Lễ Giáng sinh', 'Second Day of Christmas')),
  ];
}

function unitedKingdom(year: number): Rule[] {
  const e = easterBased(year);
  // England & Wales bank holidays
  const list = [
    h(sd(1, 1, year), NEW_YEAR),
    h(e.goodFriday, GOOD_FRIDAY),
    h(e.easterMonday, EASTER_MONDAY),
    h(nthWeekday(year, 5, MON, 1), n('Nghỉ đầu tháng Năm', 'Early May bank holiday')),
    h(nthWeekday(year, 5, MON, -1), n('Nghỉ mùa xuân', 'Spring bank holiday')),
    h(nthWeekday(year, 8, MON, -1), n('Nghỉ mùa hè', 'Summer bank holiday')),
    h(sd(25, 12, year), CHRISTMAS),
    h(sd(26, 12, year), BOXING),
  ];
  return withSubstitutes(list, (r, t) =>
    [1, 12].includes(r.date.month) ? weekendToNext(r, t) : null,
  );
}

function czechia(year: number): Rule[] {
  const e = easterBased(year);
  return [
    h(sd(1, 1, year), n('Tết Dương lịch – Ngày Khôi phục nhà nước Séc', 'New Year’s Day')),
    h(e.goodFriday, GOOD_FRIDAY),
    h(e.easterMonday, EASTER_MONDAY),
    h(sd(1, 5, year), LABOUR),
    h(sd(8, 5, year), n('Ngày Chiến thắng', 'Liberation Day')),
    h(sd(5, 7, year), n('Ngày Thánh Cyril và Methodius', 'Saints Cyril and Methodius Day')),
    h(sd(6, 7, year), n('Ngày Jan Hus', 'Jan Hus Day')),
    h(sd(28, 9, year), n('Ngày Quốc gia Séc', 'Czech Statehood Day')),
    h(sd(28, 10, year), n('Ngày Độc lập', 'Independence Day')),
    h(sd(17, 11, year), n('Ngày Tự do và Dân chủ', 'Freedom and Democracy Day')),
    h(sd(24, 12, year), n('Đêm Giáng sinh', 'Christmas Eve')),
    h(sd(25, 12, year), CHRISTMAS),
    h(sd(26, 12, year), n('Ngày thứ hai Lễ Giáng sinh', 'St. Stephen’s Day')),
  ];
}

function russia(year: number): Rule[] {
  const ny = n('Nghỉ Tết Dương lịch', 'New Year holidays');
  const list = [
    ...[1, 2, 3, 4, 5, 6, 8].map((d) => h(sd(d, 1, year), ny)),
    h(sd(7, 1, year), n('Giáng sinh Chính thống giáo', 'Orthodox Christmas')),
    h(sd(23, 2, year), n('Ngày Bảo vệ Tổ quốc', 'Defender of the Fatherland Day')),
    h(sd(8, 3, year), n('Quốc tế Phụ nữ', 'International Women’s Day')),
    h(sd(1, 5, year), n('Ngày Xuân và Lao động', 'Spring and Labour Day')),
    h(sd(9, 5, year), n('Ngày Chiến thắng', 'Victory Day')),
    h(sd(12, 6, year), n('Ngày nước Nga', 'Russia Day')),
    h(sd(4, 11, year), n('Ngày Đoàn kết Dân tộc', 'Unity Day')),
  ];
  return withSubstitutes(list, (r, t) => (r.date.month === 1 ? null : weekendToNext(r, t)));
}

function australia(year: number): Rule[] {
  const e = easterBased(year);
  // national holidays only (Labour Day, Melbourne Cup… differ by state)
  const list = [
    h(sd(1, 1, year), NEW_YEAR),
    h(sd(26, 1, year), n('Quốc khánh Úc', 'Australia Day')),
    h(e.goodFriday, GOOD_FRIDAY),
    h(e.easterMonday, EASTER_MONDAY),
    h(sd(25, 4, year), n('Ngày ANZAC', 'Anzac Day')),
    h(nthWeekday(year, 6, MON, 2), n('Sinh nhật Nhà vua', 'King’s Birthday')),
    h(sd(25, 12, year), CHRISTMAS),
    h(sd(26, 12, year), BOXING),
  ];
  return withSubstitutes(list, (r, t) => (r.date.month === 4 ? null : weekendToNext(r, t)));
}

function canada(year: number): Rule[] {
  const e = easterBased(year);
  const list = [
    h(sd(1, 1, year), NEW_YEAR),
    h(e.goodFriday, GOOD_FRIDAY),
    h(weekdayBefore(sd(25, 5, year), MON), n('Ngày Victoria', 'Victoria Day')),
    h(sd(1, 7, year), n('Quốc khánh Canada', 'Canada Day')),
    h(nthWeekday(year, 9, MON, 1), n('Ngày Lao động', 'Labour Day')),
    ...(year >= 2021
      ? [
          h(
            sd(30, 9, year),
            n('Ngày Sự thật và Hòa giải', 'National Day for Truth and Reconciliation'),
          ),
        ]
      : []),
    h(nthWeekday(year, 10, MON, 2), n('Lễ Tạ ơn', 'Thanksgiving')),
    h(sd(11, 11, year), n('Ngày Tưởng niệm', 'Remembrance Day')),
    h(sd(25, 12, year), CHRISTMAS),
    h(sd(26, 12, year), BOXING),
  ];
  return withSubstitutes(list, weekendToNext);
}

export const COUNTRY_RULES: Record<CountryCode, (year: number) => Rule[]> = {
  VN: vietnam,
  US: unitedStates,
  JP: japan,
  AU: australia,
  KR: korea,
  TW: taiwan,
  FR: france,
  CA: canada,
  DE: germany,
  GB: unitedKingdom,
  CZ: czechia,
  RU: russia,
};
