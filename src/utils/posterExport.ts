import { Platform, Share } from 'react-native';
import {
  JAPAN_ISLAND_PATHS,
  OKINAWA_BRACKET_PATH,
  aggregateMapData,
} from '../data/japanGeo';
import { EventItem } from '../types/event';
import { copyText } from './clipboard';
import { formatPosterTitle } from './titleFormat';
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

/**
 * Generates a high-DPI 1080px-wide PNG print poster on Web using offscreen Canvas
 * (Swiss 3-Tier Adaptive Print Layout: single column <= 9 shows, Swiss Twin-Column
 * Directory >= 10 shows so all 14–30 events print cleanly with zero truncation/omission).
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
    const W = 1080;
    const padX = 76;
    const cardPad = 64;
    const innerW = W - padX * 2 - cardPad * 2;
    const manifestRows = summary.chronicleEvents;
    const useTwinCol = manifestRows.length >= 10;

    const twinRowCount = Math.ceil(manifestRows.length / 2);
    const twinCellH = 104;
    const singleRowH = 60;
    const manifestH = useTwinCol
      ? Math.max(120, twinRowCount * twinCellH)
      : Math.max(80, manifestRows.length * singleRowH);

    const H = Math.min(4096, 800 + manifestH + 170);

    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return 'failed';

    const fontStack =
      '-apple-system, BlinkMacSystemFont, "PingFang SC", "Noto Sans SC", "Hiragino Sans", sans-serif';

    ctx.fillStyle = '#F1F3F6';
    ctx.fillRect(0, 0, W, H);

    const cardX = padX;
    const cardY = 60;
    const cardW = W - padX * 2;
    const cardH = H - 120;

    ctx.save();
    if (!isDark) {
      ctx.shadowColor = 'rgba(15, 23, 42, 0.10)';
      ctx.shadowBlur = 42;
      ctx.shadowOffsetY = 16;
    }
    const bgGrad = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY + cardH);
    if (isDark) {
      bgGrad.addColorStop(0, '#10141F');
      bgGrad.addColorStop(0.55, '#1B2336');
      bgGrad.addColorStop(1, '#131824');
    } else {
      bgGrad.addColorStop(0, '#FAFBFD');
      bgGrad.addColorStop(1, '#ECEFF4');
    }
    roundRectPath(ctx, cardX, cardY, cardW, cardH, 52);
    ctx.fillStyle = bgGrad;
    ctx.fill();
    ctx.restore();

    if (isDark) {
      ctx.save();
      roundRectPath(ctx, cardX, cardY, cardW, cardH, 52);
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }

    const leftX = cardX + cardPad;
    const rightX = cardX + cardW - cardPad;
    let curY = cardY + cardPad;

    // 1. Masthead
    ctx.font = `700 22px ${fontStack}`;
    ctx.fillStyle = isDark ? 'rgba(255,255,255,0.52)' : '#666D7C';
    ctx.textAlign = 'left';
    ctx.fillText(summary.scope === 'all' ? '巡礼总录' : '年度巡礼年报', leftX, curY + 20);
    ctx.textAlign = 'right';
    ctx.fillText(summary.archiveCode, rightX, curY + 20);

    curY += 62;

    // 2. Year + Stats (left) and Mini Japan Map (right)
    const mapSize = 264;
    const mapBoxX = rightX - mapSize;
    const mapBoxY = curY;

    ctx.textAlign = 'left';
    ctx.font = `800 108px ${fontStack}`;
    ctx.fillStyle = isDark ? '#FFFFFF' : '#12141B';
    ctx.fillText(
      summary.scope === 'all' ? '全部' : String(summary.scope),
      leftX,
      curY + 92
    );

    ctx.font = `600 28px ${fontStack}`;
    ctx.fillStyle = isDark ? 'rgba(255,255,255,0.74)' : '#575D6B';
    ctx.fillText(summary.archetypeTitle, leftX, curY + 138);

    ctx.font = `700 30px ${fontStack}`;
    ctx.fillStyle = isDark ? '#FFFFFF' : '#12141B';
    ctx.fillText(
      `${summary.totalEvents} 场现场 · ${summary.uniqueCities} 城 · ${summary.tripCount} 趟`,
      leftX,
      curY + 196
    );

    const subMetrics: string[] = [];
    if (summary.distanceScope === 'cross_city') {
      subMetrics.push(`约 ${summary.totalDistanceKm.toLocaleString('en-US')} km`);
    }
    if (summary.overseasCityCount > 0) {
      subMetrics.push(`含海外 ${summary.overseasCityCount} 城`);
    } else {
      subMetrics.push(`${summary.regionsCoveredCount}/7 大区`);
    }
    ctx.font = `500 24px ${fontStack}`;
    ctx.fillStyle = isDark ? 'rgba(255,255,255,0.68)' : '#575D6B';
    ctx.fillText(subMetrics.join(' · '), leftX, curY + 236);

    // Mini Japan map well
    roundRectPath(ctx, mapBoxX, mapBoxY, mapSize, mapSize, 32);
    ctx.fillStyle = isDark ? 'rgba(255,255,255,0.06)' : '#E5E9F1';
    ctx.fill();

    if (typeof Path2D !== 'undefined') {
      ctx.save();
      const mapPad = 14;
      const scale = (mapSize - mapPad * 2) / 340;
      ctx.translate(mapBoxX + mapPad, mapBoxY + mapPad);
      ctx.scale(scale, scale);

      const islandFill = isDark ? 'rgba(255,255,255,0.14)' : '#FFFFFF';
      const islandStroke = isDark ? 'rgba(255,255,255,0.22)' : 'rgba(18,20,27,0.10)';
      const islandKeys: (keyof typeof JAPAN_ISLAND_PATHS)[] = [
        'hokkaido', 'honshu', 'shikoku', 'kyushu', 'okinawa',
      ];
      for (const ik of islandKeys) {
        const p = new Path2D(JAPAN_ISLAND_PATHS[ik]);
        ctx.fillStyle = islandFill;
        ctx.fill(p);
        ctx.strokeStyle = islandStroke;
        ctx.lineWidth = 1.6;
        ctx.stroke(p);
      }
      ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.16)' : 'rgba(18,20,27,0.12)';
      ctx.lineWidth = 1.4;
      ctx.stroke(new Path2D(OKINAWA_BRACKET_PATH));

      const mapData = aggregateMapData(
        mapEvents ?? summary.manifestEvents,
        'attended'
      );
      ctx.setLineDash([6, 6]);
      ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.34)' : 'rgba(18,20,27,0.28)';
      ctx.lineWidth = 2.2;
      for (const arc of mapData.tripArcs) {
        ctx.stroke(new Path2D(arc.pathD));
      }
      ctx.setLineDash([]);

      for (const pin of mapData.mappedPins) {
        const g = pin.geo!;
        const r = Math.min(9.5, 6.2 + (pin.totalCount - 1) * 1.1);
        ctx.beginPath();
        ctx.arc(g.x, g.y, r + 5.5, 0, Math.PI * 2);
        ctx.fillStyle = isDark ? 'rgba(224,87,73,0.24)' : 'rgba(196,67,54,0.18)';
        ctx.fill();

        ctx.beginPath();
        ctx.arc(g.x, g.y, r, 0, Math.PI * 2);
        ctx.fillStyle = isDark ? '#E05749' : '#C44336';
        ctx.fill();
        ctx.strokeStyle = isDark ? '#181E2E' : '#FFFFFF';
        ctx.lineWidth = 2.4;
        ctx.stroke();
      }
      ctx.restore();
    }

    curY += mapSize + 52;

    // 3. 12-Month Rhythm Strip
    const barGap = innerW / 12;
    const baseLineY = curY + 66;
    const isSolePeak =
      summary.peakMonthCount >= 2 && summary.peakMonths.length === 1;
    for (let i = 0; i < 12; i += 1) {
      const ms = summary.monthlyStats[i];
      const barW = 18;
      const barH = ms.count === 0 ? 6 : Math.max(18, Math.round(ms.ratio * 60));
      const bx = leftX + barGap * i + (barGap - barW) / 2;
      const by = baseLineY - barH;
      roundRectPath(ctx, bx, by, barW, barH, 9);
      ctx.fillStyle =
        ms.count === 0
          ? isDark
            ? 'rgba(255,255,255,0.14)'
            : '#D8DDE6'
          : isSolePeak && ms.isPeak
            ? isDark
              ? '#E05749'
              : '#C44336'
            : isDark
              ? 'rgba(255,255,255,0.76)'
              : '#3D5482';
      ctx.fill();

      ctx.font = `600 19px ${fontStack}`;
      ctx.fillStyle = isDark ? 'rgba(255,255,255,0.46)' : '#666D7C';
      ctx.textAlign = 'center';
      ctx.fillText(String(i + 1), bx + barW / 2, baseLineY + 26);
    }

    curY = baseLineY + 68;

    // 4. Full Chronological Directory (Single vs Swiss Twin-Column)
    if (useTwinCol) {
      const colGap = 40;
      const colW = (innerW - colGap) / 2;
      manifestRows.forEach((item, idx) => {
        const col = idx < twinRowCount ? 0 : 1;
        const row = col === 0 ? idx : idx - twinRowCount;
        const x = leftX + col * (colW + colGap);
        const y = curY + row * twinCellH;
        const pt = formatPosterTitle(item.event.title);

        ctx.textAlign = 'left';
        ctx.font = `600 19px ${fontStack}`;
        ctx.fillStyle = isDark ? 'rgba(255,255,255,0.52)' : '#666D7C';
        const metaLine = [
          item.monthDay,
          pt.badge &&
          (pt.badge.includes(item.cityLabel) ||
            pt.badge.includes(item.cityLabel.replace('东', '東')))
            ? null
            : item.cityLabel,
          pt.badge,
        ]
          .filter(Boolean)
          .join(' · ');
        ctx.fillText(metaLine, x, y + 20);

        ctx.font = `700 22px ${fontStack}`;
        ctx.fillStyle = isDark ? '#FFFFFF' : '#12141B';
        ctx.fillText(fitText(ctx, pt.line1, colW), x, y + 50);

        if (pt.line2) {
          ctx.font = `500 19px ${fontStack}`;
          ctx.fillStyle = isDark ? 'rgba(255,255,255,0.72)' : '#575D6B';
          ctx.fillText(fitText(ctx, pt.line2, colW), x, y + 78);
        }
      });
      curY += twinRowCount * twinCellH;
    } else {
      for (const item of manifestRows) {
        const pt = formatPosterTitle(item.event.title);
        ctx.textAlign = 'left';
        ctx.font = `600 25px ${fontStack}`;
        ctx.fillStyle = isDark ? 'rgba(255,255,255,0.62)' : '#666D7C';
        ctx.fillText(item.monthDay, leftX, curY);

        ctx.font = `600 27px ${fontStack}`;
        ctx.fillStyle = isDark ? '#FFFFFF' : '#12141B';
        const label = pt.badge ? `${pt.line1} · ${pt.badge}` : pt.line1;
        ctx.fillText(fitText(ctx, label, innerW - 220), leftX + 104, curY);

        ctx.textAlign = 'right';
        ctx.font = `500 24px ${fontStack}`;
        ctx.fillStyle = isDark ? 'rgba(255,255,255,0.68)' : '#575D6B';
        ctx.fillText(item.cityLabel, rightX, curY);

        curY += singleRowH;
      }
    }

    // 5. Perforated Divider
    curY += 28;
    ctx.save();
    ctx.setLineDash([8, 10]);
    ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.18)' : 'rgba(18,20,27,0.14)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(leftX, curY);
    ctx.lineTo(rightX, curY);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = isDark ? 'rgba(255,255,255,0.08)' : '#F1F3F6';
    ctx.beginPath();
    ctx.arc(cardX, curY, isDark ? 12 : 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cardX + cardW, curY, isDark ? 12 : 18, 0, Math.PI * 2);
    ctx.fill();

    // 6. Footer + Cinnabar Seal
    curY += 68;
    ctx.textAlign = 'left';
    ctx.font = `600 26px ${fontStack}`;
    ctx.fillStyle = isDark ? 'rgba(255,255,255,0.88)' : '#12141B';
    const topV = summary.topVenues[0];
    ctx.fillText(
      topV
        ? `年度圣地 · ${topV.venue}${topV.count >= 2 ? ` ×${topV.count}` : ''}`
        : `主要城市 · ${summary.topCity ?? '日本'}`,
      leftX,
      curY
    );
    ctx.font = `500 21px ${fontStack}`;
    ctx.fillStyle = isDark ? 'rgba(255,255,255,0.48)' : '#666D7C';
    const footBits = [`${summary.cadence.weekendPercent}% 周末`];
    if (summary.longestStreak && summary.longestStreak.days >= 2) {
      footBits.push(`连战 ${summary.longestStreak.days} 天`);
    }
    if (summary.flightCount > 0) footBits.push(`另录 ${summary.flightCount} 航班`);
    if (summary.sightseeingCount > 0) footBits.push(`${summary.sightseeingCount} 观光`);
    ctx.fillText(footBits.join(' · '), leftX, curY + 36);

    ctx.save();
    ctx.translate(rightX - 42, curY + 6);
    ctx.rotate((-8 * Math.PI) / 180);
    ctx.beginPath();
    ctx.arc(0, 0, 44, 0, Math.PI * 2);
    ctx.fillStyle = isDark ? '#D94E40' : '#C44336';
    ctx.fill();
    ctx.font = `700 42px ${fontStack}`;
    ctx.fillStyle = '#FFF9F7';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('済', 0, 2);
    ctx.restore();

    const dataUrl = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `flashguide-${summary.scope === 'all' ? 'all' : summary.scope}-poster.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    return 'downloaded';
  } catch {
    const ok = await copyText(formatYearReviewShareText(summary));
    return ok ? 'copied' : 'failed';
  }
}
