import { useRef, useState } from 'react';
import { getCurrentId, shareUrl } from '../data/current';
import { todaySolar } from '../data/dates';
import type { People } from '../data/people';
import { useT } from '../i18n';
import { createLogger } from '../lib/logger';
import { Modal } from '../ui/components';
import { showToast } from '../ui/toast';
import type { FamilyEvent } from './events';
import { useSettings } from '../app/settings';
import {
  buildGioCalendar,
  gioMessage,
  gioPeopleCount,
  icsFileName,
  REMINDER_YEARS,
} from './reminders';

const log = createLogger('reminders');

/** "Để điện thoại tự nhắc ngày giỗ": one tap adds every giỗ of the next 10 years to the phone. */
export function AddToCalendarCard({
  people,
  familyName,
  familyId,
}: {
  people: People;
  familyName: string;
  familyId: string;
}) {
  const t = useT();
  const { customHolidays } = useSettings();
  const today = todaySolar();
  const count = gioPeopleCount(people, today);
  const [gio, setGio] = useState(true);
  const [birthdays, setBirthdays] = useState(false);
  const [own, setOwn] = useState(false);
  const hasBirthdays = Object.values(people).some((p) => !p.deceased && p.birth?.d && p.birth.m);
  if (count === 0 && !hasBirthdays) return null;
  const nothing = !(gio && count) && !birthdays && !(own && customHolidays.length);
  const onlyGio = gio && count > 0 && !birthdays && !(own && customHolidays.length);
  const add = () => {
    try {
      const ics = buildGioCalendar(people, familyName, today, familyId, REMINDER_YEARS, {
        gio,
        birthdays,
        custom: own ? customHolidays : [],
      });
      const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = icsFileName(familyName);
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
      showToast(t('calendarFileReady'));
    } catch (e) {
      log.error('calendar file failed', e);
      showToast(t('saveError'));
    }
  };
  return (
    <section className="remind-card" data-testid="remind-card">
      <h2>{t('remindTitle')}</h2>
      <p>{t('remindHint')}</p>
      <div className="ics-options">
        {count > 0 && (
          <label className="check-row">
            <input
              type="checkbox"
              data-testid="ics-gio"
              checked={gio}
              onChange={(e) => setGio(e.target.checked)}
            />
            <span>{t('icsGio', { n: REMINDER_YEARS })}</span>
          </label>
        )}
        {hasBirthdays && (
          <label className="check-row">
            <input
              type="checkbox"
              data-testid="ics-birthdays"
              checked={birthdays}
              onChange={(e) => setBirthdays(e.target.checked)}
            />
            <span>{t('icsBirthdays')}</span>
          </label>
        )}
        {/* always offered (Phase 6); greyed out until the user has a holiday of their own */}
        <label className={customHolidays.length ? 'check-row' : 'check-row disabled'}>
          <input
            type="checkbox"
            data-testid="ics-own"
            disabled={!customHolidays.length}
            checked={own && customHolidays.length > 0}
            onChange={(e) => setOwn(e.target.checked)}
          />
          <span>
            {t('icsOwn')}
            {!customHolidays.length && (
              <>
                <br />
                <span className="muted small" data-testid="ics-own-hint">
                  {t('icsOwnNone')}
                </span>
              </>
            )}
          </span>
        </label>
      </div>
      <button className="btn" data-testid="add-to-calendar" disabled={nothing} onClick={add}>
        📅 {onlyGio ? t('remindButton', { n: count }) : t('remindButtonAll')}
      </button>
    </section>
  );
}

/** "Nhắn cả nhà qua Zalo" under a giỗ. */
export function MessageButton({ e, people }: { e: FamilyEvent; people: People }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        className="btn secondary small-btn"
        data-testid={`message-${e.personId}`}
        onClick={() => setOpen(true)}
      >
        💬 {t('messageFamily')}
      </button>
      {open && <MessageSheet e={e} people={people} onClose={() => setOpen(false)} />}
    </>
  );
}

function MessageSheet({
  e,
  people,
  onClose,
}: {
  e: FamilyEvent;
  people: People;
  onClose: () => void;
}) {
  const t = useT();
  const [text, setText] = useState(() => gioMessage(e, people, shareUrl(getCurrentId() ?? '')));
  const area = useRef<HTMLTextAreaElement>(null);
  const canShare = typeof navigator.share === 'function';

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      showToast(t('messageCopied'));
    } catch {
      area.current?.select();
      showToast(t('copyFailed'));
    }
  };
  const share = async () => {
    try {
      await navigator.share({ text });
      onClose();
    } catch (err) {
      // the user closed the share sheet: nothing to do
      if ((err as Error)?.name !== 'AbortError') await copy();
    }
  };

  return (
    <Modal onClose={onClose}>
      <h2>{t('messageFamily')}</h2>
      <label className="field">
        <span>{t('messageEditable')}</span>
        <textarea
          ref={area}
          className="text-input"
          rows={6}
          value={text}
          data-testid="message-text"
          onChange={(ev) => setText(ev.target.value)}
        />
      </label>
      <div className="stack">
        {canShare && (
          <button className="btn share-btn" data-testid="message-share" onClick={share}>
            {t('messageShare')}
          </button>
        )}
        <button className="btn secondary" data-testid="message-copy" onClick={copy}>
          📋 {t('messageCopy')}
        </button>
        <button className="btn secondary" onClick={onClose}>
          {t('close')}
        </button>
      </div>
    </Modal>
  );
}
