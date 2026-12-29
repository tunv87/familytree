import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCurrentFamily } from '../data/current';
import { todaySolar } from '../data/dates';
import type { People } from '../data/people';
import type { FamilyDate } from '../data/types';
import { useSettings } from '../app/settings';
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
import { TopBar } from '../ui/components';
import { eventsByDay, monthGrid, upcomingEvents, type FamilyEvent } from './events';
import { COUNTRY_INFO, holidaysByDay, upcomingHolidays, type Holiday } from './holidays';
import { AddToCalendarCard, MessageButton } from './GioReminders';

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
const same = (a: SolarDate, b: SolarDate) =>
  a.day === b.day && a.month === b.month && a.year === b.year;

export function CalendarScreen() {
  const t = useT();
  const { lang, country, extraCountries, customHolidays } = useSettings();
  const prefs = useMemo(
    () => ({ country, extraCountries, customHolidays }),
    [country, extraCountries, customHolidays],
  );
  const weekdays = t('weekdaysShort').split(',');
  const navigate = useNavigate();
  const fam = useCurrentFamily();
  const people: People = fam.status === 'ready' ? fam.people : NO_PEOPLE;
  const today = todaySolar();
  const [ym, setYm] = useState({ y: today.year, m: today.month });
  const [selected, setSelected] = useState<SolarDate>(today);
  const [convert, setConvert] = useState<FamilyDate>({ cal: 'l' });

  const grid = useMemo(() => monthGrid(ym.y, ym.m), [ym]);
  const events = useMemo(() => eventsByDay(people, ym.y, ym.m), [people, ym]);
  const upcoming = useMemo(() => upcomingEvents(people, today, 30), [people, today.day]); // eslint-disable-line react-hooks/exhaustive-deps
  const holidays = useMemo(() => holidaysByDay(prefs, ym.y, ym.m), [prefs, ym]);
  const upcomingHol = useMemo(() => upcomingHolidays(prefs, today, 30), [prefs, today.day]); // eslint-disable-line react-hooks/exhaustive-deps
  const upcomingAll = [
    ...upcoming.map((e) => ({ at: e.date, e, h: undefined })),
    ...upcomingHol.map((h) => ({ at: h.date, e: undefined, h })),
  ].sort((a, b) => a.at.year - b.at.year || a.at.month - b.at.month || a.at.day - b.at.day);

  // another month in view: its own events, since "upcoming" always counts from today (QA 1.5)
  const otherMonth = ym.y !== today.year || ym.m !== today.month;
  const monthAll = otherMonth
    ? [...new Set([...events.keys(), ...holidays.keys()])]
        .sort((a, b) => a - b)
        .flatMap((day) => [
          ...(holidays.get(day) ?? []).map((h) => ({ e: undefined, h })),
          ...(events.get(day) ?? []).map((e) => ({ e, h: undefined })),
        ])
    : [];

  const move = (delta: number) => {
    const m0 = ym.m - 1 + delta;
    const y = ym.y + Math.floor(m0 / 12);
    const m = (((m0 % 12) + 12) % 12) + 1;
    setYm({ y, m });
  };

  const firstLunar = grid.find((c) => c.inMonth)!.lunar;
  const lastLunar = [...grid].reverse().find((c) => c.inMonth)!.lunar;
  const lunarRange =
    firstLunar.month === lastLunar.month && firstLunar.year === lastLunar.year
      ? `${lunarMonthName(firstLunar.month, firstLunar.leap, lang)} ${yearCanChi(firstLunar.year)}`
      : `${lunarMonthName(firstLunar.month, firstLunar.leap, lang)} – ${lunarMonthName(lastLunar.month, lastLunar.leap, lang)} ${yearCanChi(lastLunar.year)}`;

  const selLunar = solarToLunar(selected.day, selected.month, selected.year);
  const selHolidays =
    selected.year === ym.y && selected.month === ym.m
      ? (holidays.get(selected.day) ?? [])
      : (holidaysByDay(prefs, selected.year, selected.month).get(selected.day) ?? []);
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
      <div className="cal-head">
        <button
          className="icon-btn"
          aria-label={t('prevMonth')}
          data-testid="prev-month"
          onClick={() => move(-1)}
        >
          ‹
        </button>
        <div className="cal-title">
          <div data-testid="month-title">
            {t('monthTitle', { m: ym.m, y: ym.y, month: MONTHS_EN[ym.m - 1] })}
          </div>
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

      <div className="cal-grid" data-testid="cal-grid">
        {weekdays.map((w, i) => (
          <div key={w} className={`cal-wd${i === 6 ? ' sun' : ''}`}>
            {w}
          </div>
        ))}
        {grid.map((c) => {
          const hol = lunarHoliday(c.lunar);
          const evs = c.inMonth ? (events.get(c.date.day) ?? []) : [];
          const hols = c.inMonth ? (holidays.get(c.date.day) ?? []) : [];
          const holCls = hols.some((x) => x.kind === 'tet')
            ? 'hol-tet'
            : hols.length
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
      <div className="cal-legend muted small">
        <span>
          <i className="dot gio" /> {t('gio')}
        </span>
        <span>
          <i className="dot bday" /> {t('birthdayShort')}
        </span>
        <span>
          <b className="leg-ram">15</b> {t('ram')}
        </span>
        <span>
          <b className="leg-tet">1</b> {t('tet')}
        </span>
        <span>
          <b className="leg-hol">1</b> {t('holiday')}
        </span>
      </div>
      {(ym.y !== today.year || ym.m !== today.month) && (
        <button
          className="btn secondary"
          onClick={() => {
            setYm({ y: today.year, m: today.month });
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

      {otherMonth && (
        <section className="list" data-testid="month-list">
          <h3 className="section-title">{t('inMonth', { m: ym.m, y: ym.y })}</h3>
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

      {(fam.status === 'ready' || upcomingHol.length > 0) && (
        <section className="list" data-testid="upcoming-list">
          <h3 className="section-title">{t('upcoming30')}</h3>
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
      </section>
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

function HolidayRow({ h, withDate }: { h: Holiday & { until?: SolarDate }; withDate?: boolean }) {
  const { lang } = useSettings();
  const flag = h.country === 'custom' ? '⭐' : COUNTRY_INFO[h.country].flag;
  const when = h.until
    ? `${h.date.day}/${h.date.month} – ${h.until.day}/${h.until.month}`
    : `${h.date.day}/${h.date.month}`;
  return (
    <div
      className={`hol-row${h.kind === 'tet' ? ' tet' : ''}`}
      data-testid={`holiday-${h.country}`}
    >
      <span aria-hidden>{flag}</span>
      <span>
        {h.name[lang]}
        {withDate && <span className="sub">{when}</span>}
      </span>
    </div>
  );
}
