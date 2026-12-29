import { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCurrentFamily } from '../data/current';
import { todaySolar } from '../data/dates';
import type { People } from '../data/people';
import type { FamilyDate } from '../data/types';
import { holidayPrefs, useSettings } from '../app/settings';
import { toSolar } from '../data/dates';
import { useT } from '../i18n';
import {
  dayCanChi,
  formatLunarLong,
  lunarHoliday,
  lunarMonthName,
  solarToLunar,
  yearCanChi,
  type SolarDate,
} from '../lib/lunar';
import { DateInput } from '../ui/DateInput';
import { Modal, TopBar } from '../ui/components';
import { eventsByDay, monthGrid, upcomingEvents, type FamilyEvent } from './events';
import {
  holidaysByDay,
  mergeSameName,
  sourceFlag,
  upcomingHolidays,
  type Holiday,
  type HolidaySource,
} from './holidays';
import { AddToCalendarCard, MessageButton } from './GioReminders';
import { CountryChoice } from './HolidaySettings';

const NO_PEOPLE: People = {};
const MONTHS_EN = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
type Filter = 'gio' | 'bday' | 'hol' | 'lunar';
const ALL_ON: Record<Filter, boolean> = { gio: true, bday: true, hol: true, lunar: true };
const MIN_YEAR = 1900;
const MAX_YEAR = 2100;

const same = (a: SolarDate, b: SolarDate) =>
  a.day === b.day && a.month === b.month && a.year === b.year;

