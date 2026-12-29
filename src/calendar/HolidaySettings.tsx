import { useState } from 'react';
import { setCountry, setSettings, useSettings } from '../app/settings';
import type { FamilyDate } from '../data/types';
import { dateError } from '../data/dates';
import { useT } from '../i18n';
import { DateInput } from '../ui/DateInput';
import { Modal } from '../ui/components';
import {
  COUNTRIES,
  COUNTRY_INFO,
  FEDERAL,
  type CountryCode,
  type CustomHoliday,
} from './holidays/types';

/**
 * Which holidays the calendar shows: one country (or none), extra countries, and the lunar
 * feasts of Việt Nam. The same block in Settings and in the calendar's quick sheet (QA 3.3),
 * both reading and writing the same settings, so they always agree.
 */
export function CountryChoice() {
  const t = useT();
  const s = useSettings();
  const label = (c: CountryCode) => `${COUNTRY_INFO[c].flag} ${COUNTRY_INFO[c][s.lang]}`;
  const toggleExtra = (c: CountryCode) =>
    setSettings({
      extraCountries: s.extraCountries.includes(c)
        ? s.extraCountries.filter((x) => x !== c)
        : [...s.extraCountries, c],
    });
  const federal =
    s.nationalHolidays && [s.country, ...s.extraCountries].some((c) => FEDERAL.includes(c));
  return (
    <>
      <label className="setting-row column">
        <span>📍 {t('country')}</span>
        <select
          className="select-input"
          data-testid="country-select"
          value={s.country}
          disabled={!s.nationalHolidays}
          onChange={(e) => setCountry(e.target.value as CountryCode)}
        >
          {COUNTRIES.map((c) => (
            <option key={c} value={c}>
              {label(c)}
            </option>
          ))}
        </select>
        {s.country === 'VN' && s.nationalHolidays && (
          <span className="muted small">{t('countryHint')}</span>
        )}
      </label>

      <label className="setting-row check-row">
        <input
          type="checkbox"
          data-testid="no-national"
          checked={!s.nationalHolidays}
          onChange={(e) => setSettings({ nationalHolidays: !e.target.checked })}
        />
        <span>{t('noNationalHolidays')}</span>
      </label>

      <label className="setting-row check-row">
        <input
          type="checkbox"
          data-testid="trad-holidays"
          checked={s.tradHolidays}
          onChange={(e) => setSettings({ tradHolidays: e.target.checked })}
        />
        <span>
          🏮 {t('tradHolidays')}
          <br />
          <span className="muted small">{t('tradHolidaysHint')}</span>
        </span>
      </label>

      {s.nationalHolidays && (
        <div className="setting-row column">
          <span>➕ {t('extraCountries')}</span>
          <div className="chips">
            {COUNTRIES.filter((c) => c !== s.country).map((c) => (
              <button
                key={c}
                type="button"
                className="chip"
                aria-pressed={s.extraCountries.includes(c)}
                data-testid={`extra-${c}`}
                onClick={() => toggleExtra(c)}
              >
                {label(c)}
              </button>
            ))}
          </div>
        </div>
      )}
      {federal && (
        <p className="muted small" data-testid="federal-note">
          {t('federalNote')}
        </p>
      )}
    </>
  );
}

