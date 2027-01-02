import { useMemo, useState } from 'react';
import type { CurrentFamily } from '../data/current';
import { formatFamilyDate } from '../data/dates';
import { applyFamilyUpdates, randomId } from '../data/families';
import {
  parseBackup,
  planImport,
  suggestMatches,
  type ImportConflict,
  type ParsedBackup,
} from '../data/importFamily';
import { inverseUpdates, lifespan, type People } from '../data/people';
import type { FamilyDate, Gender } from '../data/types';
import { useT, type MessageKey } from '../i18n';
import { createLogger } from '../lib/logger';
import { Modal } from '../ui/components';
import { showToast } from '../ui/toast';

const log = createLogger('import');

const FIELD: Record<ImportConflict['field'], MessageKey> = {
  birth: 'fieldBirth',
  death: 'fieldDeath',
  gender: 'gender',
  place: 'fieldPlace',
  note: 'fieldNote',
  fatherId: 'fieldFather',
  motherId: 'fieldMother',
  order: 'fieldOrder',
};

const label = (people: People, id: string) => {
  const p = people[id];
  if (!p) return id;
  const life = lifespan(p);
  return life ? `${p.name} (${life})` : p.name;
};

/** For admins: adds the people of a backup file, joining matches to people already here. */
export function ImportBackup({ fam }: { fam: CurrentFamily }) {
  const t = useT();
  const [file, setFile] = useState<ParsedBackup | null>(null);
  const [links, setLinks] = useState<Record<string, string>>({});

  const pick = async (f: File | undefined) => {
    if (!f) return;
    const parsed = parseBackup(await f.text());
    if (typeof parsed === 'string') {
      const msg = {
        'not-json': 'importNotJson',
        'not-backup': 'importNotBackup',
        empty: 'importEmpty',
      } as const;
      showToast(t(msg[parsed]));
      return;
    }
    setLinks(suggestMatches(fam.people, parsed.people));
    setFile(parsed);
  };

  return (
    <section className="field">
      <span>📥 {t('importTitle')}</span>
      <label className="btn secondary" data-testid="import-json">
        {t('importButton')}
        <input
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(e) => {
            pick(e.target.files?.[0]).catch((err) => log.error('read failed', err));
            e.target.value = '';
          }}
        />
      </label>
      <span className="muted small">{t('importHint')}</span>
      {file && (
        <ImportDialog
          fam={fam}
          file={file}
          links={links}
          setLinks={setLinks}
          onClose={() => setFile(null)}
        />
      )}
    </section>
  );
}

