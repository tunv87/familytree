import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { searchPeople, spousesOf } from '../data/people';
import { withSiblingLinks } from '../data/siblings';
import { clanIndex, clanName, linkedClans, sameSurnameAsAnother, unattached } from './clans';
import { clanUrl } from './treeLinks';
import { useT } from '../i18n';
import { load, save } from '../lib/storage';
import { TopBar } from '../ui/components';
import { FamilyGate } from '../family/useFamilyGate';
import { useSettings } from '../app/settings';
import { kinship } from '../data/kinship';
import { useThumbs } from '../data/photos';
import { kinBadge } from './card';
import { CARD_H, layoutTree, PHOTO_CARD_W, type GenerationRow } from './layout';
import { PanZoom, type PanZoomHandle, type View } from './PanZoom';
import { PdfDialog } from './PdfDialog';
import { TreeSvg } from './TreeSvg';
import type { CurrentFamily } from '../data/current';

export function TreeScreen() {
  const t = useT();
  // a new view (another clan, or back) starts fresh: centred on the person it was opened for
  const [params] = useSearchParams();
  const view = params.get('root') ?? '';
  return <FamilyGate title={t('tree')}>{(fam) => <TreeView key={view} fam={fam} />}</FamilyGate>;
}

function TreeView({ fam }: { fam: CurrentFamily & { isAdmin: boolean } }) {
  const t = useT();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const rootId = params.get('root');
  const focusParam = params.get('focus');
  const people = fam.people;
  const thumbs = useThumbs();
  const key = `collapsed:${fam.id}`;
  const [collapsed, setCollapsed] = useState<Set<string>>(
    () => new Set(load<{ ids: string[] }>(key, { ids: [] }).ids),
  );
  const [focusId, setFocusId] = useState<string | null>(focusParam);
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [printing, setPrinting] = useState(false);
  const pz = useRef<PanZoomHandle>(null);

  const layout = useMemo(
    () =>
      layoutTree(people, {
        collapsed,
        rootId: rootId ?? undefined,
        cardW: PHOTO_CARD_W,
        generations: fam.generations,
      }),
    [people, collapsed, rootId, fam.generations],
  );
  // dòng họ: a clan other than the main one, opened from a spouse's "↗ Họ nhà ngoại" (QA 2.2)
  const clans = clanIndex(withSiblingLinks(people, false));
  const primary = layout.primaryRoot;
  const current = layout.clanRoot ?? primary;
  const clanView =
    rootId && rootId === layout.clanRoot && rootId !== primary && clans.roots.includes(rootId)
      ? rootId
      : null;
  const fromParam = params.get('from');
  const backClan = fromParam && people[fromParam] && fromParam !== clanView ? fromParam : primary;
  // the person who links this clan to the one we came from (Thu, wife of Quốc Bảo)
  const bridge =
    focusParam &&
    clans.clanOf.get(focusParam) === clanView &&
    spousesOf(people, focusParam).some((sp) => clans.clanOf.get(sp) !== clanView)
      ? people[focusParam]
      : null;
  const openClan = (id: string, root: string) => navigate(clanUrl(people, root, id, current));
  const goBackToClan = () => {
    if (!backClan) return;
    // centre on the husband / wife who links the two clans
    const spouse =
      focusParam && spousesOf(people, focusParam).find((s) => clans.clanOf.get(s) === backClan);
    openClan(spouse || backClan, backClan);
  };
  const switchable = primary ? [primary, ...linkedClans(people, primary)] : [];
  // "Họ Lê", or "Nhánh ông Nguyễn Quang Liệu" when another clan here has the same surname
  // `short`: "Nhánh ông Liệu" for the top bar, where the full name would take five lines
  const clanLabel = (root: string, short = false) => {
    if (!sameSurnameAsAnother(people, root, switchable))
      return t('clanTitle', { clan: clanName(people, root) });
    const p = people[root];
    const name = (short ? p?.name.trim().split(/\s+/).pop() : p?.name) ?? '';
    return t(p?.gender === 'f' ? 'branchOfMs' : 'branchOfMr', { name });
  };
  const clanTitle = clanView ? clanLabel(clanView) : null;
  // added but linked to nobody in the main tree (Phase 5, 7a)
  const loose = useMemo(
    () => (rootId ? [] : unattached(withSiblingLinks(people, false))),
    [people, rootId],
  );

  // danh xưng on every card once the viewer has said who they are ("Đây là tôi")
  const { me: meMap, region } = useSettings();
  const meId = fam.id && meMap?.[fam.id] && people[meMap[fam.id]] ? meMap[fam.id] : null;
  const badges = useMemo(() => {
    const out: Record<string, string> = {};
    if (!meId) return out;
    for (const n of layout.nodes) {
      if (n.id === meId) continue;
      const b = kinBadge(kinship(people, meId, n.id, region));
      if (b) out[n.id] = b;
    }
    return out;
  }, [layout, people, meId, region]);
  const nodeOf = (id: string | null) => (id ? layout.nodes.find((n) => n.id === id) : undefined);
  // on a phone, once the viewer has said who they are, open on their own card, close enough
  // to read (0.9); "Toàn cây" still shows everything (QA 3.2)
  const onPhone = typeof window !== 'undefined' && window.innerWidth < 640;
  // "Xoay ngang điện thoại": only while the screen is upright; hides again on rotate/resize
  const portrait = usePortrait();
  const meNode = !focusParam && onPhone ? nodeOf(meId) : undefined;
  const initialNode = nodeOf(focusParam) ?? meNode;

  const toggle = (id: string) => {
    const next = new Set(collapsed);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setCollapsed(next);
    save(key, { ids: [...next] });
  };

  const focus = (id: string) => {
    // someone of another clan (found by search): open that clan's tree, centred on them
    const clan = clans.clanOf.get(id);
    if (clan && layout.otherClans.includes(clan)) {
      navigate(clanUrl(people, clan, id, current));
      return;
    }
    // make sure the person is visible: expand every collapsed ancestor
    const next = new Set(collapsed);
    let changed = false;
    const expandUp = (x: string) => {
      const p = people[x];
      for (const par of [p?.fatherId, p?.motherId]) {
        if (par && people[par]) {
          if (next.delete(par)) changed = true;
          expandUp(par);
        }
      }
    };
    expandUp(id);
    if (changed) {
      setCollapsed(next);
      save(key, { ids: [...next] });
    }
    setFocusId(id);
    setSearching(false);
    setQuery('');
    // wait for the new layout before centring
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const n = layoutTree(people, {
          collapsed: next,
          rootId: rootId ?? undefined,
          cardW: PHOTO_CARD_W,
        }).nodes.find((x) => x.id === id);
        if (n) pz.current?.centerOn(n.x + PHOTO_CARD_W / 2, n.y + CARD_H / 2, 1);
      }),
    );
  };

  const results = query.trim() ? searchPeople(people, query, fam.generations).slice(0, 6) : [];
  const count = Object.keys(people).length;

  return (
    <main className="screen tree-screen">
      {printing && (
        <PdfDialog
          people={people}
          rootId={rootId ?? undefined}
          generations={fam.generations}
          viewing={
            clanView
              ? t('printingView', {
                  view: bridge
                    ? t('familyOfView', { clan: clanTitle!, name: bridge.name })
                    : clanTitle!,
                })
              : undefined
          }
          title={
            clanView
              ? `${fam.family!.meta.name} — ${clanTitle}`
              : rootId && people[rootId]
                ? `${fam.family!.meta.name} — ${t('branchOf', { name: people[rootId].name })}`
                : fam.family!.meta.name
          }
          onClose={() => setPrinting(false)}
        />
      )}
      <TopBar
        title={
          (clanView && clanLabel(clanView, true)) ||
          (rootId && people[rootId] ? t('branchOf', { name: people[rootId].name }) : t('tree'))
        }
        right={
          <div className="topbar-actions">
            <button
              className="icon-btn"
              aria-label={t('printPdf')}
              data-label={t('printShort')}
              data-testid="print"
              onClick={() => setPrinting(true)}
            >
              🖨️
            </button>
            <button
              className="icon-btn"
              aria-label={t('search')}
              data-label={t('searchShort')}
              data-testid="tree-search-toggle"
              onClick={() => setSearching((s) => !s)}
            >
              🔍
            </button>
          </div>
        }
      />
      {clanView && (
        <div className="clan-banner" data-testid="clan-banner">
          {backClan && (
            <button className="btn secondary" data-testid="clan-back" onClick={goBackToClan}>
              {backClan === primary && sameSurnameAsAnother(people, backClan, switchable)
                ? t('backToMain')
                : t('backTo', { label: clanLabel(backClan) })}
            </button>
          )}
          <span className="clan-viewing" data-testid="clan-viewing">
            {bridge
              ? t('viewingFamilyOf', { clan: clanTitle!, name: bridge.name })
              : t('viewingClan', { clan: clanTitle! })}
          </span>
          {/* with only two clans the button above already switches between them */}
          {switchable.length > 2 && (
            <select
              className="text-input clan-switch"
              aria-label={t('switchClan')}
              data-testid="clan-switch"
              value={clanView}
              onChange={(e) => openClan(e.target.value, e.target.value)}
            >
              {switchable.map((c) => (
                <option key={c} value={c}>
                  {t('clanPeople', { clan: clanLabel(c), n: clans.size.get(c) ?? 0 })}
                </option>
              ))}
            </select>
          )}
        </div>
      )}
      {loose.length > 0 && (
        <details className="loose-note" data-testid="unattached">
          <summary>⚠️ {t('unattached', { n: loose.length })}</summary>
          <p className="muted small">{t('unattachedHint')}</p>
          <ul>
            {loose.map((id) => (
              <li key={id}>
                <button
                  className="link-btn"
                  data-testid={`unattached-${id}`}
                  onClick={() => navigate(`/p/${id}`, { state: { from: '/tree' } })}
                >
                  {people[id].name}
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}
      {searching && (
        <div className="tree-search">
          <input
            className="text-input"
            type="search"
            autoFocus
            value={query}
            placeholder={t('search')}
            data-testid="tree-search"
            onChange={(e) => setQuery(e.target.value)}
          />
          {results.length > 0 && (
            <ul className="tree-results" aria-label={t('searchResults')} data-popup>
              {results.map((id) => (
                <li key={id}>
                  <button onClick={() => focus(id)} data-testid={`result-${id}`}>
                    {people[id].name}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {count > 0 && layout.width > layout.height * 2 && portrait && (
        <div className="muted small center" data-testid="rotate-hint">
          📱↻ {t('rotateHint')}
        </div>
      )}
      {count === 0 ? (
        <div className="center grow muted">{t('emptyFamily')}</div>
      ) : (
        <div className="tree-wrap">
          <PanZoom
            width={layout.width}
            height={layout.height}
            handleRef={pz}
            rail={(view) => <GenRail rows={layout.generations} view={view} />}
            initial={
              initialNode
                ? {
                    x: initialNode.x + PHOTO_CARD_W / 2,
                    y: initialNode.y + CARD_H / 2,
                    scale: meNode ? 0.9 : 1,
                  }
                : null
            }
          >
            <TreeSvg
              layout={layout}
              people={people}
              focusId={focusId}
              onSelect={(id) => {
                // ← on the profile comes back here, centred on that person (P2)
                const back = new URLSearchParams(params);
                back.set('focus', id);
                navigate(`/p/${id}`, { state: { from: `/tree?${back}` } });
              }}
              onToggle={toggle}
              onPortal={openClan}
              thumbs={thumbs}
              badges={badges}
              meId={meId}
            />
          </PanZoom>
          <div className="tree-controls">
            <button
              className="icon-btn"
              aria-label={t('zoomIn')}
              onClick={() => pz.current?.zoomBy(1.4)}
            >
              ＋
            </button>
            <button
              className="icon-btn"
              aria-label={t('zoomOut')}
              onClick={() => pz.current?.zoomBy(1 / 1.4)}
            >
              －
            </button>
            <button
              className="icon-btn"
              aria-label={t('howToCall')}
              title={t('howToCall')}
              data-testid="tree-how-to-call"
              onClick={() => navigate(meId ? `/kinship?a=${meId}` : '/kinship')}
            >
              🗣️
            </button>
            <button
              className="icon-btn"
              aria-label={t('fullView')}
              data-testid="fit"
              onClick={() => pz.current?.fit()}
            >
              ⤢
            </button>
            {collapsed.size > 0 && (
              <button
                className="icon-btn"
                aria-label={t('expandAll')}
                data-testid="expand-all"
                onClick={() => {
                  setCollapsed(new Set());
                  save(key, { ids: [] });
                }}
              >
                ⇕
              </button>
            )}
          </div>
          {rootId && !clanView && (
            <button className="btn secondary tree-whole" onClick={() => setParams({})}>
              🌳 {t('wholeTree')}
            </button>
          )}
        </div>
      )}
    </main>
  );
}

/** "Đời 1", "Đời 2"… beside each row, wherever the tree is dragged or zoomed (QA 2.1). */
function GenRail({ rows, view }: { rows: GenerationRow[]; view: View }) {
  const t = useT();
  return (
    <>
      {rows.map((g) => (
        <div
          key={g.yTop}
          className="gen-label"
          style={{ top: view.y + g.yCenter * view.s }}
          title={t('genCount', { n: g.genNumber, count: g.count })}
          data-testid={`gen-${g.genNumber}`}
        >
          <span className="gen-long">{t('genLabel', { n: g.genNumber })}</span>
          <span className="gen-short" aria-hidden>
            {t('genChip', { n: g.genNumber })}
          </span>
        </div>
      ))}
    </>
  );
}

function usePortrait() {
  const query = '(orientation: portrait)';
  const [portrait, setPortrait] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setPortrait(mq.matches);
    mq.addEventListener('change', on);
    window.addEventListener('resize', on);
    return () => {
      mq.removeEventListener('change', on);
      window.removeEventListener('resize', on);
    };
  }, []);
  return portrait;
}
