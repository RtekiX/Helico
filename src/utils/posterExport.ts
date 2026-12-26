import { Platform, Share } from 'react-native';
import {
  JAPAN_ISLAND_PATHS,
  aggregateMapData,
} from '../data/japanGeo';
import { EventItem } from '../types/event';
import { parseDateParts } from './date';
import { copyText } from './clipboard';
import { parseDisplayTitle } from './titleFormat';
import { YearReviewSummary, formatYearReviewShareText } from './yearReview';

export type PosterExportTheme = 'light' | 'dark';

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

/**
 * Single crisp concave 4-point star (mirrors SoraStarMark).
 */
function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  color: string
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.quadraticCurveTo(r * 0.08, -r * 0.08, r, 0);
  ctx.quadraticCurveTo(r * 0.08, r * 0.08, 0, r);
  ctx.quadraticCurveTo(-r * 0.08, r * 0.08, -r, 0);
  ctx.quadraticCurveTo(-r * 0.08, -r * 0.08, 0, -r);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/**
 * Minimalist circular colophon stamp (mirrors SoraMedallion):
 * 1 thin circle + 3 cardinal ticks + Sora 300Light year + 1 tiny 4-point star at 12 o'clock.
 */
function drawColophonStamp(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  yearText: string,
  ringColor: string,
  starColor: string,
  inkColor: string,
  fontDisplay: string
) {
  ctx.save();
  ctx.strokeStyle = ringColor;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();

  // Cardinal ticks (3, 6, 9 o'clock)
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx + r - 6, cy);
  ctx.lineTo(cx + r, cy);
  ctx.moveTo(cx, cy + r - 6);
  ctx.lineTo(cx, cy + r);
  ctx.moveTo(cx - r, cy);
  ctx.lineTo(cx - r + 6, cy);
  ctx.stroke();

  drawFourPointStar(ctx, cx, cy - r + 1, 7.5, starColor);

  ctx.textAlign = 'center';
  ctx.font = `300 ${Math.round(r * 0.72)}px ${fontDisplay}`;
  ctx.fillStyle = inkColor;
  ctx.fillText(yearText, cx, cy + Math.round(r * 0.24));
  ctx.restore();
}

