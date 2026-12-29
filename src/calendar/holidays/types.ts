import type { SolarDate } from '../../lib/lunar';

/** Việt Nam + the 11 countries with the most Vietnamese living abroad (chosen by the family). */
export const COUNTRIES = [
  'VN',
  'US',
  'JP',
  'AU',
  'KR',
  'TW',
  'FR',
  'CA',
  'DE',
  'GB',
  'CZ',
  'RU',
] as const;

export type CountryCode = (typeof COUNTRIES)[number];

export const COUNTRY_INFO: Record<CountryCode, { flag: string; vi: string; en: string }> = {
  VN: { flag: '🇻🇳', vi: 'Việt Nam', en: 'Vietnam' },
  US: { flag: '🇺🇸', vi: 'Mỹ', en: 'United States' },
  JP: { flag: '🇯🇵', vi: 'Nhật Bản', en: 'Japan' },
  AU: { flag: '🇦🇺', vi: 'Úc', en: 'Australia' },
  KR: { flag: '🇰🇷', vi: 'Hàn Quốc', en: 'South Korea' },
  TW: { flag: '🇹🇼', vi: 'Đài Loan', en: 'Taiwan' },
  FR: { flag: '🇫🇷', vi: 'Pháp', en: 'France' },
  CA: { flag: '🇨🇦', vi: 'Canada', en: 'Canada' },
  DE: { flag: '🇩🇪', vi: 'Đức', en: 'Germany' },
  GB: { flag: '🇬🇧', vi: 'Anh', en: 'United Kingdom' },
  CZ: { flag: '🇨🇿', vi: 'Séc', en: 'Czechia' },
  RU: { flag: '🇷🇺', vi: 'Nga', en: 'Russia' },
};

export type HolidaySource = CountryCode | 'custom' | 'trad';

/** Federal countries: only nationwide holidays are shown (QA 3.3). */
export const FEDERAL: readonly CountryCode[] = ['US', 'AU', 'CA', 'DE'];

export interface Name {
  vi: string;
  en: string;
}

export interface Holiday {
  date: SolarDate;
  /** whose holiday; 'custom' = added by the user on this device; 'trad' = ngày lễ cổ truyền
   *  Việt Nam (lunar feasts, shown whatever the country, for Vietnamese living abroad) */
  country: HolidaySource;
  name: Name;
  /** 'tet' = Tết (painted red); 'public' = a day off (yellow); 'observance' = a day marked by
   *  custom or law but worked as usual (20/10, 20/11, Trung Thu…): named, not painted */
  kind: 'tet' | 'public' | 'observance';
  /** an extra day off given in place of a holiday on a weekend ("nghỉ bù", "observed") */
  substitute?: boolean;
}

/** A holiday the user typed in. With `y` it happens once, without it every year. */
export interface CustomHoliday {
  id: string;
  name: string;
  cal: 's' | 'l';
  d: number;
  m: number;
  y?: number;
  leap?: boolean;
}

/** 🇻🇳 for a country, 🏮 for the lunar feasts, ⭐ for the user's own. */
export function sourceFlag(src: HolidaySource): string {
  return src === 'custom' ? '⭐' : src === 'trad' ? '🏮' : COUNTRY_INFO[src].flag;
}
