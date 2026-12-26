import { Platform, Share } from 'react-native';
import {
  EAST_ASIA_PATHS,
  JAPAN_ISLAND_PATHS,
  aggregateMapData,
  computeDynamicMapViewBox,
} from '../data/japanGeo';
import { EventItem } from '../types/event';
import { formatWeekdayJp, parseDateParts } from './date';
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

function formatNativeChapterCities(cities: string[]): string {
  if (cities.length === 0) return '';
  if (cities.length <= 2) return cities.join(' · ');
  return `${cities[0]} +${cities.length - 1}`;
}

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

function drawTicketIcon(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  color: string
) {
  ctx.save();
  const s = size / 24;
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.9;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(5.8, 6.8);
  ctx.lineTo(18.2, 6.8);
  ctx.arcTo(20.2, 6.8, 20.2, 8.8, 2);
  ctx.lineTo(20.2, 10.1);
  ctx.arc(20.2, 12, 1.9, -Math.PI / 2, Math.PI / 2, true);
  ctx.lineTo(20.2, 15.2);
  ctx.arcTo(20.2, 17.2, 18.2, 17.2, 2);
  ctx.lineTo(5.8, 17.2);
  ctx.arcTo(3.8, 17.2, 3.8, 15.2, 2);
  ctx.lineTo(3.8, 13.9);
  ctx.arc(3.8, 12, 1.9, Math.PI / 2, -Math.PI / 2, true);
  ctx.lineTo(3.8, 8.8);
  ctx.arcTo(3.8, 6.8, 5.8, 6.8, 2);
  ctx.closePath();
  ctx.stroke();
  ctx.setLineDash([1.8, 2.2]);
  ctx.beginPath();
  ctx.moveTo(14, 9.2);
  ctx.lineTo(14, 14.8);
  ctx.stroke();
  ctx.restore();
}

