import { useSyncExternalStore } from 'react';
import type { CountryCode, CustomHoliday } from '../calendar/holidays/types';
import { COUNTRIES } from '../calendar/holidays/types';
import type { Region } from '../data/kinship';
import { load, save } from '../lib/storage';

export type Lang = 'vi' | 'en';

function deviceLanguages(): readonly string[] {
  if (typeof navigator === 'undefined') return [];
  return navigator.languages?.length ? navigator.languages : [navigator.language ?? ''];
}

/** First launch (as in familygame): Vietnamese devices get Vietnamese, everyone else English. */
export function detectLang(langs = deviceLanguages()): Lang {
  return langs.some((l) => l?.toLowerCase().startsWith('vi')) ? 'vi' : 'en';
}

/** First launch: the country from the device's language tag ("en-US" → US), else Việt Nam. */
export function detectCountry(langs = deviceLanguages()): CountryCode {
  for (const l of langs) {
    const region = l?.split(/[-_]/)[1]?.toUpperCase();
    const code = region === 'UK' ? 'GB' : region;
    if (code && (COUNTRIES as readonly string[]).includes(code)) return code as CountryCode;
  }
  return 'VN';
}

export interface Settings {
  bigText: boolean;
  lang: Lang;
  /** cách xưng hô (default miền Trung — Bình Định) */
  region: Region;
  /** "Tôi là ai" in each family on this device: family id → person id */
  me: Record<string, string>;
  /** country whose public holidays the calendar shows (this device only) */
  country: CountryCode;
  /** the user picked the country themselves (then switching language leaves it alone) */
  countryManual?: boolean;
  /** other countries whose holidays are also shown */
  extraCountries: CountryCode[];
  /** holidays the user added by hand, on this device only */
  customHolidays: CustomHoliday[];
  /** "Ngày lễ cổ truyền Việt Nam": Tết, Rằm tháng Giêng, Trung Thu… whatever the country */
  tradHolidays: boolean;
  /** false: no country's holidays at all (only the lunar calendar and the family's giỗ) */
  nationalHolidays: boolean;
}

function createStore<T>(key: string, fallback: T, clean: (v: T) => T = (v) => v) {
  // settings saved by an older version may miss newer fields
  let value = clean({ ...fallback, ...load(key, fallback) });
  const listeners = new Set<() => void>();
  return {
    get: () => value,
    set: (patch: Partial<T>) => {
      value = { ...value, ...patch };
      save(key, value);
      listeners.forEach((l) => l());
    },
    subscribe: (l: () => void) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
  };
}

const isCountry = (c: unknown): c is CountryCode =>
  typeof c === 'string' && (COUNTRIES as readonly string[]).includes(c);

/** Drops values an older version (or a broken save) left that this one can't use. */
export function cleanSettings(s: Settings): Settings {
  return {
    ...s,
    lang: s.lang === 'en' || s.lang === 'vi' ? s.lang : detectLang(),
    country: isCountry(s.country) ? s.country : detectCountry(),
    extraCountries: Array.isArray(s.extraCountries)
      ? [...new Set(s.extraCountries.filter(isCountry))]
      : [],
    customHolidays: Array.isArray(s.customHolidays)
      ? s.customHolidays.filter(
          (h) =>
            h &&
            typeof h.id === 'string' &&
            typeof h.name === 'string' &&
            (h.cal === 's' || h.cal === 'l') &&
            Number.isInteger(h.d) &&
            Number.isInteger(h.m),
        )
      : [],
    tradHolidays: s.tradHolidays !== false,
    nationalHolidays: s.nationalHolidays !== false,
  };
}

/** What the calendar shows, from the settings (one place, for the calendar and Settings). */
export function holidayPrefs(s: Settings) {
  return {
    country: s.country,
    extraCountries: s.extraCountries,
    customHolidays: s.customHolidays,
    traditional: s.tradHolidays,
    national: s.nationalHolidays,
  };
}

const settingsStore = createStore<Settings>(
  'settings',
  {
    bigText: false,
    lang: detectLang(),
    region: 'trung',
    me: {},
    country: detectCountry(),
    extraCountries: [],
    customHolidays: [],
    tradHolidays: true,
    nationalHolidays: true,
  },
  cleanSettings,
);

export const getSettings = settingsStore.get;
export const setSettings = settingsStore.set;

export function useSettings(): Settings {
  return useSyncExternalStore(settingsStore.subscribe, settingsStore.get);
}

/**
 * Switch the language. Until the user has picked a country by hand, the holiday country
 * follows: Tiếng Việt → Việt Nam, English → the device's country (QA 1.5: on an en-US phone,
 * switching to VN kept showing "🇺🇸 Martin Luther King Day").
 */
export function setLang(lang: Lang) {
  const s = getSettings();
  if (s.countryManual) return setSettings({ lang });
  const country: CountryCode = lang === 'vi' ? 'VN' : detectCountry();
  setSettings({
    lang,
    country,
    extraCountries: s.extraCountries.filter((c) => c !== country),
  });
}

/** Pick the holiday country by hand: from now on it no longer follows the language. */
export function setCountry(country: CountryCode) {
  const s = getSettings();
  setSettings({
    country,
    countryManual: true,
    extraCountries: s.extraCountries.filter((c) => c !== country),
  });
}

/** Who I am in this family (on this device), or null. */
export function setMe(familyId: string, personId: string | null) {
  const { [familyId]: _, ...rest } = getSettings().me ?? {};
  void _;
  setSettings({ me: personId ? { ...rest, [familyId]: personId } : rest });
}
