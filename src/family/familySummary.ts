/**
 * Phase 4: what a family can take away from the app.
 *  - "Tóm tắt dòng họ": a PNG card (portrait or square) with the clan's name, hometown,
 *    generations, members and a QR code to the family, to post in a Zalo group or print;
 *  - a JSON backup of the whole family, for the people who look after it.
 */
import QRCode from 'qrcode';
import { familyGenerations } from '../data/generations';
import type { Family } from '../data/types';
import { findRoots } from '../tree/clans';

export interface FamilySummary {
  name: string;
  /** the founder's place, else the place most people share; '' when nobody has one */
  place: string;
  generations: number;
  members: number;
}

export function familySummary(family: Pick<Family, 'meta' | 'people'>): FamilySummary {
  const people = family.people ?? {};
  const gens = Object.values(familyGenerations(family));
  const generations = gens.length ? Math.max(...gens) - Math.min(...gens) + 1 : 0;
  const root = findRoots(people)[0];
  let place = (root && people[root]?.place?.trim()) || '';
  if (!place) {
    const count = new Map<string, number>();
    for (const p of Object.values(people)) {
      const pl = p.place?.trim();
      if (pl) count.set(pl, (count.get(pl) ?? 0) + 1);
    }
    place = [...count].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] ?? '';
  }
  return { name: family.meta.name, place, generations, members: Object.keys(people).length };
}

/** "ho-nguyen" from "Họ Nguyễn" */
export function slug(s: string, fallback = 'gia-pha'): string {
  return (
    s
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/gi, 'd')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 40) || fallback
  );
}

export function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** The backup: everything needed to rebuild the family elsewhere (no account ids). */
export function familyBackup(id: string, family: Family, now = new Date()) {
  return {
    app: 'giaphagiadinh.com',
    format: 1,
    exportedAt: now.toISOString(),
    familyId: id,
    // the owner's account id is left out with the admins'
    meta: {
      name: family.meta.name,
      createdAt: family.meta.createdAt,
      ...(family.meta.topGeneration ? { topGeneration: family.meta.topGeneration } : {}),
    },
    people: family.people ?? {},
  };
}

export function backupFileName(name: string, now = new Date()): string {
  const d = now.toISOString().slice(0, 10);
  return `gia-pha-${slug(name)}-${d}.json`;
}

export type CardShape = 'portrait' | 'square';

const CREAM = '#fbf6ec';
const RED = '#a8322d';
const INK = '#1f2937';
const MUTED = '#59606b';
const GOLD = '#c9952b';
const FONT = "'Nunito', 'Segoe UI', Roboto, Arial, sans-serif";

export interface CardText {
  eyebrow: string;
  place: (p: string) => string;
  generations: string;
  members: string;
  scan: string;
}

