/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Candle,
  DashboardSettings,
  TradingPosition,
  PendingOrder,
  PriceAlert,
  TradeRecord,
} from './types';
import {
  generateHistoricalCandles,
  DEFAULT_DASHBOARD_SETTINGS,
  runBacktest,
} from './utils/mockData';
import { processSMC } from './utils/indicators';
import GoldChartCanvas from './components/GoldChartCanvas';
import IndicatorSettingsPanel from './components/IndicatorSettingsPanel';
import BrokerPanel from './components/BrokerPanel';
import AlertsPanel from './components/AlertsPanel';
import BacktestSuitePanel from './components/BacktestSuitePanel';
import { LineChart, Bell, Activity, Sparkles, User, Info, Wifi, Coins } from 'lucide-react';

export default function App() {
  // 1. Core terminal states
  const [candles, setCandles] = useState<Candle[]>([]);
  const [settings, setSettings] = useState<DashboardSettings>(DEFAULT_DASHBOARD_SETTINGS);
  const [currentPrice, setCurrentPrice] = useState<number>(4510.0);
  const [activePositions, setActivePositions] = useState<TradingPosition[]>([]);
  const [pendingOrders, setPendingOrders] = useState<PendingOrder[]>([]);
  const [tradeHistory, setTradeHistory] = useState<TradeRecord[]>([]);
  const [alerts, setAlerts] = useState<PriceAlert[]>([]);
  const [accountBalance, setAccountBalance] = useState<number>(10000.0);
  const [isSimulatingLive, setIsSimulatingLive] = useState<boolean>(false);
  const [systemLogs, setSystemLogs] = useState<string[]>([]);

  // Simulation tick counter to trigger next candle
  const ticksInCurrentCandle = useRef<number>(0);
  const latestPriceRef = useRef<number>(4510.0);

  // Initialize data on load
  useEffect(() => {
    const historical = generateHistoricalCandles(110);
    setCandles(historical);
    const lastClose = historical[historical.length - 1].close;
    setCurrentPrice(lastClose);
    latestPriceRef.current = lastClose;

    // Load initial backtest results to populate history trade logs automatically!
    const { records } = runBacktest(historical, DEFAULT_DASHBOARD_SETTINGS);
    setTradeHistory(records.slice(-10)); // Seed last 10 historical records

    // Insert generic starting systems alerts
    setAlerts([
      {
        id: 'init_alert_1',
        type: 'PRICE',
        symbol: 'XAUUSD',
        condition: 'ABOVE',
        value: lastClose + 15.0,
        status: 'ACTIVE',
        createdAt: Date.now(),
        message: `XAUUSD Crosses Above ${(lastClose + 15.0).toFixed(2)} Target Level`,
      },
      {
        id: 'init_alert_2',
        type: 'STRATEGY',
        symbol: 'XAUUSD',
        condition: 'SIGNAL',
        status: 'TRIGGERED',
        createdAt: Date.now() - 3600000,
        triggeredAt: Date.now() - 3600000,
        message: 'MTP SMC Hybrid: BULL Confluence verified on M15!',
      },
    ]);

    appendLog('System started. Connected institutional feeds.');
    appendLog('SMC indicators initialized: FVG & OB Mitigations active.');
  }, []);

  const appendLog = (msg: string) => {
    const time = new Date().toLocaleTimeString('en-US', { hour12: false });
    setSystemLogs((prev) => [`[${time}] ${msg}`, ...prev.slice(0, 49)]);
  };

  // Safe chime creator
  const triggerAudioChime = (frequency1 = 523.25, frequency2 = 659.25) => {
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      
      osc.type = 'sine';
      osc.frequency.setValueAtTime(frequency1, audioCtx.currentTime);
      osc.frequency.setValueAtTime(frequency2, audioCtx.currentTime + 0.1);
      
      gain.gain.setValueAtTime(0.06, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.4);
      
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.4);
    } catch (e) {
      // browser blocked
    }
  };

  // Trade Executor
  const handleExecuteTrade = useCallback((
    side: 'BUY' | 'SELL',
    lots: number,
    type: 'MARKET' | 'LIMIT' | 'STOP',
    price: number,
    sl: number,
    tp: number
  ) => {
    const isSMC = settings.tradingStrategy === 'SMC_HYBRID';
    const strategyName = isSMC ? 'MTP SMC Hybrid V7.3' : 'H1 Breakout Setup';
    
    if (type === 'MARKET') {
      const newPos: TradingPosition = {
        id: `pos_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
        broker: 'MT5',
        symbol: 'XAUUSD',
        side,
        lots,
        entryPrice: currentPrice,
        currentPrice,
        sl: sl > 0 ? sl : 0,
        tp: tp > 0 ? tp : 0,
        pnl: 0,
        timestamp: Date.now(),
      };
      setActivePositions((prev) => [...prev, newPos]);
      appendLog(`Executed ${side} MARKET order of ${lots} lots at $${currentPrice.toFixed(2)} (Strategy: ${strategyName})`);
      triggerAudioChime(659.25, 783.99); // cheerful double chime (E5 -> G5)
    } else {
      const newOrd: PendingOrder = {
        id: `ord_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
        broker: 'MT5',
        symbol: 'XAUUSD',
        side,
        type,
        lots,
        price,
        sl: sl > 0 ? sl : 0,
        tp: tp > 0 ? tp : 0,
        timestamp: Date.now(),
      };
      setPendingOrders((prev) => [...prev, newOrd]);
      appendLog(`Created Pending ${side} ${type} order at $${price.toFixed(2)}`);
      triggerAudioChime(392.00, 523.25); // simple chime (G4 -> C5)
    }
  }, [currentPrice, settings.tradingStrategy]);

  // Position Closer
  const handleClosePosition = useCallback((id: string, reason: TradeRecord['result'] = 'MANUAL') => {
    setActivePositions((prev) => {
      const found = prev.find((p) => p.id === id);
      if (found) {
        // Calculate final PnL
        const exitPx = currentPrice;
        const pnl = found.side === 'BUY'
          ? (exitPx - found.entryPrice) * found.lots * settings.contractSz
          : (found.entryPrice - exitPx) * found.lots * settings.contractSz;

        const newHistoryLog: TradeRecord = {
          id: found.id,
          symbol: 'XAUUSD',
          side: found.side,
          lots: found.lots,
          entryPrice: found.entryPrice,
          exitPrice: exitPx,
          entryTime: found.timestamp,
          exitTime: Date.now(),
          pnl,
          result: reason,
          strategyName: settings.tradingStrategy === 'SMC_HYBRID' ? 'MTP SMC Hybrid' : 'H1 Breakout',
        };

        setTradeHistory((hist) => [...hist, newHistoryLog]);
        setAccountBalance((bal) => Number((bal + pnl).toFixed(2)));
        appendLog(`Closed ${found.side} position. Realized PnL: ${pnl >= 0 ? '+' : ''}$${pnl.toFixed(2)} (${reason})`);
        
        if (pnl >= 0) {
          triggerAudioChime(880.00, 1046.50); // Win major chime (A5 -> C6)
        } else {
          triggerAudioChime(440.00, 349.23); // Loss soft chime (A4 -> F4)
        }
      }
      return prev.filter((p) => p.id !== id);
    });
  }, [currentPrice, settings]);

  const handleCancelOrder = useCallback((id: string) => {
    setPendingOrders((prev) => prev.filter((o) => o.id !== id));
    appendLog('Pending order canceled successfully.');
  }, []);

  const handleCreateAlert = useCallback((type: PriceAlert['type'], condition: PriceAlert['condition'], value?: number) => {
    const newAlert: PriceAlert = {
      id: `alert_${Date.now()}`,
      type,
      symbol: 'XAUUSD',
      condition,
      value,
      status: 'ACTIVE',
      createdAt: Date.now(),
      message: type === 'PRICE' 
        ? `XAUUSD price crosses ${condition.toLowerCase()} $${value?.toFixed(2)}`
        : `Algorithmic indicators trigger alert for new ${type} formations`,
    };
    setAlerts((prev) => [newAlert, ...prev]);
    appendLog(`Created monitor target alert: ${newAlert.message}`);
  }, []);

  const handleClearAlert = useCallback((id: string) => {
    setAlerts((prev) => prev.filter((a) => a.id !== id));
  }, []);

  const handleResetAccount = useCallback(() => {
    setAccountBalance(settings.accountSize);
    setTradeHistory([]);
    setActivePositions([]);
    setPendingOrders([]);
    appendLog('Reset account portfolio balance to template settings defaults.');
  }, [settings]);

  const handleApplyBacktestHistory = (hist: TradeRecord[]) => {
    // Merge or override current table journal
    setTradeHistory(hist.slice(-25));
    appendLog('Synchronized strategy trade registry from latest backtest matrix.');
  };

  // Live streaming tick simulator
  useEffect(() => {
    if (!isSimulatingLive) return;

    appendLog('Real-time fast market ticker cycle started.');

    const tickInterval = setInterval(() => {
      // 1. Calculate random walk for new price ticks
      const isSMC = settings.tradingStrategy === 'SMC_HYBRID';
      let drift = 0;
      
      // Add structural wave behavior for automated trading demonstrations
      const cycleStep = Date.now() / 20000;
      drift = Math.sin(cycleStep) * 0.45; // Smooth slow structural waves

      const volatility = 0.5; // gold minute volatility
      const tickNoise = (Math.random() - 0.5) * volatility + drift;
      const newPrice = Math.max(4400, latestPriceRef.current + tickNoise);
      latestPriceRef.current = newPrice;
      setCurrentPrice(newPrice);

      // 2. Real-time candle incremental updater
      setCandles((prev) => {
        if (prev.length === 0) return prev;
        const copy = [...prev];
        const lastCandle = copy[copy.length - 1];

        // Update real-time candle close, highs and lows with current ticks
        lastCandle.close = Number(newPrice.toFixed(2));
        lastCandle.high = Number(Math.max(lastCandle.high, newPrice).toFixed(2));
        lastCandle.low = Number(Math.min(lastCandle.low, newPrice).toFixed(2));
        lastCandle.volume += Math.floor(Math.random() * 250);

        ticksInCurrentCandle.current += 1;

        // Start a brand new candle every, say, 12 ticks/seconds, to fast-forward live charts visualisations
        if (ticksInCurrentCandle.current >= 12) {
          ticksInCurrentCandle.current = 0;
          
          const nextTimestamp = lastCandle.timestamp + 60 * 60 * 1000; // discrete H1 increments
          const nextDateObj = new Date(nextTimestamp);
          const hourStr = nextDateObj.toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit' });
          const dateStr = nextDateObj.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) + `, ${hourStr}`;

          // Create flat starting candle and append
          const nextCandle: Candle = {
            time: dateStr,
            timestamp: nextTimestamp,
            open: lastCandle.close,
            high: lastCandle.close,
            low: lastCandle.close,
            close: lastCandle.close,
            volume: Math.floor(2000 + Math.random() * 4000),
          };
          copy.push(nextCandle);

          // Drop oldest candle to keep rendering responsive
          if (copy.length > 200) {
            copy.shift();
          }
        }
        return copy;
      });
    }, 1000); // 1 tick/second

    return () => {
      clearInterval(tickInterval);
      appendLog('Real-time ticker market cycle paused.');
    };
  }, [isSimulatingLive, settings.tradingStrategy]);

  // Main portfolio monitors running on price changes
  useEffect(() => {
    // 1. Update valuation bounds of active positions
    setActivePositions((positions) => {
      if (positions.length === 0) return positions;

      let triggerExits = false;
      const updated = positions.map((pos) => {
        const pnl = pos.side === 'BUY'
          ? (currentPrice - pos.entryPrice) * pos.lots * settings.contractSz
          : (pos.entryPrice - currentPrice) * pos.lots * settings.contractSz;

        // Check Take Profit or Stop Loss triggers
        let isHit = false;
        let pnlResult: TradeRecord['result'] = 'MANUAL';

        // Check Long boundary
        if (pos.side === 'BUY') {
          if (pos.sl > 0 && currentPrice <= pos.sl) {
            isHit = true;
            pnlResult = 'SL';
          } else if (pos.tp > 0 && currentPrice >= pos.tp) {
            isHit = true;
            pnlResult = 'TP';
          }
        } else {
          // Check Short boundary
          if (pos.sl > 0 && currentPrice >= pos.sl) {
            isHit = true;
            pnlResult = 'SL';
          } else if (pos.tp > 0 && currentPrice <= pos.tp) {
            isHit = true;
            pnlResult = 'TP';
          }
        }

        if (isHit) {
          triggerExits = true;
          // Async call to handle position closing to avoid nested inside render closures
          setTimeout(() => handleClosePosition(pos.id, pnlResult), 10);
        }

        return {
          ...pos,
          currentPrice,
          pnl,
        };
      });

      return updated;
    });

    // 2. Check pending Limit / Stop execution triggers
    setPendingOrders((orders) => {
      if (orders.length === 0) return orders;

      const triggered: PendingOrder[] = [];
      const remaining = orders.filter((ord) => {
        let isActivated = false;
        if (ord.side === 'BUY') {
          if (ord.type === 'STOP' && currentPrice >= ord.price) isActivated = true;
          if (ord.type === 'LIMIT' && currentPrice <= ord.price) isActivated = true;
        } else {
          if (ord.type === 'STOP' && currentPrice <= ord.price) isActivated = true;
          if (ord.type === 'LIMIT' && currentPrice >= ord.price) isActivated = true;
        }

        if (isActivated) {
          triggered.push(ord);
          return false;
        }
        return true;
      });

      triggered.forEach((ord) => {
        // Activate position onto ledger
        const isSMC = settings.tradingStrategy === 'SMC_HYBRID';
        const newPos: TradingPosition = {
          id: `pos_${Date.now()}_filled`,
          broker: ord.broker,
          symbol: ord.symbol,
          side: ord.side,
          lots: ord.lots,
          entryPrice: ord.price,
          currentPrice,
          sl: ord.sl,
          tp: ord.tp,
          pnl: 0,
          timestamp: Date.now(),
        };
        setActivePositions((prev) => [...prev, newPos]);
        appendLog(`Pending ${ord.side} ${ord.type} order triggered and filled at $${ord.price.toFixed(2)}.`);
        setAlerts((alt) => [
          {
            id: `alert_fill_${Date.now()}`,
            type: 'STRATEGY',
            symbol: 'XAUUSD',
            condition: 'SIGNAL',
            status: 'TRIGGERED',
            createdAt: Date.now(),
            triggeredAt: Date.now(),
            message: `Pending Gold order filled: ${ord.side} ${ord.lots} Lots at $${ord.price}`,
          },
          ...alt,
        ]);
        triggerAudioChime(523.25, 659.25);
      });

      return remaining;
    });

    // 3. Scan real-time active price alerts
    setAlerts((alts) => {
      if (alts.length === 0) return alts;

      let triggeredCount = 0;
      const updated = alts.map((a) => {
        if (a.status === 'TRIGGERED') return a;

        let shouldTrigger = false;
        if (a.type === 'PRICE' && a.value) {
          if (a.condition === 'ABOVE' && currentPrice >= a.value) shouldTrigger = true;
          if (a.condition === 'BELOW' && currentPrice <= a.value) shouldTrigger = true;
        }

        if (shouldTrigger) {
          triggeredCount++;
          appendLog(`Alert notification fired: ${a.message}`);
          return {
            ...a,
            status: 'TRIGGERED' as const,
            triggeredAt: Date.now(),
          };
        }
        return a;
      });

      if (triggeredCount > 0) {
        triggerAudioChime(880.00, 880.00); // alarm alert chime pairs
      }

      return updated;
    });

    // 4. Handle auto-mode triggers if active positions are empty
    if (settings.autoMode && activePositions.length === 0 && pendingOrders.length === 0 && candles.length > 20) {
      const { structures, fvgBoxes, obBoxes, vwap, atr } = processSMC(candles, settings);
      
      if (settings.tradingStrategy === 'SMC_HYBRID') {
        const i = candles.length - 1;
        const c = candles[i];
        const currentAtr = atr[i] || 2.5;

        // Check long conditions
        const activeFVG = fvgBoxes.find((b) => b.startCandleIndex <= i && (!b.mitigated || b.endCandleIndex >= i));
        const activeOB = obBoxes.find((b) => b.startCandleIndex <= i && (!b.mitigated || b.endCandleIndex >= i));
        const recentSweep = structures.find((s) => s.type === 'SWEEP' && s.candleIndex <= i && s.candleIndex >= i - 6);

        if (activeFVG && activeOB && recentSweep) {
          if (activeFVG.type === 'BULL' && activeOB.type === 'BULL' && recentSweep.direction === 'BULL') {
            const sl = currentPrice - currentAtr * settings.slAtrMult;
            const tp = currentPrice + currentAtr * settings.maxAtrMult;
            const riskPriceDist = currentPrice - sl;
            const lotsVal = (settings.accountSize * settings.riskPct / 100) / (riskPriceDist * settings.contractSz || 1);
            
            handleExecuteTrade('BUY', Number(Math.max(0.01, lotsVal).toFixed(2)), 'MARKET', currentPrice, sl, tp);
            appendLog('MTP SMC Hybrid Triggered automated BUY SPOT: SMC Triple Confluence confirmed.');
          } else if (activeFVG.type === 'BEAR' && activeOB.type === 'BEAR' && recentSweep.direction === 'BEAR') {
            const sl = currentPrice + currentAtr * settings.slAtrMult;
            const tp = currentPrice - currentAtr * settings.maxAtrMult;
            const riskPriceDist = sl - currentPrice;
            const lotsVal = (settings.accountSize * settings.riskPct / 100) / (riskPriceDist * settings.contractSz || 1);
            
            handleExecuteTrade('SELL', Number(Math.max(0.01, lotsVal).toFixed(2)), 'MARKET', currentPrice, sl, tp);
            appendLog('MTP SMC Hybrid Triggered automated SELL SPOT: SMC Triple Confluence bearish.');
          }
        }
      }
    }
  }, [currentPrice, handleClosePosition, settings, activePositions.length, pendingOrders.length, candles, handleExecuteTrade]);

  // Compute live portfolio metrics for display
  const totalUnrealizedPnL = activePositions.reduce((acc, pos) => acc + (pos.pnl || 0), 0);
  const accountEquity = accountBalance + totalUnrealizedPnL;

  return (
    <div id="master-root-app" className="min-h-screen bg-brand-bg text-brand-text flex flex-col font-sans selection:bg-brand-yellow selection:text-slate-950 overflow-x-hidden border-4 border-brand-dark">
      {/* 1. Global Navigation Bar - High Density Layout */}
      <header className="flex items-center justify-between px-4 py-2.5 bg-brand-panel border-b border-brand-border shrink-0 select-none">
        <div className="flex flex-wrap items-center gap-4">
          <div className="bg-brand-yellow text-slate-950 px-2 py-0.5 rounded text-[10px] font-extrabold tracking-wider font-mono">
            MTP SMC HYBRID V7.3
          </div>
          <div className="flex items-center gap-2.5">
            <span className="text-base font-extrabold tracking-tight text-white font-sans">XAUUSD</span>
            <span className={`text-[12px] font-mono font-bold ${currentPrice >= 4510 ? 'text-brand-green' : 'text-brand-red'}`}>
              {currentPrice.toFixed(2)} ({currentPrice >= 4510 ? '+' : ''}{((currentPrice - 4510)/4510 * 100).toFixed(2)}%)
            </span>
          </div>
          <div className="flex items-center gap-1.5 ml-1 sm:ml-4">
            <div className="px-1.5 py-0.5 bg-brand-dark rounded text-[9px] font-mono text-brand-gray font-bold">
              LONDON <span className="text-brand-yellow font-bold">OPEN</span>
            </div>
            <div className="px-1.5 py-0.5 bg-brand-dark rounded text-[9px] font-mono text-brand-gray">
              NY <span className="text-brand-gray opacity-40">WAIT</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-6">
          <div className="text-right hidden sm:block">
            <div className="text-[9px] text-brand-gray uppercase tracking-wider font-sans font-bold">Equity Level</div>
            <div className="text-sm font-mono font-extrabold text-brand-yellow">
              ${accountEquity.toFixed(2)}
            </div>
          </div>
          <div className="text-right">
            <div className="text-[9px] text-brand-gray uppercase tracking-wider font-sans font-bold">P/L Live</div>
            <div className={`text-sm font-mono font-extrabold ${totalUnrealizedPnL >= 0 ? 'text-brand-green' : 'text-brand-red'}`}>
              {totalUnrealizedPnL >= 0 ? '+' : ''}${totalUnrealizedPnL.toFixed(2)}
            </div>
          </div>
          <div className="h-7 w-7 bg-brand-dark rounded-full flex items-center justify-center cursor-pointer hover:bg-brand-border text-brand-yellow border border-brand-border transition" title="Miroslav Terminal Control">
            <User className="h-3.5 w-3.5" />
          </div>
        </div>
      </header>

      {/* 2. Main Terminal Content Layout Workspace */}
      <main className="flex-grow p-4 lg:p-6 grid grid-cols-1 xl:grid-cols-4 gap-6 select-text overflow-x-hidden">
        
        {/* Left Indicator Settings column */}
        <div className="xl:col-span-1 flex flex-col gap-6">
          <div className="flex-grow">
            <IndicatorSettingsPanel settings={settings} onChangeSettings={setSettings} />
          </div>
          
          {/* Quick Informational Guide Box */}
          <div className="bg-slate-900 border border-slate-805 p-4 rounded-xl space-y-3 shadow-lg">
            <h4 className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
              <Info className="h-4 w-4 text-amber-400 shrink-0" />
              Inspirace H1 - Setup Method
            </h4>
            <div className="text-[11px] text-slate-400 space-y-2 leading-relaxed font-serif">
              <p>
                <strong>SHORT Setup:</strong> Trade intraday after 07:00 UTC. VWAP must be above price. Check H1 candle close. Place Sell Stop entry under Low candle body with spread (~30 pts). SL is 4.5 pts. profit target TP is 2.0 pts.
              </p>
              <p>
                <strong>LONG Setup:</strong> Same rules apply. VWAP matches below price. Place Buy Stop entry above the High wick, with same SL/TP limits.
              </p>
            </div>
          </div>
        </div>

        {/* Center Canvas Chart columns */}
        <div className="xl:col-span-2 flex flex-col gap-6">
          <div className="flex-grow">
            <GoldChartCanvas
              candles={candles}
              settings={settings}
              activePositions={activePositions}
              pendingOrders={pendingOrders}
              currentPrice={currentPrice}
            />
          </div>

          {/* Bottom Backtest summary panels */}
          <div>
            <BacktestSuitePanel
              candles={candles}
              settings={settings}
              onApplyBacktestHistory={handleApplyBacktestHistory}
              isSimulatingLive={isSimulatingLive}
              onToggleLiveSimulation={() => setIsSimulatingLive(!isSimulatingLive)}
            />
          </div>
        </div>

        {/* Right Columns: Broker Integration and Real-Time Alerts */}
        <div className="xl:col-span-1 flex flex-col gap-6">
          <div className="flex-grow md:h-[320px] xl:h-auto">
            <BrokerPanel
              settings={settings}
              activePositions={activePositions}
              pendingOrders={pendingOrders}
              tradeHistory={tradeHistory}
              currentPrice={currentPrice}
              onExecuteTrade={handleExecuteTrade}
              onClosePosition={(id) => handleClosePosition(id)}
              onCancelOrder={handleCancelOrder}
              accountBalance={accountBalance}
              onResetAccount={handleResetAccount}
            />
          </div>

          <div>
            <AlertsPanel
              alerts={alerts}
              onCreateAlert={handleCreateAlert}
              onClearAlert={handleClearAlert}
              currentPrice={currentPrice}
            />
          </div>
        </div>
      </main>

      {/* 3. System Console log footer - High-Density Theme */}
      <footer className="h-8 bg-brand-dark border-t border-brand-border flex items-center px-4 justify-between text-[10px] text-brand-gray shrink-0 font-mono">
        <div className="flex gap-4 items-center">
          <span>API Status: <span className="text-brand-green font-bold">Nominal</span></span>
          <span className="hidden sm:inline">Latency: <span className="text-white font-bold">14ms</span></span>
          <span className="hidden md:inline">Console: <span className="text-brand-yellow font-bold italic truncate max-w-[280px] inline-block align-middle">{systemLogs[0] || 'Active Ready'}</span></span>
        </div>
        <div className="flex gap-4">
          <span className="text-xs tracking-tighter italic hidden sm:inline">"MTP SMC Hybrid V7.3 – Hybrid ICT Edition"</span>
          <span className="text-blue-400 cursor-pointer hover:underline">v7.3.1 Changelog</span>
        </div>
      </footer>
    </div>
  );
}
