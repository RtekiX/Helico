import { Platform, Share } from 'react-native';
import {
  JAPAN_ISLAND_PATHS,
  aggregateMapData,
} from '../data/japanGeo';
import { EventItem } from '../types/event';
import { parseDateParts } from './date';
import { copyText } from './clipboard';
import { formatPosterEntryTitle } from './titleFormat';
import { YearReviewSummary, formatYearReviewShareText } from './yearReview';

export type PosterExportTheme = 'light' | 'dark';

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function fitText(ctx: CanvasRenderingContext2D, text: string, maxW: number): string {
  if (ctx.measureText(text).width <= maxW) return text;
  let t = text;
  while (t.length > 3 && ctx.measureText(`${t}…`).width > maxW) {
    t = t.slice(0, -1);
  }
  return `${t}…`;
}

function dayDiffUtc(a: string, b: string): number {
  const pa = parseDateParts(a);
  const pb = parseDateParts(b);
  if (!pa || !pb) return 999;
  return Math.abs(
    Math.round(
      (Date.UTC(pa.year, pa.month - 1, pa.day) -
        Date.UTC(pb.year, pb.month - 1, pb.day)) /
        86_400_000
    )
  );
}

function drawEightPointStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  color: string,
  centerColor: string
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.lineTo(r * 0.16, -r * 0.25);
  ctx.lineTo(r, 0);
  ctx.lineTo(r * 0.16, r * 0.25);
  ctx.lineTo(0, r);
  ctx.lineTo(-r * 0.16, r * 0.25);
  ctx.lineTo(-r, 0);
  ctx.lineTo(-r * 0.16, -r * 0.25);
  ctx.closePath();
  ctx.fill();

  ctx.rotate(Math.PI / 4);
  const sr = r * 0.68;
  ctx.beginPath();
  ctx.moveTo(0, -sr);
  ctx.lineTo(sr * 0.16, -sr * 0.25);
  ctx.lineTo(sr, 0);
  ctx.lineTo(sr * 0.16, sr * 0.25);
  ctx.lineTo(0, sr);
  ctx.lineTo(-sr * 0.16, sr * 0.25);
  ctx.lineTo(-sr, 0);
  ctx.lineTo(-sr * 0.16, -sr * 0.25);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = centerColor;
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.22);
  ctx.lineTo(r * 0.22, 0);
  ctx.lineTo(0, r * 0.22);
  ctx.lineTo(-r * 0.22, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/**
 * Generates a 1080px-wide 「空織 · Soraori」collectible annual poster PNG:
 * - Single-column month-grouped chronological setlist (01-12)
 * - ZERO FG-2026-JP-014, ZERO flight/sightseeing accounting disclaimers
 * - Silver Chime vertical thread ONLY for true consecutive runs (<= 3 days)
 * - Brushed-silver 8-point Pilgrimage Medallion (✦ 26)
 */
export async function exportYearReviewPoster(
  summary: YearReviewSummary,
  theme: PosterExportTheme,
  mapEvents?: EventItem[]
): Promise<'downloaded' | 'shared' | 'copied' | 'failed'> {
  if (Platform.OS !== 'web' || typeof document === 'undefined') {
    const text = formatYearReviewShareText(summary);
    try {
      await Share.share({ message: text });
      return 'shared';
    } catch {
      const ok = await copyText(text);
      return ok ? 'copied' : 'failed';
    }
  }

  try {
    const isDark = theme === 'dark';
    const fontDisplay = '"Sora_300Light", "Sora", "Zen Kaku Gothic New", "PingFang SC", sans-serif';
    const fontSans = '"Manrope_500Medium", "Manrope", "Zen Kaku Gothic New", "PingFang SC", "Microsoft YaHei UI", sans-serif';
    const fontBold = '"Manrope_600SemiBold", "Manrope", "Zen Kaku Gothic New", "PingFang SC", "Microsoft YaHei UI", sans-serif';
    const fontMono = '"IBMPlexMono_400Regular", "IBM Plex Mono", ui-monospace, monospace';

    // Group chronologically (ASC) by month
    const asc = [...summary.chronicleEvents].sort((a, b) =>
      a.date.localeCompare(b.date)
    );
    const monthGroups: { month: number; isPeak: boolean; items: typeof asc }[] = [];
    for (const item of asc) {
      let g = monthGroups[monthGroups.length - 1];
      if (!g || g.month !== item.month) {
        g = {
          month: item.month,
          isPeak:
            summary.peakMonthCount >= 2 &&
            summary.peakMonths.includes(item.month) &&
            summary.peakMonths.length === 1,
          items: [],
        };
        monthGroups.push(g);
      }
      g.items.push(item);
    }

    const W = 1080;
    const padX = 88;
    const rowH = 48;
    const groupGap = 24;
    const listH =
      monthGroups.reduce((sum, g) => sum + g.items.length * rowH + groupGap, 0) + 24;
    const H = Math.min(2600, Math.max(1520, 460 + listH + 220));

    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return 'failed';

    // Base clear-sky / twilight gradient
    const bgGrad = ctx.createLinearGradient(0, 0, W * 0.4, H);
    if (isDark) {
      bgGrad.addColorStop(0, '#141B2D');
      bgGrad.addColorStop(0.55, '#1D253E');
      bgGrad.addColorStop(1, '#222947');
    } else {
      bgGrad.addColorStop(0, '#F8FBFF');
      bgGrad.addColorStop(0.55, '#E8F2FC');
      bgGrad.addColorStop(1, '#EDF1FA');
    }
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Subtle upper-left sky / sun flare
    const flare = ctx.createRadialGradient(120, 40, 20, 120, 40, 560);
    if (isDark) {
      flare.addColorStop(0, 'rgba(155, 198, 245, 0.20)');
      flare.addColorStop(1, 'rgba(20, 27, 45, 0)');
    } else {
      flare.addColorStop(0, 'rgba(255, 250, 236, 0.85)');
      flare.addColorStop(1, 'rgba(248, 251, 255, 0)');
    }
    ctx.fillStyle = flare;
    ctx.fillRect(0, 0, W, 620);

    // Brushed-silver filigree inner frame + corner 8-point stars
    const frameColor = isDark ? 'rgba(206, 222, 245, 0.24)' : 'rgba(116, 142, 178, 0.28)';
    roundRectPath(ctx, 32, 32, W - 64, H - 64, 34);
    ctx.strokeStyle = frameColor;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    const cornerColor = isDark ? '#C8D8EE' : '#8BA1BA';
    drawEightPointStar(ctx, 56, 56, 9, cornerColor, '#D6A54B');
    drawEightPointStar(ctx, W - 56, 56, 9, cornerColor, '#D6A54B');
    drawEightPointStar(ctx, 56, H - 56, 9, cornerColor, '#D6A54B');
    drawEightPointStar(ctx, W - 56, H - 56, 9, cornerColor, '#D6A54B');

    const ink = isDark ? '#F2F7FF' : '#1D292F';
    const sub = isDark ? 'rgba(220, 232, 248, 0.72)' : '#4F606B';
    const muted = isDark ? 'rgba(184, 198, 216, 0.56)' : '#7D8E9C';
    const rule = isDark ? 'rgba(206, 222, 245, 0.14)' : 'rgba(116, 142, 178, 0.20)';
    const peakColor = isDark ? '#A496FF' : '#5F4E94';
    const threadColor = isDark ? 'rgba(164, 150, 255, 0.52)' : 'rgba(95, 78, 148, 0.42)';

    // Masthead
    let curY = 124;
    ctx.textAlign = 'left';
    ctx.font = `500 22px ${fontMono}`;
    ctx.fillStyle = muted;
    ctx.fillText(
      summary.scope === 'all' ? '巡礼年报' : `${summary.scope} 巡礼年报`,
      padX,
      curY
    );

    curY += 132;
    ctx.font = `300 144px ${fontDisplay}`;
    ctx.fillStyle = ink;
    ctx.fillText(
      summary.scope === 'all' ? '全部' : String(summary.scope),
      padX - 4,
      curY
    );

    curY += 48;
    ctx.font = `500 34px ${fontSans}`;
    ctx.fillStyle = sub;
    ctx.fillText(isDark ? '星夜巡礼' : '晴空巡礼', padX, curY);

    curY += 40;
    ctx.font = `400 24px ${fontMono}`;
    ctx.fillStyle = muted;
    ctx.fillText(
      `${summary.totalEvents} 场现场 · ${summary.cityBreakdown.length} 座城`,
      padX,
      curY
    );

    // Floating Japan Archipelago Star Map (top-right, ZERO gray box!)
    if (typeof Path2D !== 'undefined') {
      ctx.save();
      const mapSize = 290;
      const mapScale = mapSize / 260;
      ctx.translate(W - padX - mapSize + 10, 96);
      ctx.scale(mapScale, mapScale);
      ctx.translate(-48, -16);

      const mFill = isDark ? 'rgba(208, 224, 246, 0.08)' : 'rgba(123, 176, 236, 0.14)';
      const mStroke = isDark ? 'rgba(208, 224, 246, 0.36)' : 'rgba(79, 96, 107, 0.28)';
      for (const ik of ['hokkaido', 'honshu', 'shikoku', 'kyushu'] as const) {
        const p = new Path2D(JAPAN_ISLAND_PATHS[ik]);
        ctx.fillStyle = mFill;
        ctx.fill(p);
        ctx.strokeStyle = mStroke;
        ctx.lineWidth = 1.2;
        ctx.stroke(p);
      }

      const mapData = aggregateMapData(
        mapEvents ?? summary.manifestEvents,
        'attended'
      );
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = isDark ? 'rgba(184,198,216,0.42)' : 'rgba(95,78,148,0.34)';
      ctx.lineWidth = 1.2;
      for (const arc of mapData.tripArcs) {
        ctx.stroke(new Path2D(arc.pathD));
      }
      ctx.setLineDash([]);

      for (const pin of mapData.mappedPins) {
        const g = pin.geo!;
        const pr = Math.min(7, 4.4 + (pin.totalCount - 1) * 0.55);
        ctx.beginPath();
        ctx.arc(g.x, g.y, pr * 2.1, 0, Math.PI * 2);
        ctx.fillStyle = isDark ? 'rgba(164,150,255,0.26)' : 'rgba(95,78,148,0.16)';
        ctx.fill();
        drawEightPointStar(ctx, g.x, g.y, pr * 1.2, peakColor, '#D6A54B');
      }
      ctx.restore();
    }

    // Diamond Hairline Divider
    curY += 56;
    ctx.strokeStyle = rule;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(padX, curY);
    ctx.lineTo(W / 2 - 18, curY);
    ctx.moveTo(W / 2 + 18, curY);
    ctx.lineTo(W - padX, curY);
    ctx.stroke();

    ctx.save();
    ctx.translate(W / 2, curY);
    ctx.rotate(Math.PI / 4);
    ctx.strokeStyle = peakColor;
    ctx.lineWidth = 2;
    ctx.strokeRect(-6, -6, 12, 12);
    ctx.restore();

    curY += 52;

    // Single-Column Month-Grouped Setlist
    for (let gi = 0; gi < monthGroups.length; gi += 1) {
      const grp = monthGroups[gi];
      const monthLabel = String(grp.month).padStart(2, '0');

      ctx.textAlign = 'left';
      ctx.font = grp.isPeak ? `600 28px ${fontDisplay}` : `300 28px ${fontDisplay}`;
      ctx.fillStyle = grp.isPeak ? peakColor : muted;
      ctx.fillText(monthLabel, padX, curY + 6);

      if (grp.isPeak) {
        drawEightPointStar(ctx, padX + 48, curY - 4, 8, peakColor, '#D6A54B');
      }

      // Vertical Silver Chime thread ONLY for consecutive runs (<= 3 days)
      const inRun = new Set<number>();
      for (let i = 1; i < grp.items.length; i += 1) {
        if (dayDiffUtc(grp.items[i - 1].date, grp.items[i].date) <= 3) {
          inRun.add(i - 1);
          inRun.add(i);
        }
      }

      const dayX = padX + 94;
      const nodeX = dayX + 54;
      const titleX = nodeX + 26;
      const maxTitleW = W - padX - titleX - 90;

      for (let i = 0; i < grp.items.length; i += 1) {
        const it = grp.items[i];
        const ry = curY + i * rowH;
        const dd = it.monthDay.split('/')[1] ?? it.monthDay;

        // Connected vertical line segment ONLY between consecutive <=3d items
        if (
          i > 0 &&
          inRun.has(i) &&
          inRun.has(i - 1) &&
          dayDiffUtc(grp.items[i - 1].date, it.date) <= 3
        ) {
          ctx.strokeStyle = threadColor;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(nodeX, ry - rowH + 6);
          ctx.lineTo(nodeX, ry - 4);
          ctx.stroke();
        }

        ctx.textAlign = 'left';
        ctx.font = `400 22px ${fontMono}`;
        ctx.fillStyle = muted;
        ctx.fillText(dd, dayX, ry + 5);

        if (inRun.has(i)) {
          ctx.save();
          ctx.translate(nodeX, ry - 2);
          ctx.rotate(Math.PI / 4);
          ctx.fillStyle = peakColor;
          ctx.fillRect(-4.5, -4.5, 9, 9);
          ctx.restore();
        }

        ctx.font = `500 25px ${fontBold}`;
        ctx.fillStyle = ink;
        const displayTitle = formatPosterEntryTitle(it.event.title);
        ctx.fillText(fitText(ctx, displayTitle, maxTitleW), titleX, ry + 6);

        ctx.textAlign = 'right';
        ctx.font = `400 22px ${fontSans}`;
        ctx.fillStyle = muted;
        ctx.fillText(it.cityLabel, W - padX, ry + 5);
      }

      curY += grp.items.length * rowH;
      if (gi < monthGroups.length - 1) {
        curY += 6;
        ctx.strokeStyle = rule;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(padX, curY);
        ctx.lineTo(W - padX, curY);
        ctx.stroke();
        curY += groupGap + 12;
      }
    }

    // Colophon Footer (ZERO flight/sightseeing accounting disclaimer!)
    const footY = H - 148;
    ctx.strokeStyle = rule;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(padX, footY);
    ctx.lineTo(W - padX, footY);
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.font = `600 26px ${fontBold}`;
    ctx.fillStyle = ink;
    const topV = summary.topVenues[0];
    ctx.fillText(
      topV ? `代表会场 · ${topV.venue}` : `主要城市 · ${summary.topCity ?? '日本'}`,
      padX,
      footY + 56
    );
    ctx.font = `400 21px ${fontMono}`;
    ctx.fillStyle = muted;
    const bits = [`周末场 ${summary.cadence.weekendPercent}%`];
    if (summary.longestStreak && summary.longestStreak.days >= 2) {
      bits.push(`最长连战 ${summary.longestStreak.days} 天`);
    }
    ctx.fillText(bits.join(' · '), padX, footY + 92);

    // Sterling-Silver 8-Point Pilgrimage Medallion
    const mx = W - padX - 48;
    const my = footY + 66;
    ctx.strokeStyle = isDark ? 'rgba(206,222,245,0.48)' : 'rgba(95,78,148,0.36)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(mx, my, 46, 0, Math.PI * 2);
    ctx.stroke();
    drawEightPointStar(
      ctx,
      mx,
      my,
      38,
      isDark ? 'rgba(164,150,255,0.28)' : 'rgba(95,78,148,0.16)',
      'transparent'
    );
    ctx.beginPath();
    ctx.arc(mx, my, 18, 0, Math.PI * 2);
    ctx.fillStyle = isDark ? '#1B2438' : '#F4F8FD';
    ctx.fill();
    ctx.strokeStyle = peakColor;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.font = `300 20px ${fontDisplay}`;
    ctx.fillStyle = ink;
    const yy = summary.scope === 'all' ? 'ALL' : String(summary.scope).slice(-2);
    ctx.fillText(yy, mx, my + 7);

    const dataUrl = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `flashguide-${summary.scope === 'all' ? 'all' : summary.scope}-soraori.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    return 'downloaded';
  } catch {
    const ok = await copyText(formatYearReviewShareText(summary));
    return ok ? 'copied' : 'failed';
  }
}