/**
 * Generates a 1080px-wide 「空織 · Soraori」Exhibition Monograph annual poster PNG:
 * - Mirrors & elevates the beloved MemoriesScreen editorial chapter catalog
 * - Airy horizontal month chapter headers (`10月 · 连战 3 天 ────── 东京 · 3`)
 * - 2-tier rich typography per show (primary + optional DAY pill + subtitle + venue)
 * - Silver Chime vertical thread for <=3 day runs; clean thin stem for solo shows
 * - Minimalist circular colophon stamp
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
    const monthGroups: {
      month: number;
      runDays: number;
      cities: string[];
      items: typeof asc;
      inRun: Set<number>;
    }[] = [];

    for (const item of asc) {
      let g = monthGroups[monthGroups.length - 1];
      if (!g || g.month !== item.month) {
        g = { month: item.month, runDays: 1, cities: [], items: [], inRun: new Set() };
        monthGroups.push(g);
      }
      g.items.push(item);
      if (item.cityLabel && !g.cities.includes(item.cityLabel)) {
        g.cities.push(item.cityLabel);
      }
    }

    for (const g of monthGroups) {
      let maxRun = 1;
      let curRun = 1;
      for (let i = 1; i < g.items.length; i += 1) {
        if (dayDiffUtc(g.items[i - 1].date, g.items[i].date) <= 3) {
          g.inRun.add(i - 1);
          g.inRun.add(i);
          curRun += 1;
          if (curRun > maxRun) maxRun = curRun;
        } else {
          curRun = 1;
        }
      }
      g.runDays = maxRun;
    }

    // Dynamic canvas height tailored to editorial rhythm
    const W = 1080;
    const padX = 84;
    const chapterHeadH = 62;
    const chapterGap = 28;
    const itemHeight = (ev: EventItem) => {
      const p = parseDisplayTitle(ev.title);
      return p.secondary ? (ev.venue ? 112 : 90) : (ev.venue ? 88 : 66);
    };
    const listH = monthGroups.reduce(
      (sum, g) =>
        sum +
        chapterHeadH +
        g.items.reduce((s, it) => s + itemHeight(it.event), 0) +
        chapterGap,
      0
    );
    const H = Math.max(1680, 460 + listH + 210);

    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return 'failed';

    // Calm atmospheric sky / twilight gradient (zero inner double border box!)
    const bgGrad = ctx.createLinearGradient(0, 0, W * 0.4, H);
    if (isDark) {
      bgGrad.addColorStop(0, '#141B2D');
      bgGrad.addColorStop(0.55, '#1B2438');
      bgGrad.addColorStop(1, '#26314F');
    } else {
      bgGrad.addColorStop(0, '#F8FBFF');
      bgGrad.addColorStop(0.45, '#EAF3FC');
      bgGrad.addColorStop(1, '#F2F6FC');
    }
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Gentle top-left sunlight / skylight glow
    const flare = ctx.createRadialGradient(140, 20, 20, 140, 20, 620);
    if (isDark) {
      flare.addColorStop(0, 'rgba(155, 198, 245, 0.22)');
      flare.addColorStop(1, 'rgba(20, 27, 45, 0)');
    } else {
      flare.addColorStop(0, 'rgba(255, 250, 236, 0.85)');
      flare.addColorStop(1, 'rgba(248, 251, 255, 0)');
    }
    ctx.fillStyle = flare;
    ctx.fillRect(0, 0, W, 680);

    const ink = isDark ? '#F4F8FF' : '#1D292F';
    const sub = isDark ? 'rgba(220, 232, 248, 0.78)' : '#4F606B';
    const muted = isDark ? 'rgba(184, 198, 216, 0.56)' : '#7D8E9C';
    const rule = isDark ? 'rgba(206, 222, 245, 0.16)' : 'rgba(116, 142, 178, 0.22)';
    const accent = isDark ? '#9E8FFF' : '#5F4E94';
    const threadCol = isDark ? 'rgba(158, 143, 255, 0.56)' : 'rgba(95, 78, 148, 0.40)';
    const stemCol = isDark ? 'rgba(206, 222, 245, 0.22)' : 'rgba(116, 142, 178, 0.30)';

    // Masthead
    let curY = 128;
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

    curY += 50;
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

    // Floating Japan Constellation Map (top-right, no gray box)
    if (typeof Path2D !== 'undefined') {
      ctx.save();
      const mapSize = 278;
      const mapScale = mapSize / 260;
      ctx.translate(W - padX - mapSize + 12, 102);
      ctx.scale(mapScale, mapScale);
      ctx.translate(-48, -16);

      const mFill = isDark ? 'rgba(208, 224, 246, 0.08)' : 'rgba(123, 176, 236, 0.14)';
      const mStroke = isDark ? 'rgba(208, 224, 246, 0.34)' : 'rgba(79, 96, 107, 0.26)';
      for (const ik of ['hokkaido', 'honshu', 'shikoku', 'kyushu'] as const) {
        const p = new Path2D(JAPAN_ISLAND_PATHS[ik]);
        ctx.fillStyle = mFill;
        ctx.fill(p);
        ctx.strokeStyle = mStroke;
        ctx.lineWidth = 1.1;
        ctx.stroke(p);
      }

      const mapData = aggregateMapData(
        mapEvents ?? summary.manifestEvents,
        'attended'
      );
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = isDark ? 'rgba(184,198,216,0.40)' : 'rgba(95,78,148,0.34)';
      ctx.lineWidth = 1.2;
      for (const arc of mapData.tripArcs) {
        ctx.stroke(new Path2D(arc.pathD));
      }
      ctx.setLineDash([]);

      for (const pin of mapData.mappedPins) {
        const g = pin.geo!;
        const pr = Math.min(7, 4.4 + (pin.totalCount - 1) * 0.55);
        ctx.beginPath();
        ctx.arc(g.x, g.y, pr * 1.9, 0, Math.PI * 2);
        ctx.fillStyle = isDark ? 'rgba(158,143,255,0.24)' : 'rgba(95,78,148,0.16)';
        ctx.fill();
        drawFourPointStar(ctx, g.x, g.y, pr * 1.2, accent);
      }
      ctx.restore();
    }

    // Diamond hairline rule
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
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.strokeRect(-6, -6, 12, 12);
    ctx.restore();

    curY += 46;

    // Editorial Chapter Month Catalog
    const dayColX = padX + 26;
    const stemX = padX + 86;
    const bodyX = stemX + 34;

    for (const grp of monthGroups) {
      const isRun = grp.runDays >= 2;
      const monthLabel = `${grp.month}月`;
      ctx.textAlign = 'left';
      ctx.font = `300 40px ${fontDisplay}`;
      ctx.fillStyle = isRun ? accent : ink;
      ctx.fillText(monthLabel, padX, curY + 34);
      let ruleStart = padX + ctx.measureText(monthLabel).width + 18;

      if (isRun) {
        const runText = `· 连战 ${grp.runDays} 天`;
        ctx.font = `500 22px ${fontSans}`;
        ctx.fillStyle = accent;
        ctx.fillText(runText, ruleStart - 4, curY + 29);
        ruleStart += ctx.measureText(runText).width + 14;
      }

      const cityRight =
        grp.items.length >= 2
          ? `${grp.cities.join(' · ')} · ${grp.items.length}`
          : grp.cities.join(' · ');
      ctx.textAlign = 'right';
      ctx.font = `400 22px ${fontSans}`;
      ctx.fillStyle = muted;
      ctx.fillText(cityRight, W - padX, curY + 29);
      const ruleEnd = W - padX - ctx.measureText(cityRight).width - 18;

      if (ruleEnd > ruleStart + 16) {
        ctx.strokeStyle = isRun ? threadCol : rule;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(ruleStart, curY + 22);
        ctx.lineTo(ruleEnd, curY + 22);
        ctx.stroke();
      }

      curY += chapterHeadH;

      for (let i = 0; i < grp.items.length; i += 1) {
        const it = grp.items[i];
        const parsed = parseDisplayTitle(it.event.title);
        const rowH = itemHeight(it.event);
        const dd = it.monthDay.split('/')[1] ?? it.monthDay;
        const isInRun = grp.inRun.has(i);
        const connectedPrev =
          i > 0 && isInRun && grp.inRun.has(i - 1) && dayDiffUtc(grp.items[i - 1].date, it.date) <= 3;
        const connectedNext =
          i < grp.items.length - 1 &&
          isInRun &&
          grp.inRun.has(i + 1) &&
          dayDiffUtc(it.date, grp.items[i + 1].date) <= 3;

        const midY = curY + 24;

        // Date rail
        ctx.textAlign = 'center';
        ctx.font = `500 28px ${fontMono}`;
        ctx.fillStyle = isDark ? 'rgba(232,241,252,0.88)' : '#1D292F';
        ctx.fillText(dd, dayColX, curY + 32);
        ctx.font = `400 18px ${fontSans}`;
        ctx.fillStyle = muted;
        ctx.fillText(it.weekday, dayColX, curY + 56);

        // Silver Chime vertical thread / solo stem
        if (connectedPrev) {
          ctx.strokeStyle = threadCol;
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(stemX, curY - 12);
          ctx.lineTo(stemX, midY);
          ctx.stroke();
        }
        if (connectedNext) {
          ctx.strokeStyle = threadCol;
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(stemX, midY);
          ctx.lineTo(stemX, curY + rowH + 12);
          ctx.stroke();
        }
        if (isInRun) {
          ctx.save();
          ctx.translate(stemX, midY);
          ctx.rotate(Math.PI / 4);
          ctx.fillStyle = isDark ? '#1B2438' : '#F2F7FD';
          ctx.fillRect(-6, -6, 12, 12);
          ctx.strokeStyle = accent;
          ctx.lineWidth = 2.4;
          ctx.strokeRect(-6, -6, 12, 12);
          ctx.restore();
        } else {
          ctx.strokeStyle = stemCol;
          ctx.lineWidth = 2.6;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(stemX, curY + 14);
          ctx.lineTo(stemX, curY + 52);
          ctx.stroke();
        }

        // Primary title + optional DAY badge
        ctx.textAlign = 'left';
        ctx.font = `600 29px ${fontBold}`;
        ctx.fillStyle = ink;
        const badgeText = parsed.badge ? parsed.badge.replace(/ · .*/, '') : '';
        const badgeSpace = badgeText ? 96 : 0;
        const maxTitleW = W - padX - bodyX - badgeSpace;
        const titleFit = fitText(ctx, parsed.primary, maxTitleW);
        ctx.fillText(titleFit, bodyX, curY + 34);

        if (badgeText) {
          const bx = bodyX + ctx.measureText(titleFit).width + 14;
          ctx.font = `500 18px ${fontMono}`;
          const bw = ctx.measureText(badgeText).width + 18;
          ctx.fillStyle = isDark ? 'rgba(158, 143, 255, 0.22)' : '#ECEAF6';
          ctx.beginPath();
          ctx.roundRect(bx, curY + 10, bw, 29, 8);
          ctx.fill();
          ctx.fillStyle = accent;
          ctx.fillText(badgeText, bx + 9, curY + 31);
        }

        let lineY = curY + 62;
        if (parsed.secondary) {
          const subStr = [parsed.secondary, grp.cities.length > 1 ? it.cityLabel : null]
            .filter(Boolean)
            .join(' · ');
          ctx.font = `400 23px ${fontSans}`;
          ctx.fillStyle = sub;
          ctx.fillText(fitText(ctx, subStr, W - padX - bodyX), bodyX, lineY);
          lineY += 29;
        }
        if (it.venue) {
          ctx.font = `400 20px ${fontSans}`;
          ctx.fillStyle = muted;
          ctx.fillText(fitText(ctx, it.venue, W - padX - bodyX), bodyX, lineY);
        }

        curY += rowH;

        if (!connectedNext && i < grp.items.length - 1) {
          ctx.strokeStyle = rule;
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(bodyX, curY - 4);
          ctx.lineTo(W - padX, curY - 4);
          ctx.stroke();
        }
      }

      curY += chapterGap;
    }

    // Colophon Footer
    const footY = H - 168;
    ctx.strokeStyle = rule;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(padX, footY);
    ctx.lineTo(W - padX, footY);
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.font = `600 28px ${fontBold}`;
    ctx.fillStyle = ink;
    const topV = summary.topVenues[0];
    ctx.fillText(
      topV ? `代表会场 · ${topV.venue}` : `主要城市 · ${summary.topCity ?? '日本'}`,
      padX,
      footY + 62
    );
    ctx.font = `400 22px ${fontMono}`;
    ctx.fillStyle = muted;
    const bits = [`周末场 ${summary.cadence.weekendPercent}%`];
    if (summary.longestStreak && summary.longestStreak.days >= 2) {
      bits.push(`最长连战 ${summary.longestStreak.days} 天`);
    }
    ctx.fillText(bits.join(' · '), padX, footY + 98);

    // Minimalist Circular Colophon Stamp
    const yy = summary.scope === 'all' ? 'ALL' : String(summary.scope).slice(-2);
    drawColophonStamp(
      ctx,
      W - padX - 44,
      footY + 72,
      44,
      yy,
      isDark ? 'rgba(206,222,245,0.44)' : 'rgba(79,96,107,0.32)',
      accent,
      ink,
      fontDisplay
    );

    const dataUrl = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `flashguide-${summary.scope === 'all' ? 'all' : summary.scope}-monograph.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    return 'downloaded';
  } catch {
    const ok = await copyText(formatYearReviewShareText(summary));
    return ok ? 'copied' : 'failed';
  }
}
