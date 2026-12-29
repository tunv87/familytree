import type { KeyboardEvent } from 'react';
import { t } from '../i18n';
import type { People } from '../data/people';
import { GENDER_ICON } from '../ui/Avatar';
import { cardContent, cardSubtitle, LINE_H, SUB_H } from './card';
import type { Person } from '../data/types';
import { CARD_H, type TreeLayout, type TreeNode } from './layout';

/** Draws a laid-out tree. Colours come from CSS classes (see .tree-* in styles.css). */
export function TreeSvg({
  layout,
  people,
  focusId,
  onSelect,
  onToggle,
  onPortal,
  thumbs = {},
  badges = {},
  meId = null,
}: {
  layout: TreeLayout;
  people: People;
  /** small photos by person id (cards with room for a photo show them) */
  thumbs?: Record<string, string>;
  /** danh xưng labels by person id, when the viewer has said who they are */
  badges?: Record<string, string>;
  /** the viewer's own card ("Bạn") */
  meId?: string | null;
  focusId?: string | null;
  onSelect: (id: string) => void;
  onToggle: (id: string) => void;
  /** opens the clan of a spouse who married in from another clan of the file */
  onPortal?: (id: string, rootId: string) => void;
}) {
  const CARD_W = layout.cardW;
  return (
    <svg
      className="tree-svg"
      width={layout.width}
      height={layout.height}
      viewBox={`0 0 ${layout.width} ${layout.height}`}
      data-testid="tree-svg"
    >
      {/* a faint dashed line between two generations (QA 2.1) */}
      <g className="tree-gen-sep" aria-hidden>
        {layout.generations.slice(1).map((g, i) => {
          const y = (layout.generations[i].yBottom + g.yTop) / 2;
          return <line key={g.yTop} x1={0} y1={y} x2={layout.width} y2={y} />;
        })}
      </g>
      <g className="tree-lines">
        {layout.lines.map((pts, i) => (
          <polyline
            key={i}
            points={pts.map((p) => p.join(',')).join(' ')}
            className={tone(layout.lineTones[i])}
          />
        ))}
      </g>
      <g className="tree-marriages">
        {layout.marriages.map(([x1, y1, x2, y2], i) => (
          <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} className={tone(layout.marriageTones[i])} />
        ))}
      </g>
      {layout.nodes.map((n) => {
        const p = people[n.id];
        const years = cardSubtitle(p, CARD_W);
        const c = cardContent(p.name, years, CARD_W);
        const isMe = meId === n.id;
        const badge = isMe ? t('you') : badges[n.id];
        const thumb = thumbs[n.id];
        const portal = n.portal && onPortal ? portalLabel(n, p.gender, layout.primaryRoot) : null;
        return (
          // the card and its (−)/(+) are siblings, not nested: two separate buttons for screen
          // readers and keyboards (axe: nested-interactive)
          <g key={n.id} transform={`translate(${n.x},${n.y})`}>
            <g
              className={`tree-card g-${p.gender}${p.deceased ? ' dead' : ''}${n.inLaw ? ' inlaw' : ''}${focusId === n.id ? ' focus' : ''}${isMe ? ' me' : ''}`}
              data-testid={`card-${n.id}`}
              role="button"
              tabIndex={0}
              aria-label={[p.name, ...years, badge].filter(Boolean).join(', ')}
              onClick={() => onSelect(n.id)}
              onKeyDown={onKeys(() => onSelect(n.id))}
            >
              <rect width={CARD_W} height={CARD_H} rx={12} />
              {c.photo && (
                <g className="tree-photo">
                  <circle cx={c.photo.cx} cy={c.photo.cy} r={c.photo.r} />
                  {thumb ? (
                    <>
                      <clipPath id={`clip-${n.id}`}>
                        <circle cx={c.photo.cx} cy={c.photo.cy} r={c.photo.r} />
                      </clipPath>
                      <image
                        href={thumb}
                        x={c.photo.cx - c.photo.r}
                        y={c.photo.cy - c.photo.r}
                        width={c.photo.r * 2}
                        height={c.photo.r * 2}
                        clipPath={`url(#clip-${n.id})`}
                        preserveAspectRatio="xMidYMid slice"
                        data-testid={`tree-photo-${n.id}`}
                      />
                    </>
                  ) : (
                    <text x={c.photo.cx} y={c.photo.cy + 9} className="tree-default" aria-hidden>
                      {GENDER_ICON[p.gender]}
                    </text>
                  )}
                </g>
              )}
              {c.lines.map((l, i) => (
                <text
                  key={i}
                  x={c.textX}
                  y={c.nameY + i * LINE_H}
                  className="tree-name"
                  textAnchor={c.anchor}
                >
                  {l}
                </text>
              ))}
              {years.map((l, i) => (
                <text
                  key={`s${i}`}
                  x={c.textX}
                  y={c.yearsY + i * SUB_H}
                  className="tree-years"
                  textAnchor={c.anchor}
                >
                  {l}
                </text>
              ))}
              {badge && (
                <g
                  className={`tree-badge${isMe ? ' me' : ''}`}
                  transform="translate(10,-20)"
                  data-testid={`badge-${n.id}`}
                >
                  <rect width={badgeWidth(badge)} height={22} rx={11} />
                  <text x={badgeWidth(badge) / 2} y={16} textAnchor="middle">
                    {badge}
                  </text>
                </g>
              )}
            </g>
            {n.hasChildren && (
              <g
                className="tree-toggle"
                transform={`translate(${CARD_W / 2},${CARD_H})`}
                data-testid={`toggle-${n.id}`}
                role="button"
                tabIndex={0}
                aria-label={t(n.collapsed ? 'expandBranch' : 'collapseBranch', { name: p.name })}
                aria-expanded={!n.collapsed}
                onClick={(e) => {
                  e.stopPropagation();
                  onToggle(n.id);
                }}
                onKeyDown={onKeys(() => onToggle(n.id))}
              >
                {/* invisible 44 px hit area around the 22 px button */}
                <circle r={22} className="hit" />
                <circle r={11} />
                <text y={5}>{n.collapsed ? '+' : '−'}</text>
              </g>
            )}
            {portal && (
              <g
                className={`tree-portal${n.tone !== undefined ? ` ${tone(n.tone)}` : ''}`}
                transform={`translate(${(CARD_W - badgeWidth(portal)) / 2},${CARD_H - 11})`}
                data-testid={`portal-${n.id}`}
                role="link"
                tabIndex={0}
                aria-label={`${portal}: ${p.name}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onPortal!(n.id, n.portal!.rootId);
                }}
                onKeyDown={onKeys(() => onPortal!(n.id, n.portal!.rootId))}
              >
                {/* a taller invisible hit area, for fingers */}
                <rect className="hit" x={-4} y={-11} width={badgeWidth(portal) + 8} height={44} />
                <rect width={badgeWidth(portal)} height={22} rx={11} />
                <text x={badgeWidth(portal) / 2} y={16} textAnchor="middle">
                  {portal}
                </text>
              </g>
            )}
          </g>
        );
      })}
    </svg>
  );
}

/** "↗ Họ nhà ngoại (7)" on a wife from another clan; "↗ Về họ chồng" back to the main one. */
export function portalLabel(
  n: TreeNode,
  gender: Person['gender'],
  primaryRoot: string | undefined,
): string | null {
  if (!n.portal) return null;
  if (n.portal.rootId === primaryRoot)
    return t(gender === 'f' ? 'portalBackWife' : 'portalBackHusband');
  return t(gender === 'm' ? 'portalHusband' : 'portalWife', { n: n.portal.count });
}

/** CSS class of one marriage's colour (people with two or more spouses). */
function tone(i: number | undefined): string | undefined {
  return i === undefined ? undefined : `tone-${i % 3}`;
}

/** Enter / Space act like a tap, for keyboard and switch-access users (QA 1.6). */
function onKeys(act: () => void) {
  return (e: KeyboardEvent) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    e.stopPropagation();
    act();
  };
}

/** Width of a danh xưng label (13 px bold; Vietnamese letters are about 7.6 px wide). */
export function badgeWidth(text: string): number {
  return Math.round([...text].length * 7.6 + 18);
}