/** Settings: the country whose holidays are shown, extra countries, and the user's own holidays. */
export function HolidaySettings() {
  const t = useT();
  const s = useSettings();
  const [editing, setEditing] = useState<CustomHoliday | 'new' | null>(null);
  return (
    <>
      <CountryChoice />

      <div className="setting-row column" data-testid="custom-holidays">
        <span>⭐ {t('customHolidays')}</span>
        {s.customHolidays.map((h) => (
          <div key={h.id} className="custom-holiday">
            <span>
              <b>{h.name}</b>
              <br />
              <span className="muted small">{describe(h, t)}</span>
            </span>
            <button
              className="link-btn"
              data-testid={`edit-holiday-${h.id}`}
              onClick={() => setEditing(h)}
            >
              {t('edit')}
            </button>
          </div>
        ))}
        <button
          className="btn secondary"
          data-testid="add-holiday"
          onClick={() => setEditing('new')}
        >
          ＋ {t('addHoliday')}
        </button>
        <span className="muted small">{t('customHolidaysHint')}</span>
      </div>

      {editing && (
        <HolidayForm
          initial={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSave={(h) => {
            const rest = s.customHolidays.filter((x) => x.id !== h.id);
            setSettings({ customHolidays: [...rest, h] });
            setEditing(null);
          }}
          onDelete={(id) => {
            setSettings({ customHolidays: s.customHolidays.filter((x) => x.id !== id) });
            setEditing(null);
          }}
        />
      )}
    </>
  );
}

function describe(h: CustomHoliday, t: ReturnType<typeof useT>): string {
  const date = `${h.d}/${h.m}${h.leap ? 'N' : ''}${h.y ? `/${h.y}` : ''}`;
  if (h.y) return `${date} · ${h.cal === 'l' ? t('lunar') : t('solar')} · ${t('oneTime')}`;
  return `${date} · ${h.cal === 'l' ? t('lunarYearly') : t('solarYearly')}`;
}

function HolidayForm({
  initial,
  onClose,
  onSave,
  onDelete,
}: {
  initial: CustomHoliday | null;
  onClose: () => void;
  onSave: (h: CustomHoliday) => void;
  onDelete: (id: string) => void;
}) {
  const t = useT();
  const [name, setName] = useState(initial?.name ?? '');
  const [yearly, setYearly] = useState(initial ? initial.y === undefined : true);
  const [date, setDate] = useState<FamilyDate>(
    initial
      ? { cal: initial.cal, d: initial.d, m: initial.m, y: initial.y, leap: initial.leap }
      : { cal: 's' },
  );
  const [touched, setTouched] = useState(false);

  const shown = yearly ? { ...date, y: undefined } : date;
  // the date box shows its own date errors: the form adds only what it doesn't, once per field
  const dateProblem = dateError(shown);
  const formError = !name.trim()
    ? t('holidayNameRequired')
    : !date.d || !date.m
      ? t('needDayMonth')
      : !yearly && !date.y
        ? t('needYear')
        : null;
  const error = formError ?? dateProblem;

  const save = () => {
    setTouched(true);
    if (error) return;
    onSave({
      id: initial?.id ?? Math.random().toString(36).slice(2, 10),
      name: name.normalize('NFC').trim().slice(0, 60),
      cal: date.cal,
      d: date.d!,
      m: date.m!,
      ...(yearly ? {} : { y: date.y }),
      ...(date.cal === 'l' && date.leap ? { leap: true } : {}),
    });
  };

  return (
    <Modal onClose={onClose} className="compact">
      <h2>{initial ? t('editHoliday') : t('addHoliday')}</h2>
      <div className="stack">
        <label className="field">
          <span>{t('holidayName')}</span>
          <input
            className="text-input"
            data-testid="holiday-name"
            maxLength={60}
            value={name}
            placeholder={t('holidayNamePlaceholder')}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <div className="segmented">
          <button
            type="button"
            aria-pressed={yearly}
            data-testid="holiday-yearly"
            onClick={() => setYearly(true)}
          >
            {t('repeatYearly')}
          </button>
          <button
            type="button"
            aria-pressed={!yearly}
            data-testid="holiday-once"
            onClick={() => setYearly(false)}
          >
            {t('oneTime')}
          </button>
        </div>
        <div className="field">
          <span>{t('holidayDate')}</span>
          <DateInput value={shown} onChange={setDate} testId="holiday-date" withYear={!yearly} />
        </div>
        {touched && formError && (
          <div className="error" role="alert" data-testid="holiday-error">
            {formError}
          </div>
        )}
        <button className="btn" data-testid="holiday-save" onClick={save}>
          {t('save')}
        </button>
        {initial && (
          <button
            className="btn secondary danger"
            data-testid="holiday-delete"
            onClick={() => onDelete(initial.id)}
          >
            🗑️ {t('delete')}
          </button>
        )}
        <button className="btn secondary" onClick={onClose}>
          {t('cancel')}
        </button>
      </div>
    </Modal>
  );
}
