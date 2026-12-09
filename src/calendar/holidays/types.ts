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

export interface Name {
  vi: string;
  en: string;
}

export interface Holiday {
  date: SolarDate;
  /** whose holiday; 'custom' = added by the user on this device */
  country: CountryCode | 'custom';
  name: Name;
  /** 'tet' = Vietnamese Tết days off (painted red); everything else is 'public' */
  kind: 'tet' | 'public';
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
