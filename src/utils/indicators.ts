/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Candle, SMCStructure, FVGBox, OBBox, DashboardSettings, TradeRecord } from '../types';

/**
 * Calculates exponential moving average
 */
export function calculateEMA(candles: Candle[], period: number): number[] {
  const emas: number[] = new Array(candles.length).fill(0);
  if (candles.length === 0) return emas;

  const multiplier = 2 / (period + 1);
  // Initial simple moving average to seed the EMA
  let initialSum = 0;
  const seedCount = Math.min(period, candles.length);
  for (let i = 0; i < seedCount; i++) {
    initialSum += candles[i].close;
  }
  const seedValue = initialSum / seedCount;
  emas[seedCount - 1] = seedValue;

  for (let i = 0; i < seedCount - 1; i++) {
    emas[i] = candles[i].close; // Fallback seed
  }

  for (let i = seedCount; i < candles.length; i++) {
    emas[i] = (candles[i].close - emas[i - 1]) * multiplier + emas[i - 1];
  }

  return emas;
}

/**
 * Calculates Volume Weighted Average Price (VWAP)
 * Resets daily to match standard day-trading vwap
 */
export function calculateVWAP(candles: Candle[]): number[] {
  const vwaps: number[] = new Array(candles.length).fill(0);
  if (candles.length === 0) return vwaps;

  let dayPvSum = 0;
  let dayVolSum = 0;
  let prevDayStr = '';

  for (let i = 0; i < candles.length; i++) {
    const candle = candles[i];
    // Simple day parser, e.g., assuming time string starts with date or we parse timestamp
    // Assuming candle.timestamp is unix in ms
    const date = new Date(candle.timestamp);
    const dayStr = date.toDateString();

    if (dayStr !== prevDayStr) {
      // New day, reset VWAP accumulations
      dayPvSum = 0;
      dayVolSum = 0;
      prevDayStr = dayStr;
    }

    const price = (candle.high + candle.low + candle.close) / 3;
    dayPvSum += price * candle.volume;
    dayVolSum += candle.volume;

    vwaps[i] = dayVolSum > 0 ? dayPvSum / dayVolSum : price;
  }

  return vwaps;
}

/**
 * Calculates Average True Range (ATR)
 */
export function calculateATR(candles: Candle[], period: number): number[] {
  const atrs: number[] = new Array(candles.length).fill(0);
  if (candles.length === 0) return atrs;

  const trs: number[] = new Array(candles.length).fill(0);
  trs[0] = candles[0].high - candles[0].low;

  for (let i = 1; i < candles.length; i++) {
    const high = candles[i].high;
    const low = candles[i].low;
    const prevClose = candles[i - 1].close;
    trs[i] = Math.max(
      high - low,
      Math.abs(high - prevClose),
      Math.abs(low - prevClose)
    );
  }

  // First ATR is simple average of TRs
  let firstSum = 0;
  const seedCount = Math.min(period, candles.length);
  for (let i = 0; i < seedCount; i++) {
    firstSum += trs[i];
  }
  atrs[seedCount - 1] = firstSum / seedCount;

  for (let i = 0; i < seedCount - 1; i++) {
    atrs[i] = trs[i]; // Fallback
  }

  for (let i = seedCount; i < candles.length; i++) {
    atrs[i] = (atrs[i - 1] * (period - 1) + trs[i]) / period;
  }

  return atrs;
}

/**
 * Parses and processes Smart Money Concepts (SMC) structure, FVGs, OBs, and Sweeps
 */
