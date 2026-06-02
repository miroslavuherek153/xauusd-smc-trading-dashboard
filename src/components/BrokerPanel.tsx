/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { TradingPosition, PendingOrder, TradeRecord, DashboardSettings } from '../types';
import { DollarSign, Landmark, PlusCircle, Trash2, ArrowUpRight, ArrowDownRight, RefreshCw, HelpCircle } from 'lucide-react';

interface BrokerPanelProps {
  settings: DashboardSettings;
  activePositions: TradingPosition[];
  pendingOrders: PendingOrder[];
  tradeHistory: TradeRecord[];
  currentPrice: number;
  onExecuteTrade: (side: 'BUY' | 'SELL', lots: number, type: 'MARKET' | 'LIMIT' | 'STOP', price: number, sl: number, tp: number) => void;
  onClosePosition: (id: string) => void;
  onCancelOrder: (id: string) => void;
  accountBalance: number;
  onResetAccount: () => void;
}

export default function BrokerPanel({
  settings,
  activePositions,
  pendingOrders,
  tradeHistory,
  currentPrice,
  onExecuteTrade,
  onClosePosition,
  onCancelOrder,
  accountBalance,
  onResetAccount,
}: BrokerPanelProps) {
  const [selectedBroker, setSelectedBroker] = useState<string>('MT5');
  const [isConnected, setIsConnected] = useState<boolean>(true);
  
  // Ticket fields
  const [orderType, setOrderType] = useState<'MARKET' | 'LIMIT' | 'STOP'>('MARKET');
  const [lots, setLots] = useState<string>('1.00');
  const [customPrice, setCustomPrice] = useState<string>(currentPrice.toFixed(2));
  const [stopLoss, setStopLoss] = useState<string>('');
  const [takeProfit, setTakeProfit] = useState<string>('');
  const [activeTab, setActiveTab] = useState<'TICKET' | 'POSITIONS' | 'PENDING' | 'LOG'>('TICKET');

  // Triggered when current Price shifts
  React.useEffect(() => {
    if (orderType === 'MARKET') {
      setCustomPrice(currentPrice.toFixed(2));
    }
  }, [currentPrice, orderType]);

  // Compute standard risk lots sizing recommendations
  const handleAutoSizing = () => {
    // Spacing based on ATR or standard 4.5 points of Gold setup desc
    const spacing = settings.tradingStrategy === 'H1_BREAKOUT' ? 4.5 : (settings.atrLength * 2.0 / 10); // arbitrary approximation or fixed
    const riskDollar = (accountBalance * settings.riskPct) / 100;
    const computedLots = riskDollar / (spacing * settings.contractSz);
    setLots(Math.max(0.01, computedLots).toFixed(2));
    
    // Set custom default stop loss and take profit to make entries simple
    if (orderType === 'MARKET') {
      const isSMC = settings.tradingStrategy === 'SMC_HYBRID';
      const slDist = isSMC ? 4.0 : 4.5;
      const tpDist = isSMC ? 12.0 : 2.0;

      // Default stop loss setup
      setStopLoss((currentPrice - slDist).toFixed(2));
      setTakeProfit((currentPrice + tpDist).toFixed(2));
    }
  };

  const handlePlaceOrder = (direction: 'BUY' | 'SELL') => {
    if (!isConnected) return;
    const qty = parseFloat(lots) || 0.1;
    const triggerPx = parseFloat(customPrice) || currentPrice;
    const sl = parseFloat(stopLoss) || 0;
    const tp = parseFloat(takeProfit) || 0;

    onExecuteTrade(direction, qty, orderType, triggerPx, sl, tp);
  };

  // Compute account equity, free margin with active positions running
  const totalUnrealizedPnL = activePositions.reduce((acc, pos) => acc + pos.pnl, 0);
  const accountEquity = accountBalance + totalUnrealizedPnL;
  const utilizedMargin = activePositions.reduce((acc, pos) => acc + (pos.lots * pos.entryPrice * 0.01), 0); // Assuming 1:100 leverage
  const freeMargin = accountEquity - utilizedMargin;

  return (
    <div id="broker-terminal" className="bg-brand-panel border border-brand-border rounded overflow-hidden flex flex-col h-full font-sans">
      {/* Header controls element */}
      <div className="bg-brand-dark border-b border-brand-border px-3 py-2 flex flex-wrap items-center justify-between gap-3 select-none">
        <div className="flex items-center gap-1.5">
          <Landmark className="h-4 w-4 text-brand-yellow" />
          <h2 className="text-xs font-bold text-brand-text tracking-tight">Institutional Broker Desk</h2>
        </div>

        {/* Broker dropdown and connection toggle */}
        <div className="flex items-center gap-1.5 text-[10px]">
          <select
            value={selectedBroker}
            onChange={(e) => setSelectedBroker(e.target.value)}
            className="bg-brand-bg border border-brand-border text-brand-text rounded px-1.5 py-0.5 text-[10px] font-bold font-mono focus:outline-none"
            id="broker-integration-select"
          >
            <option value="MT5">MetaTrader 5 (MT5)</option>
            <option value="OANDA">OANDA Premium API</option>
            <option value="IB">Interactive Brokers</option>
          </select>
          <button
            onClick={() => setIsConnected(!isConnected)}
            className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-bold transition flex items-center gap-1 cursor-pointer ${
              isConnected ? 'bg-brand-green/10 text-brand-green border border-brand-green/20' : 'bg-brand-red/10 text-brand-red border border-brand-red/20'
            }`}
            id="btn-toggle-broker-conn"
          >
            <span className={`h-1 w-1 rounded-full ${isConnected ? 'bg-brand-green animate-pulse' : 'bg-brand-red'}`}></span>
            {isConnected ? 'CONN' : 'DISC'}
          </button>
        </div>
      </div>

      {/* Account Balance Strip stats */}
      <div className="grid grid-cols-4 gap-0 bg-brand-bg/80 border-b border-brand-border text-center font-mono">
        <div className="border-r border-brand-border py-1">
          <div className="text-[9px] text-brand-gray font-bold uppercase font-sans">Balance</div>
          <span className="text-xs text-brand-text font-bold">${accountBalance.toFixed(2)}</span>
        </div>
        <div className="border-r border-brand-border py-1">
          <div className="text-[9px] text-brand-gray font-bold uppercase font-sans">Equity</div>
          <span className={`text-xs font-bold ${totalUnrealizedPnL >= 0 ? 'text-brand-green' : 'text-brand-red'}`}>
            ${accountEquity.toFixed(2)}
          </span>
        </div>
        <div className="border-r border-brand-border py-1">
          <div className="text-[9px] text-brand-gray font-bold uppercase font-sans">Live PNL</div>
          <span className={`text-xs font-bold ${totalUnrealizedPnL >= 0 ? 'text-brand-green' : 'text-brand-red'}`}>
            {totalUnrealizedPnL >= 0 ? '+' : ''}${totalUnrealizedPnL.toFixed(2)}
          </span>
        </div>
        <div className="py-1">
          <div className="text-[9px] text-brand-gray font-bold uppercase font-sans">Free Margin</div>
          <span className="text-xs text-brand-yellow font-bold">${freeMargin.toFixed(2)}</span>
        </div>
      </div>

      {/* Panel Tab options */}
      <div className="flex border-b border-brand-border bg-brand-dark/50 text-[11px] select-none">
        <button
          onClick={() => setActiveTab('TICKET')}
          className={`flex-1 py-1.5 px-2 text-center font-bold tracking-tight transition ${
            activeTab === 'TICKET' ? 'border-b-2 border-brand-yellow text-brand-yellow bg-brand-panel' : 'border-transparent text-brand-gray hover:text-brand-text'
          }`}
          id="btn-tab-ticket"
        >
          Execution
        </button>
        <button
          onClick={() => setActiveTab('POSITIONS')}
          className={`flex-1 py-1.5 px-2 text-center font-bold tracking-tight transition relative ${
            activeTab === 'POSITIONS' ? 'border-b-2 border-brand-yellow text-brand-yellow bg-brand-panel' : 'border-transparent text-brand-gray hover:text-brand-text'
          }`}
          id="btn-tab-positions"
        >
          Positions
          {activePositions.length > 0 && (
            <span className="absolute top-1 right-1 px-1 py-0.2 text-[8px] bg-brand-green text-slate-950 font-bold rounded-full">
              {activePositions.length}
            </span>
          )}
        </button>
        <button
          onClick={() => setActiveTab('PENDING')}
          className={`flex-1 py-1.5 px-2 text-center font-bold tracking-tight transition relative ${
            activeTab === 'PENDING' ? 'border-b-2 border-brand-yellow text-brand-yellow bg-brand-panel' : 'border-transparent text-brand-gray hover:text-brand-text'
          }`}
          id="btn-tab-pending"
        >
          Orders
          {pendingOrders.length > 0 && (
            <span className="absolute top-1 right-1 px-1 py-0.2 text-[8px] bg-brand-yellow text-slate-950 font-bold rounded-full">
              {pendingOrders.length}
            </span>
          )}
        </button>
        <button
          onClick={() => setActiveTab('LOG')}
          className={`flex-1 py-1.5 px-2 text-center font-bold tracking-tight transition ${
            activeTab === 'LOG' ? 'border-b-2 border-brand-yellow text-brand-yellow bg-brand-panel' : 'border-transparent text-brand-gray hover:text-brand-text'
          }`}
          id="btn-tab-history"
        >
          History
        </button>
      </div>

      {/* Main tab content workspace */}
      <div className="p-3 flex-grow overflow-y-auto space-y-3 font-sans scrollbar-thin bg-brand-panel">
        
        {activeTab === 'TICKET' && (
          <div className="space-y-2.5">
            {/* Order Type Toggle selectors */}
            <div className="grid grid-cols-3 gap-1 p-0.5 bg-brand-bg rounded border border-brand-border">
              {(['MARKET', 'LIMIT', 'STOP'] as const).map((type) => (
                <button
                  key={type}
                  onClick={() => setOrderType(type)}
                  className={`py-0.5 text-center text-[9px] uppercase font-bold rounded transition cursor-pointer ${
                    orderType === type ? 'bg-brand-yellow text-slate-950' : 'text-brand-gray hover:text-brand-text'
                  }`}
                  id={`btn-ordertype-${type.toLowerCase()}`}
                >
                  {type === 'MARKET' ? 'Market Exec' : type}
                </button>
              ))}
            </div>

            {/* Inputs grid row */}
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <div className="flex justify-between mb-0.5">
                    <label className="text-[9px] font-bold text-brand-gray uppercase">
                      Lots Volume
                    </label>
                    <button
                      onClick={handleAutoSizing}
                      className="text-[9px] hover:underline text-brand-yellow font-bold"
                      title="Calculate trade size automatically based on Risk ratio"
                      id="btn-auto-calc-lots"
                    >
                      💡 Auto Size
                    </button>
                  </div>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={lots}
                    onChange={(e) => setLots(e.target.value)}
                    className="w-full bg-brand-bg border border-brand-border text-brand-text rounded py-1 px-2 text-xs font-bold font-mono focus:border-brand-yellow focus:outline-none"
                    id="input-orderticket-lots"
                  />
                </div>

                <div>
                  <label className="block text-[9px] font-bold text-brand-gray uppercase mb-0.5">
                    Entry Price
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    disabled={orderType === 'MARKET'}
                    value={customPrice}
                    onChange={(e) => setCustomPrice(e.target.value)}
                    className="w-full bg-brand-bg border border-brand-border text-brand-text rounded py-1 px-2 text-xs font-bold font-mono disabled:opacity-40 focus:border-brand-yellow focus:outline-none"
                    id="input-orderticket-price"
                  />
                </div>
              </div>

              {/* Stop Loss & Take Profit limits row */}
              <div className="grid grid-cols-2 gap-2 border-t border-brand-border pt-2">
                <div>
                  <label className="block text-[9px] font-bold text-brand-red uppercase mb-0.5">
                    🎯 Stop Loss (SL)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={stopLoss}
                    onChange={(e) => setStopLoss(e.target.value)}
                    className="w-full bg-brand-bg border border-brand-red/30 text-brand-red font-bold rounded py-1 px-2 text-xs font-mono focus:border-brand-red focus:outline-none"
                    placeholder="None"
                    id="input-orderticket-sl"
                  />
                </div>

                <div>
                  <label className="block text-[9px] font-bold text-brand-green uppercase mb-0.5">
                    🏆 Take Profit (TP)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={takeProfit}
                    onChange={(e) => setTakeProfit(e.target.value)}
                    className="w-full bg-brand-bg border border-brand-green/35 text-brand-green font-bold rounded py-1 px-2 text-xs font-mono focus:border-brand-green focus:outline-none"
                    placeholder="None"
                    id="input-orderticket-tp"
                  />
                </div>
              </div>
            </div>

            {/* Execute Buy/Sell Buttons */}
            <div className="grid grid-cols-2 gap-2 pt-1.5">
              <button
                onClick={() => handlePlaceOrder('BUY')}
                className="bg-brand-green hover:bg-[#00d683] text-slate-950 font-extrabold py-2 px-3 rounded text-[11px] uppercase tracking-wider transition active:scale-[0.98] cursor-pointer"
                id="btn-execute-buy"
              >
                Buy Spot (Long)
              </button>
              <button
                onClick={() => handlePlaceOrder('SELL')}
                className="bg-brand-red hover:bg-[#eb3653] text-white font-extrabold py-2 px-3 rounded text-[11px] uppercase tracking-wider transition active:scale-[0.98] cursor-pointer"
                id="btn-execute-sell"
              >
                Sell Spot (Short)
              </button>
            </div>

            <div className="text-[10px] text-brand-gray bg-brand-bg p-1.5 border border-brand-border rounded text-center leading-normal">
              * Order routes to <strong>{selectedBroker}</strong> router. Risk bounds sizing: <strong>{settings.riskPct}%</strong> / position on <strong>${accountBalance}</strong>.
            </div>
          </div>
        )}

        {activeTab === 'POSITIONS' && (
          <div className="space-y-2">
            {activePositions.length === 0 ? (
              <div className="text-center py-6 text-xs text-brand-gray font-mono">
                No active gold positions.
              </div>
            ) : (
              activePositions.map((pos) => (
                <div
                  key={pos.id}
                  className="bg-brand-bg border border-brand-border rounded p-2 text-xs font-mono flex flex-col gap-1.5"
                  id={`pos-${pos.id}`}
                >
                  <div className="flex justify-between items-center">
                    <div className="flex items-center gap-1">
                      <span className={`px-1 py-0.2 rounded font-sans text-[8px] font-bold ${
                        pos.side === 'BUY' ? 'bg-brand-green text-slate-950' : 'bg-brand-red text-white'
                      }`}>
                        {pos.side}
                      </span>
                      <span className="font-bold text-brand-text">{pos.lots} Lots XAUUSD</span>
                    </div>

                    <span className={`font-bold ${pos.pnl >= 0 ? 'text-brand-green' : 'text-brand-red'}`}>
                      {pos.pnl >= 0 ? '+' : ''}${pos.pnl.toFixed(2)}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-1 text-[10px] text-brand-gray">
                    <div>
                      Entry: <span className="text-brand-text font-bold">${pos.entryPrice.toFixed(2)}</span>
                    </div>
                    <div>
                      Market: <span className="text-brand-text font-bold">${pos.currentPrice.toFixed(2)}</span>
                    </div>
                    <div>
                      SL: <span className="text-brand-red font-bold">{pos.sl > 0 ? pos.sl.toFixed(2) : 'None'}</span>
                    </div>
                    <div>
                      TP: <span className="text-brand-green font-bold">{pos.tp > 0 ? pos.tp.toFixed(2) : 'None'}</span>
                    </div>
                  </div>

                  <button
                    onClick={() => onClosePosition(pos.id)}
                    className="w-full bg-brand-dark hover:bg-brand-border border border-brand-border text-brand-red py-1 rounded transition text-center text-[10px] font-bold cursor-pointer uppercase"
                    id={`btn-close-pos-${pos.id}`}
                  >
                    Close Spot Position
                  </button>
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === 'PENDING' && (
          <div className="space-y-2">
            {pendingOrders.length === 0 ? (
              <div className="text-center py-6 text-xs text-brand-gray font-mono">
                No active pending orders.
              </div>
            ) : (
              pendingOrders.map((ord) => (
                <div
                  key={ord.id}
                  className="bg-brand-bg border border-brand-border rounded p-2 text-xs font-mono flex flex-col gap-1.5"
                  id={`order-${ord.id}`}
                >
                  <div className="flex justify-between items-center">
                    <div className="flex items-center gap-1">
                      <span className="px-1 py-0.2 rounded font-sans text-[8px] font-bold bg-brand-yellow/15 text-brand-yellow border border-brand-yellow/30">
                        {ord.type}
                      </span>
                      <span className="font-bold text-brand-text">{ord.side} {ord.lots} XAUUSD</span>
                    </div>

                    <button
                      onClick={() => onCancelOrder(ord.id)}
                      className="text-brand-gray hover:text-brand-red p-0.5 rounded hover:bg-brand-red/10 transition"
                      title="Cancel Order"
                      id={`btn-cancel-ord-${ord.id}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-1 text-[10px] text-brand-gray">
                    <div>
                      Trigger: <span className="text-brand-text font-bold">${ord.price.toFixed(2)}</span>
                    </div>
                    <div>
                      Market: <span className="text-brand-text font-bold">${currentPrice.toFixed(2)}</span>
                    </div>
                    <div>
                      SL: <span className="text-brand-red font-bold">{ord.sl > 0 ? ord.sl.toFixed(2) : 'None'}</span>
                    </div>
                    <div>
                      TP: <span className="text-brand-green font-bold">{ord.tp > 0 ? ord.tp.toFixed(2) : 'None'}</span>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === 'LOG' && (
          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-[10px] text-brand-gray font-bold uppercase font-sans">Institutional Ledger History</span>
              <button
                onClick={onResetAccount}
                className="text-[9px] font-bold hover:underline text-brand-red bg-brand-red/10 px-1.5 py-0.5 border border-brand-red/20 rounded uppercase"
                id="btn-reset-balance"
              >
                Reset Balance
              </button>
            </div>

            {tradeHistory.length === 0 ? (
              <div className="text-center py-6 text-xs text-brand-gray font-mono">
                No ledger logs found.
              </div>
            ) : (
              tradeHistory.slice().reverse().map((trade) => (
                <div
                  key={trade.id}
                  className="bg-brand-bg p-1.5 text-[10px] font-mono border border-brand-border rounded flex items-center justify-between"
                  id={`history-trade-${trade.id}`}
                >
                  <div className="flex items-center gap-1.5">
                    {trade.pnl >= 0 ? (
                      <ArrowUpRight className="h-3.5 w-3.5 text-brand-green shrink-0" />
                    ) : (
                      <ArrowDownRight className="h-3.5 w-3.5 text-brand-red shrink-0" />
                    )}
                    <div>
                      <div className="flex items-center gap-1">
                        <span className={`font-bold ${trade.side === 'BUY' ? 'text-brand-green' : 'text-brand-red'}`}>
                          {trade.side}
                        </span>
                        <span className="text-brand-text font-bold">{trade.lots} Lots</span>
                      </div>
                      <span className="text-[9px] text-brand-gray">{new Date(trade.exitTime).toLocaleTimeString('en-US', {hour: '2-digit', minute:'2-digit', hour12: false})}</span>
                    </div>
                  </div>

                  <div className="text-right">
                    <span className={`text-[11px] font-extrabold ${trade.pnl >= 0 ? 'text-brand-green' : 'text-brand-red'}`}>
                      {trade.pnl >= 0 ? '+' : ''}${trade.pnl.toFixed(2)}
                    </span>
                    <div className="text-[8.5px] text-brand-gray font-sans font-bold">
                      {trade.result} • {trade.exitPrice.toFixed(1)}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
