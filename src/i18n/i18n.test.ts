import { describe, expect, it } from 'vitest';
import { translate } from '.';
import { detectCountry, detectLang, cleanSettings, type Settings } from '../app/settings';
import { en } from './en';
import { vi } from './vi';

const vars = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe('LG-11 translate', () => {
  it('returns Vietnamese by default', () => {
    expect(translate('vi', 'tree')).toBe('Cây gia phả');
    expect(translate('en', 'tree')).toBe('Family tree');
  });

  it('every Vietnamese message has an English one with the same placeholders', () => {
    for (const k of Object.keys(vi) as (keyof typeof vi)[]) {
      expect(en[k], k).toBeTruthy();
      // English may leave out a variable (e.g. monthTitle uses the month's name instead)
      for (const v of vars(en[k])) expect(vars(vi[k]).concat('month'), k).toContain(v);
    }
  });
});

describe('LG-12 first launch follows the device (as in familygame)', () => {
  it('language', () => {
    expect(detectLang(['vi-VN', 'en-US'])).toBe('vi');
    expect(detectLang(['en-US'])).toBe('en');
    expect(detectLang(['ja-JP'])).toBe('en');
    expect(detectLang([])).toBe('en');
  });

  it('holiday country', () => {
    expect(detectCountry(['vi-VN'])).toBe('VN');
    expect(detectCountry(['en-US'])).toBe('US');
    expect(detectCountry(['en-UK'])).toBe('GB');
    expect(detectCountry(['de'])).toBe('VN');
    expect(detectCountry(['th-TH'])).toBe('VN');
  });

  it('settings from an older version or a broken save are cleaned', () => {
    const s = cleanSettings({
      bigText: false,
      lang: 'xx',
      region: 'trung',
      me: {},
      country: 'ZZ',
      extraCountries: ['US', 'US', 'XX'],
      customHolidays: [{ id: 'a', name: 'x', cal: 's', d: 1, m: 1 }, { bad: true }],
    } as unknown as Settings);
    expect(['vi', 'en']).toContain(s.lang);
    expect(s.country).toMatch(/^[A-Z]{2}$/);
    expect(s.country).not.toBe('ZZ');
    expect(s.extraCountries).toEqual(['US']);
    expect(s.customHolidays).toHaveLength(1);
  });
});