export function processSMC(
  candles: Candle[],
  settings: DashboardSettings
): {
  structures: SMCStructure[];
  fvgBoxes: FVGBox[];
  obBoxes: OBBox[];
  vwap: number[];
  ema50: number[];
  atr: number[];
} {
  const length = candles.length;
  const swingLen = settings.swingLen;
  const atrLen = settings.atrLength;

  // Calculate base indicators
  const vwap = calculateVWAP(candles);
  const ema50 = calculateEMA(candles, 50);
  const atr = calculateATR(candles, atrLen);

  const structures: SMCStructure[] = [];
  const fvgBoxes: FVGBox[] = [];
  const obBoxes: OBBox[] = [];

  if (length < swingLen * 2 + 5) {
    return { structures, fvgBoxes, obBoxes, vwap, ema50, atr };
  }

  // 1. Identify Pivot Swing Highs and Lows
  const isPivotHigh = (idx: number): boolean => {
    if (idx < swingLen || idx >= length - swingLen) return false;
    const val = candles[idx].high;
    for (let i = idx - swingLen; i <= idx + swingLen; i++) {
      if (i === idx) continue;
      if (candles[i].high > val) return false;
    }
    return true;
  };

  const isPivotLow = (idx: number): boolean => {
    if (idx < swingLen || idx >= length - swingLen) return false;
    const val = candles[idx].low;
    for (let i = idx - swingLen; i <= idx + swingLen; i++) {
      if (i === idx) continue;
      if (candles[i].low < val) return false;
    }
    return true;
  };

  // Keep track of pivots
  const pivotHighs: { index: number; price: number }[] = [];
  const pivotLows: { index: number; price: number }[] = [];

  for (let i = swingLen; i < length - swingLen; i++) {
    if (isPivotHigh(i)) {
      pivotHighs.push({ index: i, price: candles[i].high });
    }
    if (isPivotLow(i)) {
      pivotLows.push({ index: i, price: candles[i].low });
    }
  }

  // Define Swing High (HH/LH) and Swing Low (HL/LL) labels
  for (let k = 0; k < pivotHighs.length; k++) {
    const cur = pivotHighs[k];
    const prev = k > 0 ? pivotHighs[k - 1] : null;
    let label = 'SH'; // Swing High default
    let type: 'HH' | 'LH' = 'LH';

    if (prev) {
      if (cur.price > prev.price) {
        label = 'HH';
        type = 'HH';
      } else {
        label = 'LH';
        type = 'LH';
      }
    }
    structures.push({
      id: `sh_${cur.index}`,
      type,
      candleIndex: cur.index,
      price: cur.price,
      direction: 'BEAR',
      label,
    });
  }

  for (let k = 0; k < pivotLows.length; k++) {
    const cur = pivotLows[k];
    const prev = k > 0 ? pivotLows[k - 1] : null;
    let label = 'SL'; // Swing Low default
    let type: 'HL' | 'LL' = 'LL';

    if (prev) {
      if (cur.price > prev.price) {
        label = 'HL';
        type = 'HL';
      } else {
        label = 'LL';
        type = 'LL';
      }
    }
    structures.push({
      id: `sl_${cur.index}`,
      type,
      candleIndex: cur.index,
      price: cur.price,
      direction: 'BULL',
      label,
    });
  }

  // 2. Identify Hybrid FVGs
  // A standard bull FVG is when candle i-2 low > candle i high
  // Hybrid Bull FVG adds the body refinement: candle i-2 body low > candle i body high
  for (let i = 2; i < length; i++) {
    const c2 = candles[i - 2];
    const c0 = candles[i];

    // Standard high/low wicks
    const wickBull = c2.low > c0.high;
    const wickBear = c2.high < c0.low;

    // Body bounds
    const c2BodyLow = Math.min(c2.close, c2.open);
    const c2BodyHigh = Math.max(c2.close, c2.open);
    const c0BodyLow = Math.min(c0.close, c0.open);
    const c0BodyHigh = Math.max(c0.close, c0.open);

    const bodyBull = c2BodyLow > c0BodyHigh;
    const bodyBear = c2BodyHigh < c0BodyLow;

    // We can show dynamic FVG Boxes
    if (wickBull && bodyBull) {
      fvgBoxes.push({
        id: `fvg_bull_${i}`,
        type: 'BULL',
        top: c2.low,
        bottom: c0.high,
        startCandleIndex: i - 1,
        endCandleIndex: -1,
        mitigated: false,
      });
    } else if (wickBear && bodyBear) {
      fvgBoxes.push({
        id: `fvg_bear_${i}`,
        type: 'BEAR',
        top: c0.low,
        bottom: c2.high,
        startCandleIndex: i - 1,
        endCandleIndex: -1,
        mitigated: false,
      });
    }
  }

  // Check mitigation of FVG boxes
  fvgBoxes.forEach((box) => {
    for (let j = box.startCandleIndex + 2; j < length; j++) {
      const c = candles[j];
      if (box.type === 'BULL') {
        // Mitigated if price dips below the FVG top (liquidated/filled the gap)
        if (c.low <= box.top) {
          box.mitigated = true;
          box.endCandleIndex = j;
          break;
        }
      } else {
        // Bear FVG mitigated if price rallies above the FVG bottom
        if (c.high >= box.bottom) {
          box.mitigated = true;
          box.endCandleIndex = j;
          break;
        }
      }
    }
  });

  // 3. Break of Structure (BOS) & Order Blocks (OB)
  // Let's sweep candles to find closures above pivot highs / lows (BOS)
  let lastActivePivotHigh: { index: number; price: number } | null = null;
  let lastActivePivotLow: { index: number; price: number } | null = null;

  for (let i = 0; i < length; i++) {
    // Keep reference of current pivot
    const foundPH = pivotHighs.find((p) => p.index === i);
    if (foundPH) lastActivePivotHigh = foundPH;

    const foundPL = pivotLows.find((p) => p.index === i);
    if (foundPL) lastActivePivotLow = foundPL;

    // Check BOS
    if (lastActivePivotHigh && candles[i].close > lastActivePivotHigh.price && i > lastActivePivotHigh.index) {
      // Bullish BOS!
      structures.push({
        id: `bos_up_${i}`,
        type: 'BOS',
        candleIndex: i,
        price: lastActivePivotHigh.price,
        direction: 'BULL',
        label: 'BOS ↑',
      });

      // Form Order Block: lowest bearish or previous down-candle in the swing leg before pull starts
      // Let's locate the lowest low between the pivot high and index, or a few bars before
      let lowestIdx = lastActivePivotHigh.index;
      for (let j = Math.max(0, lastActivePivotHigh.index - 5); j <= lastActivePivotHigh.index; j++) {
        if (candles[j].low < candles[lowestIdx].low) lowestIdx = j;
      }
      
      const obCandle = candles[lowestIdx];
      obBoxes.push({
        id: `ob_bull_${i}`,
        type: 'BULL',
        top: obCandle.high,
        bottom: obCandle.low,
        startCandleIndex: lowestIdx,
        endCandleIndex: -1,
        mitigated: false,
      });

      lastActivePivotHigh = null; // Used
    }

    if (lastActivePivotLow && candles[i].close < lastActivePivotLow.price && i > lastActivePivotLow.index) {
      // Bearish BOS!
      structures.push({
        id: `bos_down_${i}`,
        type: 'BOS',
        candleIndex: i,
        price: lastActivePivotLow.price,
        direction: 'BEAR',
        label: 'BOS ↓',
      });

      // Form Order Block: highest bullish candle or previous up-candle
      let highestIdx = lastActivePivotLow.index;
      for (let j = Math.max(0, lastActivePivotLow.index - 5); j <= lastActivePivotLow.index; j++) {
        if (candles[j].high > candles[highestIdx].high) highestIdx = j;
      }

      const obCandle = candles[highestIdx];
      obBoxes.push({
        id: `ob_bear_${i}`,
        type: 'BEAR',
        top: obCandle.high,
        bottom: obCandle.low,
        startCandleIndex: highestIdx,
        endCandleIndex: -1,
        mitigated: false,
      });

      lastActivePivotLow = null; // Used
    }
  }

  // Check Mitigation of OB boxes
  obBoxes.forEach((ob) => {
    for (let j = ob.startCandleIndex + 1; j < length; j++) {
      const c = candles[j];
      if (ob.type === 'BULL') {
        // Price retouches the order block top
        if (c.low <= ob.top && c.low >= ob.bottom) {
          ob.mitigated = true;
          ob.endCandleIndex = j;
          break;
        }
      } else {
        // Price retouches the order block bottom
        if (c.high >= ob.bottom && c.high <= ob.top) {
          ob.mitigated = true;
          ob.endCandleIndex = j;
          break;
        }
      }
    }
  });

  // 4. Identify Sweeps (Liquidity grab)
  // High sweeps swing high and closes back below. Low sweeps swing low and closes back above.
  pivotHighs.forEach((p) => {
    for (let j = p.index + 1; j < Math.min(length, p.index + 15); j++) {
      const c = candles[j];
      if (c.high > p.price && c.close < p.price) {
        structures.push({
          id: `sweep_high_${j}`,
          type: 'SWEEP',
          candleIndex: j,
          price: c.high,
          direction: 'BEAR',
          label: 'SWEEP ⚡',
        });
        break; // Only mark the first sweep of this level
      }
    }
  });

  pivotLows.forEach((p) => {
    for (let j = p.index + 1; j < Math.min(length, p.index + 15); j++) {
      const c = candles[j];
      if (c.low < p.price && c.close > p.price) {
        structures.push({
          id: `sweep_low_${j}`,
          type: 'SWEEP',
          candleIndex: j,
          price: c.low,
          direction: 'BULL',
          label: 'SWEEP ⚡',
        });
        break;
      }
    }
  });

  return {
    structures,
    fvgBoxes,
    obBoxes,
    vwap,
    ema50,
    atr,
  };
}

/**
 * Checks if current time is within a specified session string e.g. "0800-1100"
 */
export function isInSession(timestamp: number, sessionStr: string): boolean {
  if (!sessionStr) return true;
  const match = sessionStr.match(/^(\d{2})(\d{2})-(\d{2})(\d{2})$/);
  if (!match) return true;

  const date = new Date(timestamp);
  // Get London/NY hours or local hour based on trading session
  // For standard mock, let's use the UTC/local hour of the candle
  const hour = date.getUTCHours();
  const min = date.getUTCMinutes();
  const currentMinutes = hour * 60 + min;

  const startHour = parseInt(match[1]);
  const startMin = parseInt(match[2]);
  const endHour = parseInt(match[3]);
  const endMin = parseInt(match[4]);

  const startMinutes = startHour * 60 + startMin;
  const endMinutes = endHour * 60 + endMin;

  if (startMinutes <= endMinutes) {
    return currentMinutes >= startMinutes && currentMinutes <= endMinutes;
  } else {
    // Overlap midnight
    return currentMinutes >= startMinutes || currentMinutes <= endMinutes;
  }
}