/** Draws the card; returns the canvas (1080 wide: what Zalo and Facebook show sharply). */
export async function drawSummaryCard(
  s: FamilySummary,
  url: string,
  shape: CardShape,
  text: CardText,
): Promise<HTMLCanvasElement> {
  const W = 1080;
  const H = shape === 'portrait' ? 1350 : 1080;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  await Promise.all(
    ['800', '700', '600'].map((w) => document.fonts?.load(`${w} 40px Nunito`).catch(() => null)),
  );

  g.fillStyle = CREAM;
  g.fillRect(0, 0, W, H);
  // double red frame with gold corners, like the cover of a gia phả book
  g.strokeStyle = RED;
  g.lineWidth = 14;
  g.strokeRect(30, 30, W - 60, H - 60);
  g.lineWidth = 3;
  g.strokeRect(56, 56, W - 112, H - 112);
  g.fillStyle = GOLD;
  for (const [x, y] of [
    [56, 56],
    [W - 56, 56],
    [56, H - 56],
    [W - 56, H - 56],
  ]) {
    g.beginPath();
    g.arc(x, y, 9, 0, Math.PI * 2);
    g.fill();
  }

  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  const square = shape === 'square';
  let y = square ? 150 : 175;
  g.fillStyle = RED;
  g.font = `800 34px ${FONT}`;
  spaced(g, text.eyebrow.toUpperCase(), W / 2, y, 8);

  // the clan's name, on up to two lines, as large as fits
  y += square ? 95 : 120;
  g.fillStyle = INK;
  let size = square ? 92 : 104;
  let lines = wrap(g, s.name, W - 220, size);
  while ((lines.length > 2 || lines.some((l) => measure(g, l, size) > W - 220)) && size > 48) {
    size -= 4;
    lines = wrap(g, s.name, W - 220, size);
  }
  g.font = `800 ${size}px ${FONT}`;
  for (const l of lines.slice(0, 2)) {
    g.fillText(l, W / 2, y);
    y += size * 1.15;
  }
  y -= size * 1.15;

  if (s.place) {
    y += square ? 60 : 75;
    g.fillStyle = MUTED;
    g.font = `600 38px ${FONT}`;
    g.fillText(text.place(s.place), W / 2, y, W - 220);
  }

  // two numbers side by side
  y += square ? 120 : 130;
  const stats: [number, string][] = [
    [s.generations, text.generations],
    [s.members, text.members],
  ];
  stats.forEach(([n, label], i) => {
    const x = W / 2 + (i === 0 ? -200 : 200);
    g.fillStyle = RED;
    g.font = `800 ${square ? 84 : 96}px ${FONT}`;
    g.fillText(String(n), x, y);
    g.fillStyle = MUTED;
    g.font = `700 34px ${FONT}`;
    g.fillText(label, x, y + 50);
  });
  g.strokeStyle = GOLD;
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(W / 2, y - (square ? 66 : 80));
  g.lineTo(W / 2, y + 55);
  g.stroke();

  // QR on a white tile
  const qrSize = square ? 290 : 400;
  const qrY = y + (square ? 95 : 120);
  const qr = document.createElement('canvas');
  await QRCode.toCanvas(qr, url, {
    width: qrSize,
    margin: 1,
    errorCorrectionLevel: 'M',
    color: { dark: INK, light: '#ffffff' },
  });
  g.fillStyle = '#ffffff';
  roundRect(g, W / 2 - qrSize / 2 - 22, qrY - 22, qrSize + 44, qrSize + 44, 26);
  g.fill();
  g.drawImage(qr, W / 2 - qrSize / 2, qrY, qrSize, qrSize);

  g.fillStyle = INK;
  g.font = `700 34px ${FONT}`;
  g.fillText(text.scan, W / 2, qrY + qrSize + 80, W - 220);
  g.fillStyle = RED;
  g.font = `800 30px ${FONT}`;
  g.fillText('giaphagiadinh.com', W / 2, H - 92);
  return c;
}

function measure(g: CanvasRenderingContext2D, s: string, size: number) {
  g.font = `800 ${size}px ${FONT}`;
  return g.measureText(s).width;
}

function wrap(g: CanvasRenderingContext2D, s: string, max: number, size: number): string[] {
  const out: string[] = [];
  let line = '';
  for (const w of s.split(/\s+/)) {
    const next = line ? `${line} ${w}` : w;
    if (line && measure(g, next, size) > max) {
      out.push(line);
      line = w;
    } else line = next;
  }
  if (line) out.push(line);
  return out;
}

function spaced(g: CanvasRenderingContext2D, s: string, x: number, y: number, gap: number) {
  const chars = [...s];
  const widths = chars.map((ch) => g.measureText(ch).width);
  const total = widths.reduce((a, b) => a + b, 0) + gap * (chars.length - 1);
  let cx = x - total / 2;
  g.textAlign = 'left';
  chars.forEach((ch, i) => {
    g.fillText(ch, cx, y);
    cx += widths[i] + gap;
  });
  g.textAlign = 'center';
}

function roundRect(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
