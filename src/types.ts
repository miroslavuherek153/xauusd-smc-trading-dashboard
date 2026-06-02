/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface Candle {
  time: string; // formatted date/time e.g. "09:00" or "Jun 2, 09:00"
  timestamp: number; // unix timestamp
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  vwap?: number;
  ema50?: number;
}

export type SMCStructureType = 'HH' | 'HL' | 'LH' | 'LL' | 'BOS' | 'CHoCH' | 'SWEEP';

export interface SMCStructure {
  id: string;
  type: SMCStructureType;
  candleIndex: number;
  price: number;
  direction: 'BULL' | 'BEAR';
  label: string;
}

export interface FVGBox {
  id: string;
  type: 'BULL' | 'BEAR';
  top: number;
  bottom: number;
  startCandleIndex: number;
  endCandleIndex: number; // index where it gets mitigated, or -1 if active
  mitigated: boolean;
}

export interface OBBox {
  id: string;
  type: 'BULL' | 'BEAR';
  top: number;
  bottom: number;
  startCandleIndex: number;
  endCandleIndex: number; // index where it gets mitigated, or -1 if active
  mitigated: boolean;
}

export interface TradingPosition {
  id: string;
  broker: string; // 'MT5' | 'OANDA' | 'IB'
  symbol: string; // 'XAUUSD'
  side: 'BUY' | 'SELL';
  lots: number;
  entryPrice: number;
  currentPrice: number;
  sl: number;
  tp: number;
  pnl: number;
  timestamp: number;
}

export interface PendingOrder {
  id: string;
  broker: string;
  symbol: string;
  side: 'BUY' | 'SELL';
  type: 'LIMIT' | 'STOP';
  lots: number;
  price: number;
  sl: number;
  tp: number;
  timestamp: number;
}

export interface PriceAlert {
  id: string;
  type: 'PRICE' | 'FVG' | 'OB' | 'SWEEP' | 'STRATEGY';
  symbol: string;
  condition: 'ABOVE' | 'BELOW' | 'MITIGATION' | 'FORMED' | 'SIGNAL';
  value?: number; // for price value
  status: 'ACTIVE' | 'TRIGGERED';
  createdAt: number;
  triggeredAt?: number;
  message: string;
}

export interface DashboardSettings {
  // SMC Settings
  swingLen: number;
  atrLength: number;
  autoMode: boolean;
  tradingStrategy: 'SMC_HYBRID' | 'H1_BREAKOUT'; // Add toggle!
  
  // Risk Settings
  accountSize: number;
  riskPct: number; // e.g. 1.0 (meaning 1.0%)
  contractSz: number; // e.g. 100 for standard gold contract size
  maxAtrMult: number; // Take Profit ATR Multiplier
  slAtrMult: number; // Stop Loss ATR Multiplier
  be_atr_mult: number; // Break-Even ATR Multiplier
  
  // Session Settings
  use_session: boolean;
  session_london: string; // "0800-1100"
  session_ny: string; // "1430-1700"
  
  // Display Options
  show_fvg_boxes: boolean;
  show_ob_boxes: boolean;
  show_sweep_marks: boolean;
  show_killzones: boolean;
  show_oem_levels: boolean;
  fvg_opacity: number; // 0-100
  ob_opacity: number; // 0-100
  show_vwap: boolean;
  show_ema50: boolean;
}

export interface TradeRecord {
  id: string;
  symbol: string;
  side: 'BUY' | 'SELL';
  lots: number;
  entryPrice: number;
  exitPrice: number;
  entryTime: number;
  exitTime: number;
  pnl: number;
  result: 'TP' | 'SL' | 'BE' | 'MANUAL';
  strategyName: string;
}

export interface BacktestSummary {
  netProfit: number;
  netProfitPct: number;
  profitFactor: number;
  totalTrades: number;
  winCount: number;
  lossCount: number;
  winRate: number; // %
  maxDrawdown: number; // %
  avgWin: number;
  avgLoss: number;
}
