/**
 * Piecewise-linear monotonic ELO compression scale for Recharts.
 *
 * When visible players span distant tiers (e.g. Gold IV = 1200 LP to Challenger 1399 = 4199 LP),
 * a naive linear Y axis wastes most vertical space on empty intermediate tiers and squashes
 * each player's real trajectory into flat lines.
 *
 * This module detects occupied LP bands from ONLY the currently visible players, preserves
 * full 1:1 resolution inside occupied bands, and compresses large empty gaps (> GAP_THRESHOLD_LP)
 * into compact fixed-width visual bands — while exposing exact inverse mapping for Y ticks
 * and ReferenceArea gap overlays.
 */

export interface LpInterval {
  min: number;
  max: number;
}

export interface CompressedGapBand {
  realStart: number;
  realEnd: number;
  scaledStart: number;
  scaledEnd: number;
}

export interface CompressedEloScale {
  isCompressed: boolean;
  yMin: number;
  yMax: number;
  scaledTicks: number[];
  gaps: CompressedGapBand[];
  toY: (realLp: number) => number;
  fromY: (scaledY: number) => number;
}

interface ScaleSegment {
  realStart: number;
  realEnd: number;
  scaledStart: number;
  scaledEnd: number;
  isGap: boolean;
}

const GAP_THRESHOLD_LP = 300;
const BAND_PADDING_LP = 60;

export function buildCompressedEloScale(playerLpSeries: number[][]): CompressedEloScale {
  const rawIntervals: LpInterval[] = [];

  for (const series of playerLpSeries) {
    const valid = series.filter((v) => Number.isFinite(v));
    if (valid.length === 0) continue;
    const min = Math.min(...valid);
    const max = Math.max(...valid);
    rawIntervals.push({
      min: Math.max(0, Math.floor((min - BAND_PADDING_LP) / 100) * 100),
      max: Math.ceil((max + BAND_PADDING_LP) / 100) * 100,
    });
  }

  if (rawIntervals.length === 0) {
    const defaultTicks = [1200, 1600, 2000, 2400, 2800];
    return {
      isCompressed: false,
      yMin: 1200,
      yMax: 2800,
      scaledTicks: defaultTicks,
      gaps: [],
      toY: (v) => v,
      fromY: (v) => v,
    };
  }

  rawIntervals.sort((a, b) => a.min - b.min);

  // Merge overlapping intervals and intervals separated by <= GAP_THRESHOLD_LP
  const activeBands: LpInterval[] = [rawIntervals[0]];
  for (let i = 1; i < rawIntervals.length; i++) {
    const current = rawIntervals[i];
    const last = activeBands[activeBands.length - 1];
    if (current.min <= last.max + GAP_THRESHOLD_LP) {
      last.max = Math.max(last.max, current.max);
    } else {
      activeBands.push({ ...current });
    }
  }

  // Ensure every active band has at least 100 LP height
  for (const band of activeBands) {
    if (band.max <= band.min) {
      band.max = band.min + 100;
    }
  }

  // Single active band -> pure linear scale (no compression needed)
  if (activeBands.length === 1) {
    const { min, max } = activeBands[0];
    const span = max - min;
    const step = span > 1800 ? 400 : span > 800 ? 200 : 100;
    const start = Math.max(0, Math.floor(min / step) * step);
    const end = Math.ceil(max / step) * step;
    const ticks: number[] = [];
    for (let v = start; v <= end; v += step) {
      ticks.push(v);
    }
    return {
      isCompressed: false,
      yMin: ticks[0] ?? min,
      yMax: ticks[ticks.length - 1] ?? max,
      scaledTicks: ticks,
      gaps: [],
      toY: (v) => v,
      fromY: (v) => v,
    };
  }

  // Multiple separated bands -> compress empty gaps to compact fixed visual units
  const totalActiveLp = activeBands.reduce((acc, b) => acc + (b.max - b.min), 0);
  const gapVisualUnits = Math.max(70, Math.min(120, Math.round(totalActiveLp * 0.12)));

  const segments: ScaleSegment[] = [];
  const gaps: CompressedGapBand[] = [];
  let cursor = activeBands[0].min;

  for (let i = 0; i < activeBands.length; i++) {
    const band = activeBands[i];
    const bandSpan = band.max - band.min;

    segments.push({
      realStart: band.min,
      realEnd: band.max,
      scaledStart: cursor,
      scaledEnd: cursor + bandSpan,
      isGap: false,
    });
    cursor += bandSpan;

    if (i < activeBands.length - 1) {
      const nextBand = activeBands[i + 1];
      const gapSeg: ScaleSegment = {
        realStart: band.max,
        realEnd: nextBand.min,
        scaledStart: cursor,
        scaledEnd: cursor + gapVisualUnits,
        isGap: true,
      };
      segments.push(gapSeg);
      gaps.push({
        realStart: gapSeg.realStart,
        realEnd: gapSeg.realEnd,
        scaledStart: gapSeg.scaledStart,
        scaledEnd: gapSeg.scaledEnd,
      });
      cursor += gapVisualUnits;
    }
  }

  const toY = (realLp: number): number => {
    const first = segments[0];
    if (realLp <= first.realStart) {
      return first.scaledStart + (realLp - first.realStart);
    }
    for (const seg of segments) {
      if (realLp <= seg.realEnd) {
        const realSpan = Math.max(1, seg.realEnd - seg.realStart);
        const ratio = (realLp - seg.realStart) / realSpan;
        return seg.scaledStart + ratio * (seg.scaledEnd - seg.scaledStart);
      }
    }
    const last = segments[segments.length - 1];
    return last.scaledEnd + (realLp - last.realEnd);
  };

  const fromY = (scaledY: number): number => {
    const first = segments[0];
    if (scaledY <= first.scaledStart) {
      return first.realStart + (scaledY - first.scaledStart);
    }
    for (const seg of segments) {
      if (scaledY <= seg.scaledEnd) {
        const scaledSpan = Math.max(1, seg.scaledEnd - seg.scaledStart);
        const ratio = (scaledY - seg.scaledStart) / scaledSpan;
        return seg.realStart + ratio * (seg.realEnd - seg.realStart);
      }
    }
    const last = segments[segments.length - 1];
    return last.realEnd + (scaledY - last.scaledEnd);
  };

  // Generate clean real ticks ONLY inside active bands, keeping labels spaced apart
  const yMin = segments[0].scaledStart;
  const yMax = segments[segments.length - 1].scaledEnd;
  const minScaledSpacing = (yMax - yMin) / 8;
  const scaledTicks: number[] = [];

  for (const band of activeBands) {
    const span = band.max - band.min;
    const step = span > 800 ? 400 : span > 300 ? 200 : 100;
    const startTick = Math.ceil(band.min / step) * step;

    for (let realTick = startTick; realTick <= band.max; realTick += step) {
      const sy = toY(realTick);
      const prev = scaledTicks[scaledTicks.length - 1];
      if (prev === undefined || sy - prev >= minScaledSpacing * 0.72) {
        scaledTicks.push(sy);
      }
    }

    // Ensure the top of the highest band has a readable reference tick if not already close
    const bandTopSy = toY(band.max);
    const lastTick = scaledTicks[scaledTicks.length - 1];
    if (lastTick === undefined || bandTopSy - lastTick >= minScaledSpacing * 0.9) {
      scaledTicks.push(bandTopSy);
    }
  }

  return {
    isCompressed: true,
    yMin,
    yMax,
    scaledTicks,
    gaps,
    toY,
    fromY,
  };
}