function drawPinIcon(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  color: string
) {
  ctx.save();
  const s = size / 24;
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.9;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(12, 20.2);
  ctx.bezierCurveTo(18.2, 14.8, 18.2, 10.2, 18.2, 10.2);
  ctx.arc(12, 10.1, 6.2, 0, Math.PI, true);
  ctx.bezierCurveTo(5.8, 14.8, 12, 20.2, 12, 20.2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(12, 10.1, 2.1, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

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

  const rawStr = String(yearText).trim();
  const stamped = /^\d{2,4}$/.test(rawStr) ? `'${rawStr.slice(-2)}` : rawStr.slice(0, 3);
  ctx.textAlign = 'center';
  ctx.font = `300 ${Math.round(r * 0.68)}px ${fontDisplay}`;
  ctx.fillStyle = inkColor;
  ctx.fillText(stamped, cx, cy + Math.round(r * 0.23));
  ctx.restore();
}

/**
 * Generates a 1080px-wide 「空織 · 无言之器」v5.0.0 Zero-Language Exhibition Poster PNG:
 * - ZERO Chinese UI chrome, ZERO English UI chrome, ZERO hardcoded 3-letter codes!
 * - Dynamic East-Asia coastline vector star map + Japanese seven-luminaries (月火水木金土日)
 * - Compact 12-month Star-Score constellation + native city chapter catalog + '26 colophon stamp
 */
async function renderPosterCanvas(
  summary: YearReviewSummary,
  theme: PosterExportTheme,
  mapEvents?: EventItem[]
): Promise<HTMLCanvasElement | null> {
  try {
    const isDark = theme === 'dark';
    const fontDisplay = '"Sora_300Light", "Sora", "Zen Kaku Gothic New", "PingFang SC", sans-serif';
    const fontSans = '"Manrope_500Medium", "Manrope", "Zen Kaku Gothic New", "PingFang SC", "Microsoft YaHei UI", sans-serif';
    const fontBold = '"Manrope_600SemiBold", "Manrope", "Zen Kaku Gothic New", "PingFang SC", "Microsoft YaHei UI", sans-serif';
    const fontMono = '"IBMPlexMono_400Regular", "IBM Plex Mono", ui-monospace, monospace';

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
    const H = Math.max(1760, 560 + listH + 200);

    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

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

    // Zero-Chrome Masthead: 2026 + [ticket] 14 · [pin] 5
    let curY = 238;
    ctx.textAlign = 'left';
    ctx.font = `300 148px ${fontDisplay}`;
    ctx.fillStyle = ink;
    ctx.fillText(
      summary.scope === 'all' ? 'ALL' : String(summary.scope),
      padX - 4,
      curY
    );

    curY += 32;
    drawTicketIcon(ctx, padX, curY, 30, sub);
    ctx.font = `500 26px ${fontMono}`;
    ctx.fillStyle = sub;
    const tNum = String(summary.totalEvents);
    ctx.fillText(tNum, padX + 40, curY + 24);
    const sepX = padX + 40 + ctx.measureText(tNum).width + 22;
    ctx.fillStyle = muted;
    ctx.fillText('·', sepX, curY + 23);
    drawPinIcon(ctx, sepX + 26, curY, 30, sub);
    ctx.fillStyle = sub;
    ctx.fillText(String(summary.cityBreakdown.length), sepX + 64, curY + 24);

    // Floating Dynamic East-Asia Coastline Vector Star Map (zero text inside map)
    if (typeof Path2D !== 'undefined') {
      ctx.save();
      const mapData = aggregateMapData(
        mapEvents ?? summary.manifestEvents,
        'attended'
      );
      const allGeoPins = [...mapData.mappedPins, ...mapData.overseasPins];
      const [vx, vy, vw, vh] = computeDynamicMapViewBox(allGeoPins)
        .split(' ')
        .map(Number);
      const boxW = 304;
      const boxH = 264;
      const scale = Math.min(boxW / vw, boxH / vh);
      const offX = W - padX - boxW + (boxW - vw * scale) / 2;
      const offY = 76 + (boxH - vh * scale) / 2;
      ctx.translate(offX, offY);
      ctx.scale(scale, scale);
      ctx.translate(-vx, -vy);

      const scaleFactor = Math.max(1, vw / 280);
      const mFill = isDark ? 'rgba(208, 224, 246, 0.12)' : '#DFEAF6';
      const mStroke = isDark ? 'rgba(208, 224, 246, 0.34)' : 'rgba(79, 96, 107, 0.34)';
      const cStroke = isDark ? 'rgba(208, 224, 246, 0.24)' : 'rgba(79, 96, 107, 0.24)';

      if (mapData.overseasPins.length > 0) {
        const cGrad = ctx.createLinearGradient(-310, 60, -40, 340);
        if (isDark) {
          cGrad.addColorStop(0, 'rgba(208, 224, 246, 0)');
          cGrad.addColorStop(0.35, 'rgba(208, 224, 246, 0.03)');
          cGrad.addColorStop(0.78, 'rgba(208, 224, 246, 0.10)');
          cGrad.addColorStop(1, 'rgba(208, 224, 246, 0.10)');
        } else {
          cGrad.addColorStop(0, 'rgba(223, 234, 246, 0)');
          cGrad.addColorStop(0.35, 'rgba(223, 234, 246, 0.28)');
          cGrad.addColorStop(0.78, 'rgba(223, 234, 246, 0.92)');
          cGrad.addColorStop(1, 'rgba(223, 234, 246, 0.92)');
        }
        const cp = new Path2D(EAST_ASIA_PATHS.chinaCoast);
        ctx.fillStyle = cGrad;
        ctx.fill(cp);
        ctx.strokeStyle = cStroke;
        ctx.lineWidth = 0.95 * scaleFactor;
        ctx.lineCap = 'round';
        ctx.stroke(new Path2D(EAST_ASIA_PATHS.chinaCoastLine));
        const kp = new Path2D(EAST_ASIA_PATHS.korea);
        ctx.fillStyle = mFill;
        ctx.fill(kp);
        ctx.strokeStyle = mStroke;
        ctx.lineWidth = 0.95 * scaleFactor;
        ctx.stroke(kp);
        const tp = new Path2D(EAST_ASIA_PATHS.taiwan);
        ctx.fillStyle = mFill;
        ctx.fill(tp);
        ctx.strokeStyle = cStroke;
        ctx.lineWidth = 0.85 * scaleFactor;
        ctx.stroke(tp);
      }

      for (const ik of ['hokkaido', 'honshu', 'shikoku', 'kyushu'] as const) {
        const p = new Path2D(JAPAN_ISLAND_PATHS[ik]);
        ctx.fillStyle = mFill;
        ctx.fill(p);
        ctx.strokeStyle = mStroke;
        ctx.lineWidth = 1.0 * scaleFactor;
        ctx.stroke(p);
      }

      ctx.setLineDash([4 * scaleFactor, 4.5 * scaleFactor]);
      ctx.strokeStyle = isDark ? 'rgba(184,198,216,0.34)' : 'rgba(95,78,148,0.30)';
      ctx.lineWidth = 1.1 * scaleFactor;
      for (const arc of mapData.tripArcs) {
        ctx.stroke(new Path2D(arc.pathD));
      }
      if (mapData.overseasPins.length > 0) {
        const anchor =
          mapData.mappedPins.find((p) => p.key === 'osaka')?.geo ??
          mapData.mappedPins[0]?.geo;
        if (anchor) {
          for (const op of mapData.overseasPins) {
            if (!op.geo) continue;
            const g = op.geo;
            const mx = (anchor.x + g.x) / 2;
            const my = (anchor.y + g.y) / 2 - 28;
            ctx.beginPath();
            ctx.moveTo(anchor.x, anchor.y);
            ctx.quadraticCurveTo(mx, my, g.x, g.y);
            ctx.stroke();
          }
        }
      }
      ctx.setLineDash([]);

      for (const pin of allGeoPins) {
        const g = pin.geo!;
        const pr = Math.min(6.4, 4.2 + (pin.totalCount - 1) * 0.45) * scaleFactor;
        ctx.beginPath();
        ctx.arc(g.x, g.y, pr * 1.95, 0, Math.PI * 2);
        ctx.fillStyle = isDark ? 'rgba(158,143,255,0.22)' : 'rgba(95,78,148,0.16)';
        ctx.fill();
        drawFourPointStar(ctx, g.x, g.y, pr * 1.15, accent);
      }
      ctx.restore();
    }

    // Diamond hairline rule
    curY += 86;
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

    // Compact 12-month Star-Score constellation strip
    curY += 98;
    const scoreW = W - padX * 2;
    const colW = scoreW / 12;
    const runMonthSet = new Set(
      monthGroups.filter((g) => g.runDays >= 2).map((g) => g.month)
    );
    const peakSet = new Set(summary.peakMonths);
    const maxDots = Math.min(5, Math.max(3, ...summary.monthlyCounts, 1));
    const dotSize = 10;
    const stepGap = 8;

    ctx.strokeStyle = rule;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(padX, curY);
    ctx.lineTo(padX + scoreW, curY);
    ctx.stroke();

    for (let m = 1; m <= 12; m += 1) {
      const cx = padX + colW * (m - 0.5);
      const count = summary.monthlyCounts[m - 1] ?? 0;
      const isRun = runMonthSet.has(m);
      const isPeak = peakSet.has(m) && count >= 2;
      const rendered = Math.min(count, maxDots);

      if (count === 0) {
        ctx.fillStyle = isDark ? 'rgba(206,222,245,0.16)' : 'rgba(116,142,178,0.26)';
        ctx.beginPath();
        ctx.arc(cx, curY - 14, 3, 0, Math.PI * 2);
        ctx.fill();
      } else {
        if (isRun && rendered >= 2) {
          ctx.strokeStyle = threadCol;
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(cx, curY - 14);
          ctx.lineTo(cx, curY - 14 - (rendered - 1) * (dotSize + stepGap));
          ctx.stroke();
        }
        for (let d = 0; d < rendered; d += 1) {
          const cy = curY - 14 - d * (dotSize + stepGap);
          const isTopPeak = isPeak && d === rendered - 1;
          const dc = isTopPeak
            ? '#D6A54B'
            : isPeak || isRun
              ? accent
              : isDark
                ? 'rgba(232,241,252,0.86)'
                : '#4F606B';
          ctx.fillStyle = dc;
          if (isRun || isTopPeak) {
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(Math.PI / 4);
            ctx.fillRect(-dotSize / 2, -dotSize / 2, dotSize, dotSize);
            ctx.restore();
          } else {
            ctx.beginPath();
            ctx.arc(cx, cy, dotSize / 2, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      ctx.textAlign = 'center';
      ctx.font = `400 18px ${fontMono}`;
      ctx.fillStyle = isPeak || isRun ? accent : count > 0 ? sub : muted;
      ctx.fillText(String(m).padStart(2, '0'), cx, curY + 26);
    }

    curY += 62;

    // Editorial Month Chapters: native city names + monochrome Japanese weekdays (月火水木金土日)
    const dayColX = padX + 28;
    const stemX = padX + 86;
    const bodyX = stemX + 34;

    for (const grp of monthGroups) {
      const isRun = grp.runDays >= 2;
      const monthLabel = String(grp.month).padStart(2, '0');
      ctx.textAlign = 'left';
      ctx.font = `300 40px ${fontDisplay}`;
      ctx.fillStyle = isRun ? accent : ink;
      ctx.fillText(monthLabel, padX, curY + 34);
      const ruleStart = padX + ctx.measureText(monthLabel).width + 18;

      const cityRight = formatNativeChapterCities(grp.cities);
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
        const wkJp = formatWeekdayJp(it.date);
        const isInRun = grp.inRun.has(i);
        const connectedPrev =
          i > 0 && isInRun && grp.inRun.has(i - 1) && dayDiffUtc(grp.items[i - 1].date, it.date) <= 3;
        const connectedNext =
          i < grp.items.length - 1 &&
          isInRun &&
          grp.inRun.has(i + 1) &&
          dayDiffUtc(it.date, grp.items[i + 1].date) <= 3;

        const midY = curY + 24;

        ctx.textAlign = 'center';
        ctx.font = `500 28px ${fontMono}`;
        ctx.fillStyle = isDark ? 'rgba(232,241,252,0.88)' : '#1D292F';
        ctx.fillText(dd, dayColX, curY + 32);
        ctx.font = `400 18px ${fontSans}`;
        ctx.fillStyle = muted;
        ctx.fillText(wkJp, dayColX, curY + 56);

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
          ctx.fillStyle = isDark ? 'rgba(158, 143, 255, 0.08)' : 'rgba(95, 78, 148, 0.06)';
          ctx.strokeStyle = isDark ? 'rgba(158, 143, 255, 0.36)' : 'rgba(95, 78, 148, 0.28)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.roundRect(bx, curY + 10, bw, 29, 7);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = accent;
          ctx.fillText(badgeText, bx + 9, curY + 31);
        }

        let lineY = curY + 62;
        if (parsed.secondary) {
          const subStr = [
            parsed.secondary,
            grp.cities.length > 2 ? it.cityLabel : null,
          ]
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

    // Minimalist Colophon Footer
    const footY = H - 156;
    ctx.strokeStyle = rule;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(padX, footY);
    ctx.lineTo(W - padX, footY);
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.font = `600 30px ${fontBold}`;
    ctx.fillStyle = ink;
    const topV = summary.topVenues[0];
    ctx.fillText(
      topV ? `${topV.venue} ×${topV.count}` : summary.topCity ?? '—',
      padX,
      footY + 76
    );

    const yy = summary.scope === 'all' ? 'ALL' : String(summary.scope).slice(-2);
    drawColophonStamp(
      ctx,
      W - padX - 44,
      footY + 66,
      44,
      yy,
      isDark ? 'rgba(206,222,245,0.44)' : 'rgba(79,96,107,0.32)',
      accent,
      ink,
      fontDisplay
    );

    return canvas;
  } catch {
    return null;
  }
}

function triggerCanvasDownload(canvas: HTMLCanvasElement, scope: YearReviewSummary['scope']) {
  const dataUrl = canvas.toDataURL('image/png');
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = `flashguide-${scope === 'all' ? 'all' : scope}-silent-poster.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

/**
 * Generates a 1080px-wide 「空織 · 无言之器」v5.0.0 Zero-Language Exhibition Poster PNG.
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

  const canvas = await renderPosterCanvas(summary, theme, mapEvents);
  if (!canvas) {
    const ok = await copyText(formatYearReviewShareText(summary));
    return ok ? 'copied' : 'failed';
  }
  try {
    triggerCanvasDownload(canvas, summary.scope);
    return 'downloaded';
  } catch {
    const ok = await copyText(formatYearReviewShareText(summary));
    return ok ? 'copied' : 'failed';
  }
}

/**
 * Prepares the 1080px poster PNG for attaching to an X post (clipboard PNG first, silent fallback to download).
 */
export async function preparePosterForX(
  summary: YearReviewSummary,
  theme: PosterExportTheme,
  mapEvents?: EventItem[]
): Promise<'copied_image' | 'downloaded' | 'text_only'> {
  if (Platform.OS !== 'web' || typeof document === 'undefined') {
    return 'text_only';
  }
  const canvas = await renderPosterCanvas(summary, theme, mapEvents);
  if (!canvas) return 'text_only';

  try {
    const canWritePng =
      typeof ClipboardItem !== 'undefined' &&
      typeof navigator !== 'undefined' &&
      Boolean(navigator.clipboard?.write);
    if (canWritePng) {
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, 'image/png')
      );
      if (blob) {
        await navigator.clipboard.write([
          new ClipboardItem({ 'image/png': blob }),
        ]);
        return 'copied_image';
      }
    }
  } catch {
    // Graceful fallback below — zero console error spam
  }

  try {
    triggerCanvasDownload(canvas, summary.scope);
    return 'downloaded';
  } catch {
    return 'text_only';
  }
}