function ImportDialog({
  fam,
  file,
  links,
  setLinks,
  onClose,
}: {
  fam: CurrentFamily;
  file: ParsedBackup;
  links: Record<string, string>;
  setLinks: (l: Record<string, string>) => void;
  onClose: () => void;
}) {
  const t = useT();
  const ours = fam.people;
  const theirs = file.people;
  const [busy, setBusy] = useState(false);
  const [addFrom, setAddFrom] = useState('');
  const [addTo, setAddTo] = useState('');

  const byName = (people: People) =>
    Object.keys(people).sort((a, b) => people[a].name.localeCompare(people[b].name, 'vi'));
  const oursSorted = useMemo(() => byName(ours), [ours]);
  const theirsSorted = useMemo(() => byName(theirs), [theirs]);
  const usedOurs = new Set(Object.values(links));

  // preview with stand-in ids; the real ids are minted at import time
  const preview = useMemo(() => {
    let i = 0;
    return planImport(ours, theirs, links, () => `preview${++i}xxxx`, 0);
  }, [ours, theirs, links]);

  const setLink = (from: string, to: string) => {
    const next = { ...links };
    if (to) next[from] = to;
    else delete next[from];
    setLinks(next);
  };

  const show = (c: ImportConflict, v: unknown) => {
    if (c.field === 'birth' || c.field === 'death') return formatFamilyDate(v as FamilyDate);
    if (c.field === 'fatherId' || c.field === 'motherId')
      return label({ ...ours, ...theirs }, v as string);
    if (c.field === 'gender')
      return t(({ m: 'male', f: 'female', u: 'gender' } as const)[v as Gender]);
    return String(v);
  };

  const run = async () => {
    setBusy(true);
    const plan = planImport(ours, theirs, links, () => randomId(12), Date.now());
    const undo = inverseUpdates(ours, plan.updates);
    try {
      await applyFamilyUpdates(fam.id!, plan.updates);
      showToast(t('importDone', { added: plan.added.length, merged: plan.merged.length }), {
        label: t('undo'),
        onClick: () => {
          applyFamilyUpdates(fam.id!, undo).then(
            () => showToast(t('undone')),
            (e) => {
              log.error('undo failed', e);
              showToast(t('saveError'));
            },
          );
        },
      });
      onClose();
    } catch (e) {
      log.error('import failed', e);
      showToast(t('saveError'));
      setBusy(false);
    }
  };

  return (
    <Modal onClose={busy ? undefined : onClose}>
      <h2>{t('importTitle')}</h2>
      <p className="muted small" data-testid="import-summary">
        {t('importFileSummary', { name: file.name, n: Object.keys(theirs).length })}
      </p>

      <h3>{t('importLinksTitle')}</h3>
      <p className="muted small">{t('importLinksHint')}</p>
      <div className="stack" data-testid="import-links">
        {theirsSorted
          .filter((id) => links[id])
          .map((id) => (
            <label key={id} className="field">
              <span>{label(theirs, id)}</span>
              <select value={links[id]} onChange={(e) => setLink(id, e.target.value)}>
                <option value="">{t('importAsNew')}</option>
                {oursSorted
                  .filter((o) => o === links[id] || !usedOurs.has(o))
                  .map((o) => (
                    <option key={o} value={o}>
                      {label(ours, o)}
                    </option>
                  ))}
              </select>
            </label>
          ))}
      </div>

      <div className="field">
        <span>{t('importAddLink')}</span>
        <select
          aria-label={t('importPickFile')}
          value={addFrom}
          onChange={(e) => setAddFrom(e.target.value)}
          data-testid="import-add-from"
        >
          <option value="">{t('importPickFile')}</option>
          {theirsSorted
            .filter((id) => !links[id])
            .map((id) => (
              <option key={id} value={id}>
                {label(theirs, id)}
              </option>
            ))}
        </select>
        <select
          aria-label={t('importPickOurs')}
          value={addTo}
          onChange={(e) => setAddTo(e.target.value)}
          data-testid="import-add-to"
        >
          <option value="">{t('importPickOurs')}</option>
          {oursSorted
            .filter((o) => !usedOurs.has(o))
            .map((o) => (
              <option key={o} value={o}>
                {label(ours, o)}
              </option>
            ))}
        </select>
        <button
          type="button"
          className="btn secondary"
          disabled={!addFrom || !addTo}
          onClick={() => {
            setLink(addFrom, addTo);
            setAddFrom('');
            setAddTo('');
          }}
        >
          🔗 {t('importAddLink')}
        </button>
      </div>

      <p data-testid="import-plan">
        {t('importPlan', { added: preview.added.length, merged: preview.merged.length })}
      </p>

      {preview.conflicts.length > 0 && (
        <>
          <h3>{t('importConflictsTitle')}</h3>
          <ul className="small" data-testid="import-conflicts">
            {preview.conflicts.map((c) => (
              <li key={`${c.id}-${c.field}`}>
                <b>{ours[c.id]?.name}</b> · {t(FIELD[c.field])}: {show(c, c.ours)} (
                {t('importOurs')}) · {show(c, c.theirs)} ({t('importTheirs')})
              </li>
            ))}
          </ul>
        </>
      )}

      <div className="stack">
        <button className="btn" disabled={busy} onClick={run} data-testid="import-confirm">
          📥 {t('importConfirm', { n: Object.keys(theirs).length })}
        </button>
        <button className="btn secondary" disabled={busy} onClick={onClose}>
          {t('cancel')}
        </button>
      </div>
    </Modal>
  );
}
