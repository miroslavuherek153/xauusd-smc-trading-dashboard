/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Candle, DashboardSettings, TradeRecord, BacktestSummary } from '../types';
import { processSMC, isInSession } from './indicators';

/**
 * Creates a series of realistic historical candles for Gold starting around $4,480.
 * Mimics SMC, FVG, OB, Liquidity Sweeps, and VWAP trends.
 */
export function generateHistoricalCandles(count: number = 120): Candle[] {
  const candles: Candle[] = [];
  let currentPrice = 4510.0;
  // Standard gold timestamp starting from several days ago, discrete 1-hour increments
  let currentTimestamp = Date.now() - count * 60 * 60 * 1000;

  // Let's model a realistic SMC cycle:
  // 1. Initial bearish trend (0 to 35): Creates Bearish OB and Bearish FVGs
  // 2. Accumulation & Low Sweep (36 to 50): Liquidity grab, forms Swing Lows
  // 3. Breakout High / BOS (51 to 75): Strong Bullish push, creates Bullish OB and Bullish FVGs
  // 4. Return to OB / Mitigation (76 to 90): Dips down to test OB & fill FVG. Hits confluence long trigger!
  // 5. Huge continuation rally (91 to 110): Golden surge up to $4,540+
  // 6. Distribution & Sweep (111 to current): Over VWAP, then high sweeps and drops below VWAP triggering SHORT setup

  for (let i = 0; i < count; i++) {
    const timestamp = currentTimestamp + i * 60 * 60 * 1000;
    const dateObj = new Date(timestamp);
    const hourStr = dateObj.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
    const dateStr = dateObj.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
    }) + `, ${hourStr}`;

    let trend = 0;
    let volatility = 2.5;

    if (i < 35) {
      // 1. Bearish Trend
      trend = -0.9;
      volatility = 3.5;
    } else if (i >= 35 && i < 50) {
      // 2. Accumulation Range
      trend = Math.sin((i - 35) * 0.5) * 1.2;
      volatility = 2.0;
      // Add a distinct liquidity sweep down at bar 44
      if (i === 44) {
        trend = -8.0; // Sharp drop to sweep lows
      } else if (i === 45) {
        trend = 9.0; // Snapback above low
      }
    } else if (i >= 50 && i < 75) {
      // 3. Breakout High / Bullish expansion
      trend = 1.6;
      volatility = 4.0;
    } else if (i >= 75 && i < 90) {
      // 4. Retracement / Mitigation pull-back
      trend = -0.8;
      volatility = 2.5;
    } else if (i >= 90 && i < 112) {
      // 5. Distribution / Continuation rally
      trend = 1.3;
      volatility = 3.5;
    } else {
      // 6. Distribution, Sweep High, and drop
      trend = i === 115 ? 7.0 : i === 116 ? -9.5 : -1.0;
      volatility = 3.0;
    }

    // Apply baseline drift to simulate random walk on top of structural waves
    const noise = (Math.random() - 0.5) * volatility;
    const open = currentPrice;
    const close = Math.max(4400, open + trend + noise);
    
    // Ensure High/Low are outside Open/Close range
    let high = Math.max(open, close) + Math.random() * volatility;
    let low = Math.min(open, close) - Math.random() * volatility;

    // Apply exact custom spikes for visual demonstration
    if (i === 44) {
      low = open - 18.0; // Long tail sweep
      high = open + 1.5;
    }
    if (i === 115) {
      high = open + 16.0; // Long tail high sweep
      low = open - 2.0;
    }

    candles.push({
      time: dateStr,
      timestamp,
      open: Number(open.toFixed(2)),
      high: Number(high.toFixed(2)),
      low: Number(low.toFixed(2)),
      close: Number(close.toFixed(2)),
      volume: Math.floor(5000 + Math.random() * 8000),
    });

    currentPrice = close;
  }

  return candles;
}

/**
 * Default trading template settings
 */
export const DEFAULT_DASHBOARD_SETTINGS: DashboardSettings = {
  swingLen: 8,
  atrLength: 14,
  autoMode: true,
  tradingStrategy: 'SMC_HYBRID',
  accountSize: 10000.0,
  riskPct: 1.0,
  contractSz: 100.0, // Multiplier for micro gold size or standard lots
  maxAtrMult: 4.0,
  slAtrMult: 2.0,
  be_atr_mult: 1.5,
  use_session: true,
  session_london: '0800-1100',
  session_ny: '1430-1700',
  show_fvg_boxes: true,
  show_ob_boxes: true,
  show_sweep_marks: true,
  show_killzones: true,
  show_oem_levels: true,
  fvg_opacity: 15, // Percent translucent
  ob_opacity: 20,
  show_vwap: true,
  show_ema50: true,
};

