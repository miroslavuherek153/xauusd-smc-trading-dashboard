/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { BacktestSummary, TradeRecord, DashboardSettings, Candle } from '../types';
import { runBacktest } from '../utils/mockData';
import { Play, TrendingUp, BarChart2, Calendar, ShieldCheck, Activity, ChevronDown, ChevronUp } from 'lucide-react';

interface BacktestSuitePanelProps {
  candles: Candle[];
  settings: DashboardSettings;
  onApplyBacktestHistory: (records: TradeRecord[]) => void;
  isSimulatingLive: boolean;
  onToggleLiveSimulation: () => void;
}

export default function BacktestSuitePanel({
  candles,
  settings,
  onApplyBacktestHistory,
  isSimulatingLive,
  onToggleLiveSimulation,
}: BacktestSuitePanelProps) {
  const [backtestStats, setBacktestStats] = useState<BacktestSummary | null>(null);
  const [records, setRecords] = useState<TradeRecord[]>([]);
  const [showLogDetail, setShowLogDetail] = useState<boolean>(false);
  const [isRunningBacktest, setIsRunningBacktest] = useState<boolean>(false);

  const executeBacktestSimulation = () => {
    setIsRunningBacktest(true);
    setTimeout(() => {
      const { summary, records: testRecords } = runBacktest(candles, settings);
      setBacktestStats(summary);
      setRecords(testRecords);
      onApplyBacktestHistory(testRecords);
      setIsRunningBacktest(false);
    }, 600); // simulation delay for nice premium user feedback
  };

  // Run backtest automatically once on load
  React.useEffect(() => {
    const { summary, records: testRecords } = runBacktest(candles, settings);
    setBacktestStats(summary);
    setRecords(testRecords);
  }, []);

  return (
    <div id="backtest-suite-panel" className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-xl flex flex-col h-full font-sans">
      {/* Header controls block */}
      <div className="bg-[#0F131E] border-b border-slate-800 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <BarChart2 className="h-4.5 w-4.5 text-blue-400" />
          <h2 className="text-sm font-semibold text-slate-200 tracking-tight">STG Backtesting Setup & Auto Trade</h2>
        </div>
        
        {/* Toggle live accelerated auto-trader simulation */}
        <div className="flex items-center gap-2">
          <button
            onClick={onToggleLiveSimulation}
            className={`px-3 py-1 text-xs rounded font-semibold transition flex items-center gap-1 cursor-pointer select-none ${
              isSimulatingLive 
                ? 'bg-rose-500 text-white animate-pulse hover:bg-rose-600' 
                : 'bg-emerald-600 text-white hover:bg-emerald-500'
            }`}
            id="btn-toggle-cycle-simulation"
          >
            <Activity className="h-3.5 w-3.5 shrink-0" />
            {isSimulatingLive ? 'Pause Auto Trade' : 'Start Auto Trade'}
          </button>

          <button
            onClick={executeBacktestSimulation}
            disabled={isRunningBacktest}
            className="bg-blue-600 hover:bg-blue-500 disabled:bg-slate-800 text-white text-xs font-semibold px-3 py-1 rounded transition cursor-pointer"
            id="btn-run-backtest-instance"
          >
            {isRunningBacktest ? 'Processing...' : 'Run Backtest'}
          </button>
        </div>
      </div>

      {/* Main statistics grid */}
      <div className="p-4 flex-grow overflow-y-auto space-y-4 scrollbar-thin">
        {backtestStats ? (
          <div>
            {/* Quick system status */}
            <div className="mb-3 p-2 bg-[#121625] rounded border border-slate-800 flex items-center justify-between text-[11px]">
              <span className="text-slate-400 font-sans">Tested Strategy :</span>
              <span className="font-mono text-blue-400 font-bold">
                {settings.tradingStrategy === 'SMC_HYBRID' ? 'MTP SMC Hybrid V7.3 ⚡' : 'H1 Volatility Breakout 📈'}
              </span>
            </div>

            {/* Premium dashboard bento cards stats */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div className="bg-[#0B0F19] rounded-lg p-3 border border-slate-850/60 font-mono">
                <div className="text-[10px] text-slate-500 font-sans">NET PROFIT ($)</div>
                <div className={`text-base font-extrabold ${backtestStats.netProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {backtestStats.netProfit >= 0 ? '+' : ''}${backtestStats.netProfit.toFixed(2)}
                </div>
                <span className={`text-[9px] font-semibold ${backtestStats.netProfitPct >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {backtestStats.netProfitPct >= 0 ? '+' : ''}{backtestStats.netProfitPct.toFixed(2)}% account
                </span>
              </div>

              <div className="bg-[#0B0F19] rounded-lg p-3 border border-slate-850/60 font-mono">
                <div className="text-[10px] text-slate-500 font-sans">PROFIT FACTOR</div>
                <div className="text-base font-extrabold text-blue-400">
                  {backtestStats.profitFactor.toFixed(2)}
                </div>
                <span className="text-[9px] text-slate-500 font-sans">Gross Win / Loss ratio</span>
              </div>

              <div className="bg-[#0B0F19] rounded-lg p-3 border border-slate-850/60 font-mono">
                <div className="text-[10px] text-slate-500 font-sans">WIN RATE %</div>
                <div className="text-base font-extrabold text-emerald-400">
                  {backtestStats.winRate.toFixed(1)}%
                </div>
                <span className="text-[9px] text-slate-500 font-sans">
                  {backtestStats.winCount} Wins / {backtestStats.lossCount} Losses
                </span>
              </div>

              <div className="bg-[#0B0F19] rounded-lg p-3 border border-slate-850/60 font-mono">
                <div className="text-[10px] text-slate-500 font-sans">MAX DRAWDOWN</div>
                <div className="text-base font-extrabold text-rose-400">
                  {backtestStats.maxDrawdown.toFixed(1)}%
                </div>
                <span className="text-[9px] text-slate-500 font-sans">Portfolio peak protection</span>
              </div>
            </div>

            {/* Auxiliary Statistics details table list */}
            <div className="mt-3.5 grid grid-cols-2 gap-4 border-t border-slate-800/80 pt-3.5">
              <div className="flex items-center justify-between text-xs bg-slate-950 p-2 rounded">
                <span className="text-slate-400">Avg Win Trade</span>
                <span className="font-mono text-emerald-400 font-bold">+${backtestStats.avgWin.toFixed(2)}</span>
              </div>
              <div className="flex items-center justify-between text-xs bg-slate-950 p-2 rounded">
                <span className="text-slate-400">Avg Loss Trade</span>
                <span className="font-mono text-rose-400 font-bold">-${backtestStats.avgLoss.toFixed(2)}</span>
              </div>
            </div>

            {/* Expandable trades layout table */}
            <div className="mt-4 border border-slate-800 rounded-lg overflow-hidden bg-slate-950">
              <button
                onClick={() => setShowLogDetail(!showLogDetail)}
                className="w-full flex items-center justify-between p-3 text-xs bg-[#111624] text-slate-300 font-semibold cursor-pointer"
                id="btn-toggle-backtest-log"
              >
                <span className="flex items-center gap-1.5">
                  <Calendar className="h-4 w-4 text-slate-400" />
                  SMC backtest trade ledger ({records.length} total signals)
                </span>
                {showLogDetail ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              </button>

              {showLogDetail && (
                <div className="border-t border-slate-800 max-h-[160px] overflow-y-auto scrollbar-thin">
                  <table className="w-full text-[10px] font-mono text-left text-slate-400">
                    <thead className="bg-slate-900 text-slate-500 font-sans text-[8.5px] uppercase border-b border-slate-850">
                      <tr>
                        <th className="p-2">Type</th>
                        <th className="p-2">Lots</th>
                        <th className="p-2">Entry</th>
                        <th className="p-2">Exit</th>
                        <th className="p-2 text-right">Result PNL</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-900">
                      {records.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="p-3 text-center text-slate-500 font-serif">
                            No backtest records logged yet.
                          </td>
                        </tr>
                      ) : (
                        records.map((rec) => (
                          <tr key={rec.id} className="hover:bg-slate-900/60 transition">
                            <td className="p-2">
                              <span className={`px-1 rounded text-[8px] font-bold ${
                                rec.side === 'BUY' ? 'bg-emerald-500/10 text-emerald-400' : 'bg-rose-500/10 text-rose-400'
                              }`}>
                                {rec.side}
                              </span>
                            </td>
                            <td className="p-2">{rec.lots}</td>
                            <td className="p-2">${rec.entryPrice.toFixed(1)}</td>
                            <td className="p-2">${rec.exitPrice.toFixed(1)}</td>
                            <td className={`p-2 text-right font-bold ${rec.pnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                              {rec.pnl >= 0 ? '+' : ''}${rec.pnl.toFixed(2)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="text-center py-12 text-slate-500 text-xs">
            Calculating historical backtest records for gold trends...
          </div>
        )}
      </div>
    </div>
  );
}
