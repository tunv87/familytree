import { jsPDF } from 'jspdf';
import type { People } from '../data/people';
import { t } from '../i18n';
import { createLogger } from '../lib/logger';
import type { Generations } from '../data/generations';
import { drawGenLabels, drawTree, FONT, GEN_GUTTER } from './drawTree';
import { CARD_W, layoutTree, PHOTO_CARD_W } from './layout';
import { HEADER_MM, MARGIN_MM, PAPER_MM, planPdf, type Paper, type PdfMode } from './pdfPlan';

const log = createLogger('pdf');
const DPI = 200;
const PX_PER_MM = DPI / 25.4;

export interface PdfOptions {
  people: People;
  rootId?: string;
  /** "đời thứ" by person, for the labels in the left margin */
  generations?: Generations;
  title: string;
  paper: Paper;
  mode: PdfMode;
  /** cards with a small photo (kiểu B) — "Có ảnh" — or names only */
  withPhotos?: boolean;
  /** small photos by person id (JPEG data URLs) */
  thumbs?: Record<string, string>;
  onProgress?: (done: number, total: number) => void;
}

/** Renders the whole tree (ignoring collapsed branches) to a printable PDF. */
export async function exportTreePdf(o: PdfOptions): Promise<{ blob: Blob; pages: number }> {
  // the canvas only draws with fonts that are already loaded
  await Promise.all([
    document.fonts.load(`800 15px Nunito`, 'Nguyễn Việt'),
    document.fonts.load(`400 12px Nunito`, 'Nguyễn Việt'),
  ]);
  const layout = layoutTree(o.people, {
    rootId: o.rootId,
    cardW: o.withPhotos ? PHOTO_CARD_W : CARD_W,
    generations: o.generations,
    gutter: GEN_GUTTER,
  });
  const photos = o.withPhotos
    ? await decodeThumbs(
        layout.nodes.map((n) => n.id),
        o.thumbs ?? {},
      )
    : {};
  const plan = planPdf(layout.width, layout.height, o.paper, o.mode, layout.gutter);
  const [pw, ph] = PAPER_MM[o.paper];
  const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: o.paper, compress: true });
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(pw * PX_PER_MM);
  canvas.height = Math.round(ph * PX_PER_MM);
  const ctx = canvas.getContext('2d')!;
  const printed = new Date().toLocaleDateString('vi-VN');
  const total = plan.pages.length;
  log.info('export', { paper: o.paper, pages: total, scale: plan.scale.toFixed(3) });

  for (const [i, pg] of plan.pages.entries()) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    // header: name on the left, date and sheet number on the right
    ctx.setTransform(PX_PER_MM, 0, 0, PX_PER_MM, 0, 0);
    ctx.fillStyle = '#1f2937';
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left';
    ctx.font = `800 6px ${FONT}`;
    ctx.fillText(o.title, MARGIN_MM, MARGIN_MM + 6);
    ctx.textAlign = 'right';
    ctx.font = `400 3.6px ${FONT}`;
    ctx.fillStyle = '#6b7280';
    const sheet = total > 1 ? t('pdfSheetOf', { i: i + 1, n: total, r: pg.row, c: pg.col }) : '';
    ctx.fillText(`${t('pdfPrinted', { date: printed })}${sheet}`, pw - MARGIN_MM, MARGIN_MM + 6);
    // tree area
    const ax = MARGIN_MM;
    const ay = MARGIN_MM + HEADER_MM;
    // a sheet right of the first column keeps a blank band at its left for the labels
    const band = pg.band * plan.scale;
    ctx.save();
    ctx.beginPath();
    ctx.rect(ax + band, ay, plan.areaW - band, plan.areaH);
    ctx.clip();
    // centre a single-sheet tree horizontally
    const offX = total === 1 ? (plan.areaW - layout.width * plan.scale) / 2 : 0;
    ctx.translate(ax + offX + band, ay);
    ctx.scale(plan.scale, plan.scale);
    ctx.translate(-pg.x, -pg.y);
    drawTree(ctx, layout, o.people, photos);
    ctx.restore();
    if (pg.band > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(ax, ay, band, plan.areaH);
      ctx.clip();
      ctx.translate(ax, ay);
      ctx.scale(plan.scale, plan.scale);
      ctx.translate(0, -pg.y);
      drawGenLabels(ctx, layout);
      ctx.restore();
    }

    if (i > 0) pdf.addPage(o.paper, 'landscape');
    pdf.addImage(canvas.toDataURL('image/jpeg', 0.9), 'JPEG', 0, 0, pw, ph, undefined, 'FAST');
    o.onProgress?.(i + 1, total);
    // let the UI breathe between sheets
    await new Promise((r) => setTimeout(r, 0));
  }
  return { blob: pdf.output('blob'), pages: total };
}

/** Decodes the photos of the people being printed; one that fails just gets the default picture. */
async function decodeThumbs(ids: string[], thumbs: Record<string, string>) {
  const out: Record<string, HTMLImageElement> = {};
  await Promise.all(
    ids
      .filter((id) => thumbs[id])
      .map(async (id) => {
        const img = new Image();
        img.src = thumbs[id];
        try {
          await img.decode();
          out[id] = img;
        } catch {
          log.warn('photo not drawn', id);
        }
      }),
  );
  return out;
}