export function CalendarScreen() {
  const t = useT();
  const settings = useSettings();
  const { lang, country, extraCountries, customHolidays, tradHolidays, nationalHolidays } =
    settings;
  const prefs = useMemo(
    () => holidayPrefs(settings),
    [country, extraCountries, customHolidays, tradHolidays, nationalHolidays], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const weekdays = t('weekdaysShort').split(',');
  const navigate = useNavigate();
  const fam = useCurrentFamily();
  const people: People = fam.status === 'ready' ? fam.people : NO_PEOPLE;
  const today = todaySolar();
  const [ym, setYm] = useState({ y: today.year, m: today.month });
  const [selected, setSelected] = useState<SolarDate>(today);
  const [convert, setConvert] = useState<FamilyDate>({ cal: 'l' });
  const [show, setShow] = useState(ALL_ON);
  const [tab, setTab] = useState<'upcoming' | 'month'>('upcoming');
  const [sheet, setSheet] = useState<'country' | 'month' | null>(null);
  const top = useRef<HTMLDivElement>(null);
  const keepEvent = (e: FamilyEvent) => (e.type === 'gio' ? show.gio : show.bday);

  const grid = useMemo(() => monthGrid(ym.y, ym.m), [ym]);
  const events = useMemo(() => eventsByDay(people, ym.y, ym.m), [people, ym]);
  const upcoming = useMemo(() => upcomingEvents(people, today, 30), [people, today.day]); // eslint-disable-line react-hooks/exhaustive-deps
  const holidays = useMemo(() => holidaysByDay(prefs, ym.y, ym.m), [prefs, ym]);
  const upcomingHol = useMemo(() => upcomingHolidays(prefs, today, 30), [prefs, today.day]); // eslint-disable-line react-hooks/exhaustive-deps
  const upcomingAll = [
    ...upcoming.filter(keepEvent).map((e) => ({ at: e.date, e, h: undefined })),
    ...(show.hol ? mergeSameName(upcomingHol) : []).map((h) => ({ at: h.date, e: undefined, h })),
  ].sort((a, b) => a.at.year - b.at.year || a.at.month - b.at.month || a.at.day - b.at.day);

  // the month in view, whichever it is ("upcoming" always counts from today, QA 1.5)
  const otherMonth = ym.y !== today.year || ym.m !== today.month;
  const monthAll = [...new Set([...events.keys(), ...holidays.keys()])]
    .sort((a, b) => a - b)
    .flatMap((day) => [
      ...(show.hol ? mergeSameName(holidays.get(day) ?? []) : []).map((h) => ({
        e: undefined,
        h,
      })),
      ...(events.get(day) ?? []).filter(keepEvent).map((e) => ({ e, h: undefined })),
    ]);

  const goTo = (y: number, m: number) => {
    setYm({ y, m });
    setTab(y === today.year && m === today.month ? 'upcoming' : 'month');
  };
  const move = (delta: number) => {
    const m0 = ym.m - 1 + delta;
    goTo(ym.y + Math.floor(m0 / 12), (((m0 % 12) + 12) % 12) + 1);
  };
  const convertedSolar = toSolar(convert);
  const showOnCalendar = (d: SolarDate) => {
    goTo(d.year, d.month);
    setSelected(d);
    top.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const pillText = !nationalHolidays
    ? t('onlyLunar')
    : `${sourceFlag(country)} ${country}${extraCountries.length ? ` · +${extraCountries.length}` : ''}`;

  const firstLunar = grid.find((c) => c.inMonth)!.lunar;
  const lastLunar = [...grid].reverse().find((c) => c.inMonth)!.lunar;
  const lunarRange =
    firstLunar.month === lastLunar.month &&
    firstLunar.leap === lastLunar.leap &&
    firstLunar.year === lastLunar.year
      ? `${lunarMonthName(firstLunar.month, firstLunar.leap, lang)} ${yearCanChi(firstLunar.year)}`
      : `${lunarMonthName(firstLunar.month, firstLunar.leap, lang)} – ${lunarMonthName(lastLunar.month, lastLunar.leap, lang)} ${yearCanChi(lastLunar.year)}`;

  const selLunar = solarToLunar(selected.day, selected.month, selected.year);
  const selHolidays = mergeSameName(
    selected.year === ym.y && selected.month === ym.m
      ? (holidays.get(selected.day) ?? [])
      : (holidaysByDay(prefs, selected.year, selected.month).get(selected.day) ?? []),
  );
  const selEvents =
    selected.year === ym.y && selected.month === ym.m
      ? (events.get(selected.day) ?? [])
      : (eventsByDay(people, selected.year, selected.month).get(selected.day) ?? []);

  return (
    <main className="screen">
      <TopBar title={t('calendar')} />
      {fam.status === 'ready' && fam.family && fam.id && (
        <AddToCalendarCard people={people} familyName={fam.family.meta.name} familyId={fam.id} />
      )}
      <div className="cal-head" ref={top}>
        <button
          className="icon-btn"
          aria-label={t('prevMonth')}
          data-testid="prev-month"
          onClick={() => move(-1)}
        >
          ‹
        </button>
        <div className="cal-title">
          <button
            type="button"
            className="cal-title-btn"
            data-testid="month-pick"
            aria-haspopup="dialog"
            aria-label={t('pickMonth')}
            onClick={() => setSheet('month')}
          >
            <span data-testid="month-title">
              {t('monthTitle', { m: ym.m, y: ym.y, month: MONTHS_EN[ym.m - 1] })}
            </span>
            <span aria-hidden> ▾</span>
          </button>
          <div className="muted small">{lunarRange}</div>
        </div>
        <button
          className="icon-btn"
          aria-label={t('nextMonth')}
          data-testid="next-month"
          onClick={() => move(1)}
        >
          ›
        </button>
      </div>

      <div className="cal-tools">
        <button
          type="button"
          className="chip cal-pill"
          data-testid="country-pill"
          aria-haspopup="dialog"
          aria-label={t('holidaysPill')}
          onClick={() => setSheet('country')}
        >
          {pillText}
          {tradHolidays && ' · 🏮'} ▾
        </button>
      </div>

      <div className="cal-grid" data-testid="cal-grid">
        {weekdays.map((w, i) => (
          <div key={w} className={`cal-wd${i === 6 ? ' sun' : ''}`}>
            {w}
          </div>
        ))}
        {grid.map((c) => {
          const hol = show.lunar ? lunarHoliday(c.lunar) : null;
          const evs = c.inMonth ? (events.get(c.date.day) ?? []).filter(keepEvent) : [];
          const hols = c.inMonth && show.hol ? (holidays.get(c.date.day) ?? []) : [];
          // only days off are painted; days marked but worked (20/10, Trung Thu…) are named
          const holCls = hols.some((x) => x.kind === 'tet')
            ? 'hol-tet'
            : hols.some((x) => x.kind === 'public')
              ? 'hol-pub'
              : '';
          const lunarText =
            c.lunar.day === 1
              ? `${c.lunar.day}/${c.lunar.month}${c.lunar.leap ? 'N' : ''}`
              : String(c.lunar.day);
          const cls = [
            'cal-day',
            c.inMonth ? '' : 'out',
            // Tết's red bar comes from the holiday list (one source with the day card below), so
            // it follows the chosen countries; the lunar mùng 1 / rằm marks stay
            hol && hol !== 'tet' ? `h-${hol}` : hol === 'tet' ? 'h-mung1' : '',
            holCls,
            same(c.date, today) ? 'today' : '',
            same(c.date, selected) ? 'sel' : '',
          ]
            .filter(Boolean)
            .join(' ');
          return (
            <button
              key={`${c.date.month}-${c.date.day}`}
              className={cls}
              data-testid={c.inMonth ? `day-${c.date.day}` : undefined}
              data-holiday={holCls ? holCls.slice(4) : undefined}
              title={hols.map((x) => x.name[lang]).join(' · ') || undefined}
              onClick={() => {
                setSelected(c.date);
                if (!c.inMonth) setYm({ y: c.date.year, m: c.date.month });
              }}
            >
              <span className="sd">{c.date.day}</span>
              <span className="ld">{lunarText}</span>
              {evs.length > 0 && (
                <span className="dots" aria-hidden>
                  {evs.some((e) => e.type === 'gio') && <i className="dot gio" />}
                  {evs.some((e) => e.type === 'birthday') && <i className="dot bday" />}
                </span>
              )}
            </button>
          );
        })}
      </div>
      {/* the legend doubles as filters: tap a chip to hide that kind of day (QA 3.3) */}
      <div className="cal-legend small" role="group" aria-label={t('calFilters')}>
        {(
          [
            ['gio', <i key="i" className="dot gio" />, t('gio')],
            ['bday', <i key="i" className="dot bday" />, t('birthdayShort')],
            [
              'hol',
              <b key="i" className="leg-hol">
                1
              </b>,
              t('holiday'),
            ],
            [
              'lunar',
              <b key="i" className="leg-ram">
                15
              </b>,
              t('ramMung1'),
            ],
          ] as [Filter, React.ReactNode, string][]
        ).map(([f, icon, label]) => (
          <button
            key={f}
            type="button"
            className="leg-chip"
            data-testid={`filter-${f}`}
            aria-pressed={show[f]}
            onClick={() => setShow({ ...show, [f]: !show[f] })}
          >
            {icon} {label}
          </button>
        ))}
      </div>
      {otherMonth && (
        <button
          className="btn secondary"
          onClick={() => {
            goTo(today.year, today.month);
            setSelected(today);
          }}
        >
          {t('backToToday')}
        </button>
      )}

      <section className="detail-card" data-testid="day-detail">
        <div className="day-title">
          {t('weekdayFull', { d: selected.day, m: selected.month, y: selected.year })}
        </div>
        <div>🌙 {formatLunarLong(selLunar, lang)}</div>
        <div className="muted small">
          {t('dayName', { name: dayCanChi(selected.day, selected.month, selected.year) })}
        </div>
        {selHolidays.map((h, i) => (
          <HolidayRow key={i} h={h} />
        ))}
        {selEvents.map((e) => (
          <div key={e.type + e.personId} className="event-block">
            <EventRow
              e={e}
              people={people}
              onOpen={(id) => navigate(`/p/${id}`, { state: { from: '/calendar' } })}
            />
            {e.type === 'gio' && <MessageButton e={e} people={people} />}
          </div>
        ))}
      </section>

      <div className="tabs" role="tablist" aria-label={t('calLists')}>
        <button
          role="tab"
          className="tab"
          data-testid="tab-upcoming"
          aria-selected={tab === 'upcoming'}
          onClick={() => setTab('upcoming')}
        >
          {t('tabUpcoming')}
        </button>
        <button
          role="tab"
          className="tab"
          data-testid="tab-month"
          aria-selected={tab === 'month'}
          onClick={() => setTab('month')}
        >
          {otherMonth ? t('tabMonthOf', { m: ym.m, y: ym.y }) : t('tabThisMonth')}
        </button>
      </div>

      {tab === 'month' && (
        <section className="list" data-testid="month-list" role="tabpanel">
          <h3 className="section-title sr-only">{t('inMonth', { m: ym.m, y: ym.y })}</h3>
          {monthAll.length === 0 && <div className="muted">{t('noEventsMonth')}</div>}
          {monthAll.map(({ e, h }, i) =>
            h ? (
              <HolidayRow key={`mh${i}`} h={h} withDate />
            ) : (
              <div key={`me${e!.type}${e!.personId}`} className="event-block">
                <EventRow
                  e={e!}
                  people={people}
                  withDate
                  onOpen={(id) => navigate(`/p/${id}`, { state: { from: '/calendar' } })}
                />
                {e!.type === 'gio' && <MessageButton e={e!} people={people} />}
              </div>
            ),
          )}
        </section>
      )}

      {tab === 'upcoming' && (
        <section className="list" data-testid="upcoming-list" role="tabpanel">
          <h3 className="section-title sr-only">{t('upcoming30')}</h3>
          {upcomingAll.length === 0 && <div className="muted">{t('noUpcoming')}</div>}
          {upcomingAll.map(({ e, h }, i) =>
            h ? (
              <HolidayRow key={`h${i}`} h={h} withDate />
            ) : (
              <div key={e!.type + e!.personId + e!.date.year} className="event-block">
                <EventRow
                  e={e!}
                  people={people}
                  withDate
                  onOpen={(id) => navigate(`/p/${id}`, { state: { from: '/calendar' } })}
                />
                {e!.type === 'gio' && <MessageButton e={e!} people={people} />}
              </div>
            ),
          )}
        </section>
      )}

      <section className="field">
        <span>🔁 {t('converter')}</span>
        <DateInput value={convert} onChange={setConvert} testId="convert" />
        {convertedSolar && (
          <button
            type="button"
            className="btn secondary"
            data-testid="convert-go"
            onClick={() => showOnCalendar(convertedSolar)}
          >
            {t('showOnCalendar')}
          </button>
        )}
      </section>

      {sheet === 'country' && (
        <Modal onClose={() => setSheet(null)} className="sheet">
          <h2>{t('holidaysPill')}</h2>
          <CountryChoice />
          <button className="btn" data-testid="sheet-done" onClick={() => setSheet(null)}>
            {t('done')}
          </button>
        </Modal>
      )}
      {sheet === 'month' && (
        <MonthPicker
          y={ym.y}
          m={ym.m}
          onPick={(y, m) => {
            goTo(y, m);
            setSheet(null);
          }}
          onClose={() => setSheet(null)}
        />
      )}
    </main>
  );
}

function EventRow({
  e,
  people,
  onOpen,
  withDate,
}: {
  e: FamilyEvent;
  people: People;
  onOpen: (id: string) => void;
  withDate?: boolean;
}) {
  const t = useT();
  const p = people[e.personId];
  if (!p) return null;
  const what =
    e.type === 'gio'
      ? e.count
        ? t('gioN', { n: e.count })
        : t('gio')
      : e.count
        ? t('birthdayN', { n: e.count })
        : t('birthdayShort');
  return (
    <button
      className="person-row event-row"
      data-testid={`event-${e.type}-${e.personId}`}
      onClick={() => onOpen(e.personId)}
    >
      <span className="avatar" aria-hidden>
        {e.type === 'gio' ? '🕯️' : '🎂'}
      </span>
      <span className="grow">
        <span className="name">{p.name}</span>
        <span className="sub">
          {what}
          {withDate && ` · ${e.date.day}/${e.date.month}`}
        </span>
      </span>
      <span aria-hidden className="chev">
        ›
      </span>
    </button>
  );
}

/** Tap the month title: pick any month from 1900 to 2100 (QA 3.3). */
function MonthPicker({
  y,
  m,
  onPick,
  onClose,
}: {
  y: number;
  m: number;
  onPick: (y: number, m: number) => void;
  onClose: () => void;
}) {
  const t = useT();
  const [year, setYear] = useState(String(y));
  const [month, setMonth] = useState(m);
  const n = Number(year);
  const ok = Number.isInteger(n) && n >= MIN_YEAR && n <= MAX_YEAR;
  return (
    <Modal onClose={onClose} className="sheet">
      <h2>{t('pickMonth')}</h2>
      <div className="month-picker">
        {Array.from({ length: 12 }, (_, i) => i + 1).map((mm) => (
          <button
            key={mm}
            type="button"
            className="chip"
            data-testid={`pick-m-${mm}`}
            aria-pressed={mm === month}
            onClick={() => setMonth(mm)}
          >
            {t('monthShort', { m: mm, month: MONTHS_EN[mm - 1].slice(0, 3) })}
          </button>
        ))}
      </div>
      <label className="field">
        <span>{t('year')}</span>
        <input
          className="text-input"
          inputMode="numeric"
          data-testid="pick-year"
          value={year}
          onChange={(e) => setYear(e.target.value.replace(/\D/g, '').slice(0, 4))}
        />
      </label>
      {!ok && (
        <div className="error" role="alert">
          {t('yearRange', { a: MIN_YEAR, b: MAX_YEAR })}
        </div>
      )}
      <button className="btn" data-testid="pick-go" disabled={!ok} onClick={() => onPick(n, month)}>
        {t('view')}
      </button>
    </Modal>
  );
}

function HolidayRow({
  h,
  withDate,
}: {
  h: Holiday & { until?: SolarDate; countries?: HolidaySource[] };
  withDate?: boolean;
}) {
  const { lang } = useSettings();
  const sources = h.countries ?? [h.country];
  const flag = sources.map(sourceFlag).join(' ');
  const when = h.until
    ? `${h.date.day}/${h.date.month} – ${h.until.day}/${h.until.month}`
    : `${h.date.day}/${h.date.month}`;
  return (
    <div
      className={`hol-row${h.kind === 'tet' ? ' tet' : h.kind === 'observance' ? ' obs' : ''}`}
      data-testid={`holiday-${h.country}`}
      data-countries={sources.join(' ')}
    >
      <span aria-hidden>{flag}</span>
      <span>
        {h.name[lang]}
        {withDate && <span className="sub">{when}</span>}
      </span>
    </div>
  );
}
