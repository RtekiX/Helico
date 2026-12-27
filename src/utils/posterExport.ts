import type React from 'react';
import { Platform, Share, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import { Asset, requestPermissionsAsync } from 'expo-media-library';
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
import { formatVenueWithSmartCity } from './venueNormalize';
import { YearReviewSummary, formatYearReviewShareText } from './yearReview';

function loadCanvasImage(uri: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (typeof Image === 'undefined') {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const timer = setTimeout(() => resolve(null), 5000);
    img.onload = () => {
      clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      clearTimeout(timer);
      resolve(null);
    };
    img.src = uri;
  });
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
  mapEvents?: EventItem[],
  photoUri?: string
): Promise<HTMLCanvasElement | null> {
  try {
    const hasPhoto = Boolean(photoUri);
    const fontDisplay = hasPhoto
      ? '"Sora_400Regular", "Sora", "Zen Kaku Gothic New", "PingFang SC", sans-serif'
      : '"Sora_300Light", "Sora", "Zen Kaku Gothic New", "PingFang SC", sans-serif';
    const fontSans = '"Manrope_400Regular", "Manrope", "Zen Kaku Gothic New", "PingFang SC", "Microsoft YaHei UI", sans-serif';
    const fontBold = '"Manrope_600SemiBold", "Manrope", "Zen Kaku Gothic New", "PingFang SC", "Microsoft YaHei UI", sans-serif';
    const fontMono = '"IBMPlexMono_400Regular", "IBM Plex Mono", ui-monospace, monospace';

    const asc = [...summary.chronicleEvents].sort((a, b) =>
      a.date.localeCompare(b.date)
    );
    const monthGroups: {
      year: number;
      month: number;
      runDays: number;
      cities: string[];
      items: typeof asc;
      inRun: Set<number>;
    }[] = [];

    for (const item of asc) {
      const itemYear = parseDateParts(item.date)?.year ?? 0;
      let g = monthGroups[monthGroups.length - 1];
      if (!g || g.year !== itemYear || g.month !== item.month) {
        g = {
          year: itemYear,
          month: item.month,
          runDays: 1,
          cities: [],
          items: [],
          inRun: new Set(),
        };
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
      const hasMeta = Boolean(p.secondary || p.badge);
      return hasMeta ? (ev.venue ? 112 : 90) : (ev.venue ? 88 : 66);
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

    // Single signature base: Starlight Meridian
    const bgGrad = ctx.createLinearGradient(0, 0, W * 0.45, H);
    if (hasPhoto) {
      const veilStop = Math.min(0.32, 560 / H);
      bgGrad.addColorStop(0, '#0F141F');
      bgGrad.addColorStop(veilStop, '#0F141F');
      bgGrad.addColorStop(Math.max(veilStop + 0.25, 0.62), '#182032');
      bgGrad.addColorStop(1, '#1E253D');
    } else {
      bgGrad.addColorStop(0, '#0F141F');
      bgGrad.addColorStop(0.52, '#182032');
      bgGrad.addColorStop(1, '#1E253D');
    }
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    if (!hasPhoto) {
      const irisGlow = ctx.createRadialGradient(W * 0.82, 240, 20, W * 0.82, 240, 720);
      irisGlow.addColorStop(0, 'rgba(107, 81, 184, 0.34)');
      irisGlow.addColorStop(0.55, 'rgba(69, 53, 126, 0.14)');
      irisGlow.addColorStop(1, 'rgba(15, 20, 31, 0)');
      ctx.fillStyle = irisGlow;
      ctx.fillRect(0, 0, W, H);
    }

    const warmCy = H - Math.min(220, H * 0.08);
    const warmR = Math.min(760, H * 0.36);
    const warmGlow = ctx.createRadialGradient(W * 0.14, warmCy, 20, W * 0.14, warmCy, warmR);
    warmGlow.addColorStop(0, 'rgba(168, 87, 34, 0.20)');
    warmGlow.addColorStop(0.55, 'rgba(106, 56, 29, 0.07)');
    warmGlow.addColorStop(1, 'rgba(30, 37, 61, 0)');
    ctx.fillStyle = warmGlow;
    ctx.fillRect(0, 0, W, H);

    // 5 concentric star-trail arcs centered on upper-right map
    const arcRadii = [
      [350, 0.11, 1.2],
      [520, 0.08, 1.0],
      [720, 0.055, 0.9],
      [960, 0.038, 0.8],
      [1240, 0.028, 0.7],
    ] as const;
    const activeArcs = hasPhoto ? arcRadii.slice(2) : arcRadii;
    for (const [r, op, lw] of activeArcs) {
      ctx.strokeStyle = `rgba(214, 198, 254, ${hasPhoto ? op * 0.6 : op})`;
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.arc(870, 260, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    const microStars: [number, number, number, number][] = [
      [78, 120, 3.0, 0.32], [220, 68, 2.4, 0.22], [440, 165, 3.2, 0.28],
      [635, 92, 2.2, 0.20], [888, 240, 3.4, 0.30], [995, 136, 2.4, 0.22],
      [185, 390, 2.2, 0.16], [540, 310, 2.6, 0.20], [840, 470, 2.2, 0.18],
      [102, 580, 2.6, 0.16], [954, 680, 2.8, 0.20], [276, 174, 2.0, 0.16],
      [750, 114, 3.0, 0.24], [502, 232, 2.0, 0.14],
    ];
    for (const [sx, sy, sr, so] of microStars) {
      if (hasPhoto && sy < 560) continue;
      ctx.fillStyle = `rgba(232, 239, 248, ${so})`;
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }
    const lowerStars: [number, number, number, number][] = [
      [0.16, 0.56, 2.6, 0.16], [0.88, 0.63, 2.8, 0.18],
      [0.11, 0.76, 3.0, 0.18], [0.79, 0.83, 2.6, 0.16],
      [0.32, 0.91, 2.8, 0.18], [0.91, 0.93, 2.4, 0.15],
    ];
    for (const [fx, fy, sr, so] of lowerStars) {
      ctx.fillStyle = `rgba(232, 239, 248, ${so})`;
      ctx.beginPath();
      ctx.arc(fx * W, fy * H, sr, 0, Math.PI * 2);
      ctx.fill();
    }

    // Optional personal top-band veil (same Starlight palette/typography below)
    if (photoUri) {
      const img = await loadCanvasImage(photoUri);
      if (img && img.naturalWidth > 0 && img.naturalHeight > 0) {
        const bandH = 560;
        const imgRatio = img.naturalWidth / img.naturalHeight;
        const boxRatio = W / bandH;
        let sx = 0;
        let sy = 0;
        let sw = img.naturalWidth;
        let sh = img.naturalHeight;
        if (imgRatio > boxRatio) {
          sw = img.naturalHeight * boxRatio;
          sx = (img.naturalWidth - sw) / 2;
        } else {
          sh = img.naturalWidth / boxRatio;
          sy = (img.naturalHeight - sh) * 0.35;
        }
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, W, bandH);
        ctx.clip();
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, W, bandH);
        ctx.restore();

        const scrim = ctx.createLinearGradient(0, 0, 0, bandH);
        scrim.addColorStop(0, 'rgba(15, 20, 31, 0.52)');
        scrim.addColorStop(0.26, 'rgba(15, 20, 31, 0.24)');
        scrim.addColorStop(0.58, 'rgba(15, 20, 31, 0.42)');
        scrim.addColorStop(0.88, 'rgba(15, 20, 31, 0.90)');
        scrim.addColorStop(1, '#0F141F');
        ctx.fillStyle = scrim;
        ctx.fillRect(0, 0, W, bandH);
      }
    }

    const ink = '#EEF3FA';
    const sub = '#C5D2E3';
    const muted = '#98A8BD';
    const rule = 'rgba(226, 236, 252, 0.14)';
    const accent = '#B8AEFF';
    const threadCol = 'rgba(184, 174, 255, 0.48)';
    const stemCol = 'rgba(226, 236, 252, 0.22)';
    const isDark = true;

    // Zero-Chrome Masthead: 2026 + [ticket] 14 · [pin] 5
    let curY = 238;
    ctx.textAlign = 'left';
    ctx.font = `${hasPhoto ? 400 : 300} 148px ${fontDisplay}`;
    ctx.fillStyle = ink;
    ctx.fillText(
      summary.scope === 'all' ? 'ALL' : String(summary.scope),
      padX - 4,
      curY
    );

    curY += 32;
    drawTicketIcon(ctx, padX, curY, 30, sub);
    ctx.font = `600 26px ${fontMono}`;
    ctx.fillStyle = sub;
    const tNum = String(summary.totalEvents);
    ctx.fillText(tNum, padX + 40, curY + 24);
    const sepX = padX + 40 + ctx.measureText(tNum).width + 22;
    ctx.fillStyle = muted;
    ctx.fillText('·', sepX, curY + 23);
    drawPinIcon(ctx, sepX + 26, curY, 30, sub);
    ctx.fillStyle = sub;
    ctx.fillText(String(summary.cityBreakdown.length), sepX + 64, curY + 24);

    // Floating Dynamic East-Asia Coastline Vector Star Map (hidden when user photo fills top band)
    if (!hasPhoto && typeof Path2D !== 'undefined') {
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
        const radCx = vx + vw * 0.44;
        const radCy = vy + vh * 0.54;
        const radR = Math.min(vw * 0.42, vh * 0.48);
        const cGrad = ctx.createRadialGradient(
          radCx,
          radCy,
          0,
          radCx,
          radCy,
          radR
        );
        if (isDark) {
          cGrad.addColorStop(0, 'rgba(208, 224, 246, 0.10)');
          cGrad.addColorStop(0.58, 'rgba(208, 224, 246, 0.065)');
          cGrad.addColorStop(0.95, 'rgba(208, 224, 246, 0)');
          cGrad.addColorStop(1, 'rgba(208, 224, 246, 0)');
        } else {
          cGrad.addColorStop(0, 'rgba(223, 234, 246, 0.92)');
          cGrad.addColorStop(0.58, 'rgba(223, 234, 246, 0.598)');
          cGrad.addColorStop(0.95, 'rgba(223, 234, 246, 0)');
          cGrad.addColorStop(1, 'rgba(223, 234, 246, 0)');
        }
        const cp = new Path2D(EAST_ASIA_PATHS.chinaCoast);
        ctx.fillStyle = cGrad;
        ctx.fill(cp);
        const cStrokeGrad = ctx.createRadialGradient(
          radCx,
          radCy,
          0,
          radCx,
          radCy,
          radR
        );
        if (isDark) {
          cStrokeGrad.addColorStop(0, 'rgba(208, 224, 246, 0.24)');
          cStrokeGrad.addColorStop(0.60, 'rgba(208, 224, 246, 0.187)');
          cStrokeGrad.addColorStop(0.95, 'rgba(208, 224, 246, 0)');
          cStrokeGrad.addColorStop(1, 'rgba(208, 224, 246, 0)');
        } else {
          cStrokeGrad.addColorStop(0, 'rgba(79, 96, 107, 0.24)');
          cStrokeGrad.addColorStop(0.60, 'rgba(79, 96, 107, 0.187)');
          cStrokeGrad.addColorStop(0.95, 'rgba(79, 96, 107, 0)');
          cStrokeGrad.addColorStop(1, 'rgba(79, 96, 107, 0)');
        }
        ctx.strokeStyle = cStrokeGrad;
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
      const monthLabel =
        summary.scope === 'all' && grp.year > 0
          ? `${grp.year}.${String(grp.month).padStart(2, '0')}`
          : String(grp.month).padStart(2, '0');
      ctx.textAlign = 'left';
      ctx.font = `300 40px ${fontDisplay}`;
      ctx.fillStyle = isRun ? accent : ink;
      ctx.fillText(monthLabel, padX, curY + 34);
      const ruleStart = padX + ctx.measureText(monthLabel).width + 18;
      void fontSans;
      const ruleEnd = W - padX;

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
          ctx.beginPath();
          ctx.arc(stemX, midY, 8, 0, Math.PI * 2);
          ctx.fillStyle = accent;
          ctx.fill();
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
        const badgeText = parsed.badge ? parsed.badge.replace(/ · .*/, '') : '';
        ctx.font = `600 29px ${fontBold}`;
        ctx.fillStyle = ink;
        const maxTitleW = W - padX - bodyX;
        const titleFit = fitText(ctx, parsed.primary, maxTitleW);
        ctx.fillText(titleFit, bodyX, curY + 34);

        let lineY = curY + 62;
        if (badgeText || parsed.secondary) {
          let metaX = bodyX;
          if (badgeText) {
            ctx.font = `500 18px ${fontMono}`;
            const badgeW = ctx.measureText(badgeText).width + 18;
            ctx.fillStyle = isDark ? 'rgba(158, 143, 255, 0.08)' : 'rgba(95, 78, 148, 0.06)';
            ctx.strokeStyle = isDark ? 'rgba(158, 143, 255, 0.36)' : 'rgba(95, 78, 148, 0.28)';
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.roundRect(metaX, curY + 41, badgeW, 27, 6);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = accent;
            ctx.fillText(badgeText, metaX + 9, curY + 61);
            metaX += badgeW + 12;
          }
          if (parsed.secondary) {
            const subStr = [
              parsed.secondary,
              grp.cities.length > 2 ? it.cityLabel : null,
            ]
              .filter(Boolean)
              .join(' · ');
            ctx.font = `400 23px ${fontSans}`;
            ctx.fillStyle = sub;
            ctx.fillText(fitText(ctx, subStr, W - padX - metaX), metaX, lineY);
          }
          lineY += 29;
        }
        if (it.venue) {
          ctx.font = `400 20px ${fontSans}`;
          ctx.fillStyle = muted;
          ctx.fillText(
            fitText(
              ctx,
              formatVenueWithSmartCity(it.venue, it.cityLabel),
              W - padX - bodyX
            ),
            bodyX,
            lineY
          );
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
    ctx.font = `400 22px ${fontMono}`;
    ctx.fillStyle = muted;
    ctx.fillText('FLASHGUIDE', padX, footY + 74);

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

export type PosterExportResult =
  | 'saved_gallery'
  | 'downloaded'
  | 'shared'
  | 'copied'
  | 'denied'
  | 'failed';

export type PosterPrepareXResult =
  | 'copied_image'
  | 'saved_gallery'
  | 'downloaded'
  | 'text_only';

async function saveNativePosterToGallery(
  posterRef?: React.RefObject<React.ComponentRef<typeof View> | null>
): Promise<'saved_gallery' | 'denied' | 'error'> {
  if (!posterRef?.current) return 'error';
  try {
    const perm = await requestPermissionsAsync(true, ['photo']);
    if (!perm.granted) {
      return 'denied';
    }
    const localUri = await captureRef(posterRef, {
      format: 'png',
      quality: 1,
      result: 'tmpfile',
    });
    if (!localUri) return 'error';
    await Asset.create(localUri);
    return 'saved_gallery';
  } catch {
    return 'error';
  }
}

/**
 * Exports the year review poster:
 * - Native (Android / iOS): captures rendered view via react-native-view-shot and saves PNG to gallery via expo-media-library (SDK 58 Asset.create).
 * - Web: draws 1080px PNG via offscreen canvas and downloads it.
 */
export async function exportYearReviewPoster(
  summary: YearReviewSummary,
  mapEvents?: EventItem[],
  posterRef?: React.RefObject<React.ComponentRef<typeof View> | null>,
  photoUri?: string
): Promise<PosterExportResult> {
  if (Platform.OS !== 'web' || typeof document === 'undefined') {
    const saved = await saveNativePosterToGallery(posterRef);
    if (saved === 'saved_gallery' || saved === 'denied') {
      return saved;
    }
    const text = formatYearReviewShareText(summary);
    try {
      await Share.share({ message: text });
      return 'shared';
    } catch {
      const ok = await copyText(text);
      return ok ? 'copied' : 'failed';
    }
  }

  const canvas = await renderPosterCanvas(summary, mapEvents, photoUri);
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
 * Prepares the poster PNG for attaching to an X post:
 * - Native: saves PNG directly to gallery so user can attach it immediately.
 * - Web: clipboard PNG first, silent fallback to download.
 */
export async function preparePosterForX(
  summary: YearReviewSummary,
  mapEvents?: EventItem[],
  posterRef?: React.RefObject<React.ComponentRef<typeof View> | null>,
  photoUri?: string
): Promise<PosterPrepareXResult> {
  if (Platform.OS !== 'web' || typeof document === 'undefined') {
    const saved = await saveNativePosterToGallery(posterRef);
    return saved === 'saved_gallery' ? 'saved_gallery' : 'text_only';
  }
  const canvas = await renderPosterCanvas(summary, mapEvents, photoUri);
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