/**
 * Runs a deterministic backtest on historical candles based on settings
 */
export function runBacktest(
  candles: Candle[],
  settings: DashboardSettings
): {
  summary: BacktestSummary;
  records: TradeRecord[];
} {
  const { structures, fvgBoxes, obBoxes, vwap, atr } = processSMC(candles, settings);
  const records: TradeRecord[] = [];
  
  let activePosition: {
    id: string;
    side: 'BUY' | 'SELL';
    entryPrice: number;
    sl: number;
    tp: number;
    entryTime: number;
    lots: number;
    mitigatedAtIdx: number;
  } | null = null;

  // Let's loop candles starting from 30 (when indicator values stabilize)
  for (let i = 30; i < candles.length; i++) {
    const c = candles[i];
    const currentAtr = atr[i] || 2.5;
    const currentVwap = vwap[i] || c.close;

    // Check if we have an active trade to manage
    if (activePosition) {
      const pos = activePosition;
      
      // Check high/low for exit
      let exited = false;
      let exitPrice = 0;
      let result: 'TP' | 'SL' | 'BE' | 'MANUAL' = 'MANUAL';

      if (pos.side === 'BUY') {
        const beTrigger = pos.entryPrice + (currentAtr * settings.be_atr_mult);
        // Break-Even trailing management
        let currentSL = pos.sl;
        if (c.high >= beTrigger) {
          currentSL = pos.entryPrice; // Move to BE!
        }

        if (c.low <= currentSL) {
          // Stopped out
          exited = true;
          exitPrice = currentSL;
          result = currentSL === pos.entryPrice ? 'BE' : 'SL';
        } else if (c.high >= pos.tp) {
          // Target hit
          exited = true;
          exitPrice = pos.tp;
          result = 'TP';
        }
      } else {
        // SELL Side exit management
        const beTrigger = pos.entryPrice - (currentAtr * settings.be_atr_mult);
        let currentSL = pos.sl;
        if (c.low <= beTrigger) {
          currentSL = pos.entryPrice; // Move to BE!
        }

        if (c.high >= currentSL) {
          exited = true;
          exitPrice = currentSL;
          result = currentSL === pos.entryPrice ? 'BE' : 'SL';
        } else if (c.low <= pos.tp) {
          exited = true;
          exitPrice = pos.tp;
          result = 'TP';
        }
      }

      if (exited) {
        const pnl =
          pos.side === 'BUY'
            ? (exitPrice - pos.entryPrice) * pos.lots * settings.contractSz
            : (pos.entryPrice - exitPrice) * pos.lots * settings.contractSz;

        records.push({
          id: pos.id,
          symbol: 'XAUUSD',
          side: pos.side,
          lots: pos.lots,
          entryPrice: Number(pos.entryPrice.toFixed(2)),
          exitPrice: Number(exitPrice.toFixed(2)),
          entryTime: pos.entryTime,
          exitTime: c.timestamp,
          pnl: Number(pnl.toFixed(2)),
          result,
          strategyName: settings.tradingStrategy === 'SMC_HYBRID' ? 'MTP SMC Hybrid V7.3' : 'H1 Breakout Setup',
        });

        activePosition = null; // Position closed
      }
      continue; // Skip looking for entries while in a trade
    }

    // SESSION Filter
    const inSession = !settings.use_session || isInSession(c.timestamp, settings.session_london) || isInSession(c.timestamp, settings.session_ny);
    if (!inSession) continue;

    // STRATEGY 1: SMC HYBRID CONFLUENCE
    if (settings.tradingStrategy === 'SMC_HYBRID') {
      // Find active FVG
      const activeFVG = fvgBoxes.find((b) => b.startCandleIndex <= i && (!b.mitigated || b.endCandleIndex >= i));
      // Find active OB
      const activeOB = obBoxes.find((b) => b.startCandleIndex <= i && (!b.mitigated || b.endCandleIndex >= i));
      // Find Sweep nearby
      const recentSweep = structures.find(
        (s) => s.type === 'SWEEP' && s.candleIndex <= i && s.candleIndex >= i - 8
      );

      if (activeFVG && activeOB && recentSweep) {
        if (activeFVG.type === 'BULL' && activeOB.type === 'BULL' && recentSweep.direction === 'BULL') {
          // BUY Setup!
          const sl = c.close - currentAtr * settings.slAtrMult;
          const tp = c.close + currentAtr * settings.maxAtrMult;
          const riskPriceDist = c.close - sl;
          const lots = (settings.accountSize * settings.riskPct / 100) / (riskPriceDist * settings.contractSz || 1);

          activePosition = {
            id: `backtest_trade_${i}`,
            side: 'BUY',
            entryPrice: c.close,
            sl,
            tp,
            entryTime: c.timestamp,
            lots: Number(Math.max(0.01, lots).toFixed(2)),
            mitigatedAtIdx: i,
          };
        } else if (activeFVG.type === 'BEAR' && activeOB.type === 'BEAR' && recentSweep.direction === 'BEAR') {
          // SELL Setup!
          const sl = c.close + currentAtr * settings.slAtrMult;
          const tp = c.close - currentAtr * settings.maxAtrMult;
          const riskPriceDist = sl - c.close;
          const lots = (settings.accountSize * settings.riskPct / 100) / (riskPriceDist * settings.contractSz || 1);

          activePosition = {
            id: `backtest_trade_${i}`,
            side: 'SELL',
            entryPrice: c.close,
            sl,
            tp,
            entryTime: c.timestamp,
            lots: Number(Math.max(0.01, lots).toFixed(2)),
            mitigatedAtIdx: i,
          };
        }
      }
    } 
    // STRATEGY 2: H1 BREAKOUT Setup
    else {
      // If candle closed above VWAP, place Stop Entry above high
      const isAboveVwap = c.close > currentVwap;
      const prevC = candles[i - 1];
      
      if (isAboveVwap && prevC) {
        // Place buy stop above previous candle High
        const entryPrice = prevC.high + 0.3; // Spread added
        const sl = entryPrice - 4.5;
        const tp = entryPrice + 2.0;
        
        // Check if current candle sweeps or fills this stop
        if (c.high >= entryPrice) {
          const lots = (settings.accountSize * settings.riskPct / 100) / (4.5 * settings.contractSz);
          activePosition = {
            id: `backtest_h1_${i}`,
            side: 'BUY',
            entryPrice,
            sl,
            tp,
            entryTime: c.timestamp,
            lots: Number(Math.max(0.01, lots).toFixed(2)),
            mitigatedAtIdx: i,
          };
        }
      } else if (!isAboveVwap && prevC) {
        // Place sell stop below previous candle Low
        const entryPrice = prevC.low - 0.3;
        const sl = entryPrice + 4.5;
        const tp = entryPrice - 2.0;

        if (c.low <= entryPrice) {
          const lots = (settings.accountSize * settings.riskPct / 100) / (4.5 * settings.contractSz);
          activePosition = {
            id: `backtest_h1_${i}`,
            side: 'SELL',
            entryPrice,
            sl,
            tp,
            entryTime: c.timestamp,
            lots: Number(Math.max(0.01, lots).toFixed(2)),
            mitigatedAtIdx: i,
          };
        }
      }
    }
  }

  // Calculate statistics
  let netProfit = 0;
  let winCount = 0;
  let lossCount = 0;
  let totalWinPnL = 0;
  let totalLossPnL = 0;

  records.forEach((r) => {
    netProfit += r.pnl;
    if (r.pnl > 0) {
      winCount++;
      totalWinPnL += r.pnl;
    } else if (r.pnl < 0) {
      lossCount++;
      totalLossPnL += Math.abs(r.pnl);
    }
  });

  const totalTrades = records.length;
  const winRate = totalTrades > 0 ? (winCount / totalTrades) * 100 : 0;
  const netProfitPct = (netProfit / settings.accountSize) * 100;
  const profitFactor = totalLossPnL > 0 ? totalWinPnL / totalLossPnL : totalWinPnL > 0 ? 9.99 : 0;
  const avgWin = winCount > 0 ? totalWinPnL / winCount : 0;
  const avgLoss = lossCount > 0 ? totalLossPnL / lossCount : 0;

  // Max drawdown simulation based on compounding records
  let peak = settings.accountSize;
  let currentBalance = settings.accountSize;
  let maxDrawdown = 0;

  records.forEach((r) => {
    currentBalance += r.pnl;
    if (currentBalance > peak) peak = currentBalance;
    const dd = ((peak - currentBalance) / peak) * 100;
    if (dd > maxDrawdown) maxDrawdown = dd;
  });

  const summary: BacktestSummary = {
    netProfit: Number(netProfit.toFixed(2)),
    netProfitPct: Number(netProfitPct.toFixed(2)),
    profitFactor: Number(profitFactor.toFixed(2)),
    totalTrades,
    winCount,
    lossCount,
    winRate: Number(winRate.toFixed(2)),
    maxDrawdown: Number(maxDrawdown.toFixed(2)),
    avgWin: Number(avgWin.toFixed(2)),
    avgLoss: Number(avgLoss.toFixed(2)),
  };

  return { summary, records };
}
