/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { DashboardSettings } from '../types';
import { Sliders, Shield, Clock, Eye, ToggleLeft, ToggleRight } from 'lucide-react';

interface IndicatorSettingsPanelProps {
  settings: DashboardSettings;
  onChangeSettings: (settings: DashboardSettings) => void;
}

export default function IndicatorSettingsPanel({
  settings,
  onChangeSettings,
}: IndicatorSettingsPanelProps) {
  const [activeTab, setActiveTab] = useState<'SMC' | 'RISK' | 'TIME' | 'VIZ'>('SMC');

  const updateSetting = <K extends keyof DashboardSettings>(
    key: K,
    value: DashboardSettings[K]
  ) => {
    onChangeSettings({
      ...settings,
      [key]: value,
    });
  };

  return (
    <div id="indicator-settings-panel" className="bg-brand-panel border border-brand-border rounded overflow-hidden flex flex-col h-full font-sans">
      {/* Title */}
      <div className="bg-brand-dark border-b border-brand-border px-3 py-2 flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <Sliders className="h-4 w-4 text-brand-yellow" />
          <h2 className="text-xs font-bold text-brand-text tracking-tight">SMC Technical Indicators</h2>
        </div>
        <span className="text-[9px] bg-brand-yellow/15 text-brand-yellow border border-brand-yellow/30 px-1.5 py-0.5 rounded font-mono font-bold uppercase tracking-wider">
          HYBRID ICT
        </span>
      </div>

      {/* Tabs list inside container */}
      <div className="flex border-b border-brand-border bg-brand-dark/55 text-[11px]">
        <button
          onClick={() => setActiveTab('SMC')}
          className={`flex-1 py-1.5 px-2 text-center font-bold tracking-tight transition ${
            activeTab === 'SMC'
              ? 'border-b-2 border-brand-yellow text-brand-yellow bg-brand-panel'
              : 'border-b-2 border-transparent text-brand-gray hover:text-brand-text'
          }`}
          id="tab-smc-settings"
        >
          SMC Core
        </button>
        <button
          onClick={() => setActiveTab('RISK')}
          className={`flex-1 py-1.5 px-2 text-center font-bold tracking-tight transition ${
            activeTab === 'RISK'
              ? 'border-b-2 border-brand-yellow text-brand-yellow bg-brand-panel'
              : 'border-b-2 border-transparent text-brand-gray hover:text-brand-text'
          }`}
          id="tab-risk-settings"
        >
          Risk Mgmt
        </button>
        <button
          onClick={() => setActiveTab('TIME')}
          className={`flex-1 py-1.5 px-2 text-center font-bold tracking-tight transition ${
            activeTab === 'TIME'
              ? 'border-b-2 border-brand-yellow text-brand-yellow bg-brand-panel'
              : 'border-b-2 border-transparent text-brand-gray hover:text-brand-text'
          }`}
          id="tab-time-settings"
        >
          Sessions
        </button>
        <button
          onClick={() => setActiveTab('VIZ')}
          className={`flex-1 py-1.5 px-2 text-center font-bold tracking-tight transition ${
            activeTab === 'VIZ'
              ? 'border-b-2 border-brand-yellow text-brand-yellow bg-brand-panel'
              : 'border-b-2 border-transparent text-brand-gray hover:text-brand-text'
          }`}
          id="tab-viz-settings"
        >
          Overlays
        </button>
      </div>

      {/* Dynamic Content */}
      <div className="p-3 flex-grow overflow-y-auto space-y-3 font-sans scrollbar-thin text-brand-text bg-brand-panel">
        {/* Active Strategy Toggle in Header of Content */}
        <div className="bg-brand-dark p-2 rounded.sm border border-brand-border mb-1">
          <label className="block text-[9px] font-bold text-brand-gray uppercase tracking-wider mb-1">
            Selected Algorithm Strategy Model
          </label>
          <div className="grid grid-cols-2 gap-1 p-0.5 bg-brand-bg rounded border border-brand-border">
            <button
              onClick={() => updateSetting('tradingStrategy', 'SMC_HYBRID')}
              className={`py-1 text-center text-[10px] rounded font-bold transition ${
                settings.tradingStrategy === 'SMC_HYBRID'
                  ? 'bg-brand-yellow text-slate-950 shadow-sm'
                  : 'text-brand-gray hover:text-brand-text'
              }`}
              id="set-strat-smc"
            >
              MTP SMC Hybrid
            </button>
            <button
              onClick={() => updateSetting('tradingStrategy', 'H1_BREAKOUT')}
              className={`py-1 text-center text-[10px] rounded font-bold transition ${
                settings.tradingStrategy === 'H1_BREAKOUT'
                  ? 'bg-brand-yellow text-slate-950 shadow-sm'
                  : 'text-brand-gray hover:text-brand-text'
              }`}
              id="set-strat-h1"
            >
              H1 Breakout Setup
            </button>
          </div>
          <p className="text-[10px] text-brand-gray mt-1.5 font-serif italic text-center opacity-90 leading-tight">
            {settings.tradingStrategy === 'SMC_HYBRID'
              ? 'Confluence of FVG Imbalances, Liquidity Sweeps, and Order Blocks mitigation.'
              : 'Simple H1 candle-low/high stop entry strategy based on Daily VWAP line filter.'}
          </p>
        </div>

        {activeTab === 'SMC' && (
          <div className="space-y-3">
            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="text-[11px] font-bold text-brand-gray uppercase">Swing Length (Structure)</label>
                <span className="text-xs text-brand-yellow font-mono font-bold">{settings.swingLen} candles</span>
              </div>
              <input
                type="range"
                min="4"
                max="25"
                step="1"
                value={settings.swingLen}
                onChange={(e) => updateSetting('swingLen', parseInt(e.target.value))}
                className="w-full h-1 bg-brand-dark rounded appearance-none cursor-pointer accent-brand-yellow"
                id="slider-swing-length"
              />
              <span className="text-[9.5px] text-brand-gray/80 font-mono">Defines bars needed to look back/forward to locate structural pivots.</span>
            </div>

            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="text-[11px] font-bold text-brand-gray uppercase">ATR Indicator Length</label>
                <span className="text-xs text-brand-yellow font-mono font-bold">{settings.atrLength} candles</span>
              </div>
              <input
                type="range"
                min="5"
                max="30"
                step="1"
                value={settings.atrLength}
                onChange={(e) => updateSetting('atrLength', parseInt(e.target.value))}
                className="w-full h-1 bg-brand-dark rounded appearance-none cursor-pointer accent-brand-yellow"
                id="slider-atr-length"
              />
              <span className="text-[9.5px] text-brand-gray/80 font-mono">Determines candle window for averaging Average True Range volatility index.</span>
            </div>

            <div className="pt-2 flex items-center justify-between border-t border-brand-border">
              <div>
                <span className="text-[11px] font-bold text-brand-gray uppercase block text-brand-text">Automated Trades</span>
                <p className="text-[10px] text-brand-gray">Enable algorithmic order routing signals automatically.</p>
              </div>
              <button
                onClick={() => updateSetting('autoMode', !settings.autoMode)}
                className="text-brand-gray hover:text-brand-text transition"
                id="toggle-auto-trading"
              >
                {settings.autoMode ? (
                  <ToggleRight className="h-7 w-7 text-brand-green" />
                ) : (
                  <ToggleLeft className="h-7 w-7 text-brand-gray/40" />
                )}
              </button>
            </div>
          </div>
        )}

        {activeTab === 'RISK' && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[9.5px] font-bold text-brand-gray uppercase mb-1">
                  Equity Size ($)
                </label>
                <input
                  type="number"
                  value={settings.accountSize}
                  onChange={(e) => updateSetting('accountSize', Number(e.target.value))}
                  className="w-full bg-brand-bg border border-brand-border text-brand-text rounded p-1.5 text-xs font-bold font-mono focus:border-brand-yellow focus:outline-none"
                  id="risk-account-size"
                />
              </div>
              <div>
                <label className="block text-[9.5px] font-bold text-brand-gray uppercase mb-1">
                  Risk position %
                </label>
                <input
                  type="number"
                  step="0.1"
                  value={settings.riskPct}
                  onChange={(e) => updateSetting('riskPct', Number(e.target.value))}
                  className="w-full bg-brand-bg border border-brand-border text-brand-text rounded p-1.5 text-xs font-bold font-mono focus:border-brand-yellow focus:outline-none"
                  id="risk-pct-val"
                />
              </div>
            </div>

            <div className="border-t border-brand-border pt-2">
              <div className="flex justify-between items-center mb-1">
                <label className="text-[11px] font-bold text-brand-gray uppercase">SL ATR Factor</label>
                <span className="text-xs text-brand-yellow font-mono font-bold">{settings.slAtrMult.toFixed(1)}x ATR</span>
              </div>
              <input
                type="range"
                min="1.0"
                max="3.5"
                step="0.1"
                value={settings.slAtrMult}
                onChange={(e) => updateSetting('slAtrMult', parseFloat(e.target.value))}
                className="w-full h-1 bg-brand-dark rounded appearance-none cursor-pointer accent-brand-yellow"
                id="slider-sl-mult"
              />
            </div>

            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="text-[11px] font-bold text-brand-gray uppercase">TP ATR Factor</label>
                <span className="text-xs text-brand-yellow font-mono font-bold">{settings.maxAtrMult.toFixed(1)}x ATR</span>
              </div>
              <input
                type="range"
                min="2.0"
                max="6.0"
                step="0.1"
                value={settings.maxAtrMult}
                onChange={(e) => updateSetting('maxAtrMult', parseFloat(e.target.value))}
                className="w-full h-1 bg-brand-dark rounded appearance-none cursor-pointer accent-brand-yellow"
                id="slider-tp-mult"
              />
            </div>

            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="text-[11px] font-bold text-brand-gray uppercase">Break-Even Auto trigger</label>
                <span className="text-xs text-brand-yellow font-mono font-bold">{settings.be_atr_mult.toFixed(1)}x ATR</span>
              </div>
              <input
                type="range"
                min="1.0"
                max="2.5"
                step="0.1"
                value={settings.be_atr_mult}
                onChange={(e) => updateSetting('be_atr_mult', parseFloat(e.target.value))}
                className="w-full h-1 bg-brand-dark rounded appearance-none cursor-pointer accent-brand-yellow"
                id="slider-be-mult"
              />
              <span className="text-[9px] text-brand-gray font-mono leading-tight block mt-1">SL moves to entry point once price gains this multiplier buffer.</span>
            </div>
          </div>
        )}

        {activeTab === 'TIME' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between mb-1">
              <div>
                <span className="text-[11px] font-bold text-brand-gray uppercase block text-brand-text">Session Killzone Filter</span>
                <p className="text-[10px] text-brand-gray">Only trigger automatic setups during session times.</p>
              </div>
              <button
                onClick={() => updateSetting('use_session', !settings.use_session)}
                className="text-brand-gray hover:text-brand-text transition"
                id="toggle-session-filter"
              >
                {settings.use_session ? (
                  <ToggleRight className="h-7 w-7 text-brand-green" />
                ) : (
                  <ToggleLeft className="h-7 w-7 text-brand-gray/40" />
                )}
              </button>
            </div>

            <div className={`space-y-3 pt-2.5 border-t border-brand-border transition ${settings.use_session ? 'opacity-100' : 'opacity-40 pointer-events-none'}`}>
              <div>
                <label className="block text-[10px] font-bold text-brand-gray uppercase mb-1">
                  London Session Killzone (UTC)
                </label>
                <div className="flex items-center gap-2">
                  <Clock className="h-3.5 w-3.5 text-brand-gray" />
                  <input
                    type="text"
                    value={settings.session_london}
                    onChange={(e) => updateSetting('session_london', e.target.value)}
                    placeholder="0800-1100"
                    className="flex-grow bg-brand-bg border border-brand-border text-brand-text rounded px-2.5 py-1 text-xs font-bold font-mono focus:border-brand-yellow focus:outline-none"
                    id="time-london-val"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-brand-gray uppercase mb-1">
                  New York Session Killzone (UTC)
                </label>
                <div className="flex items-center gap-2">
                  <Clock className="h-3.5 w-3.5 text-brand-gray" />
                  <input
                    type="text"
                    value={settings.session_ny}
                    onChange={(e) => updateSetting('session_ny', e.target.value)}
                    placeholder="1430-1700"
                    className="flex-grow bg-brand-bg border border-brand-border text-brand-text rounded px-2.5 py-1 text-xs font-bold font-mono focus:border-brand-yellow focus:outline-none"
                    id="time-ny-val"
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'VIZ' && (
          <div className="space-y-2.5 text-xs text-brand-text">
            {/* Checked indicators */}
            <div className="space-y-1">
              <label className="flex items-center gap-2 py-0.5 select-none cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.show_fvg_boxes}
                  onChange={(e) => updateSetting('show_fvg_boxes', e.target.checked)}
                  className="rounded bg-brand-bg border-brand-border text-brand-yellow focus:ring-0 cursor-pointer h-3.5 w-3.5 accent-brand-yellow"
                  id="chk-show-fvg"
                />
                <span className="text-[11px] font-bold text-brand-gray/90 font-mono">Show FVG gaps (M15)</span>
              </label>

              <label className="flex items-center gap-2 py-0.5 select-none cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.show_ob_boxes}
                  onChange={(e) => updateSetting('show_ob_boxes', e.target.checked)}
                  className="rounded bg-brand-bg border-brand-border text-brand-yellow focus:ring-0 cursor-pointer h-3.5 w-3.5 accent-brand-yellow"
                  id="chk-show-ob"
                />
                <span className="text-[11px] font-bold text-brand-gray/90 font-mono">Show OB block frames</span>
              </label>

              <label className="flex items-center gap-2 py-0.5 select-none cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.show_sweep_marks}
                  onChange={(e) => updateSetting('show_sweep_marks', e.target.checked)}
                  className="rounded bg-brand-bg border-brand-border text-brand-yellow focus:ring-0 cursor-pointer h-3.5 w-3.5 accent-brand-yellow"
                  id="chk-show-sweep"
                />
                <span className="text-[11px] font-bold text-brand-gray/90 font-mono">Show Sweep signals (Liq)</span>
              </label>

              <label className="flex items-center gap-2 py-0.5 select-none cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.show_killzones}
                  onChange={(e) => updateSetting('show_killzones', e.target.checked)}
                  className="rounded bg-brand-bg border-brand-border text-brand-yellow focus:ring-0 cursor-pointer h-3.5 w-3.5 accent-brand-yellow"
                  id="chk-show-killzones"
                />
                <span className="text-[11px] font-bold text-brand-gray/90 font-mono">Show Killzones (LO/NYO)</span>
              </label>

              <label className="flex items-center gap-2 py-0.5 select-none cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.show_oem_levels}
                  onChange={(e) => updateSetting('show_oem_levels', e.target.checked)}
                  className="rounded bg-brand-bg border-brand-border text-brand-yellow focus:ring-0 cursor-pointer h-3.5 w-3.5 accent-brand-yellow"
                  id="chk-show-oem"
                />
                <span className="text-[11px] font-bold text-brand-gray/90 font-mono">Show OEM Fibonacci Zones</span>
              </label>

              <label className="flex items-center gap-2 py-0.5 select-none cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.show_vwap}
                  onChange={(e) => updateSetting('show_vwap', e.target.checked)}
                  className="rounded bg-brand-bg border-brand-border text-brand-yellow focus:ring-0 cursor-pointer h-3.5 w-3.5 accent-brand-yellow"
                  id="chk-show-vwap"
                />
                <span className="text-[11px] font-bold text-brand-gray/90 font-mono">Show VWAP (H1 Basis Zone)</span>
              </label>

              <label className="flex items-center gap-2 py-0.5 select-none cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.show_ema50}
                  onChange={(e) => updateSetting('show_ema50', e.target.checked)}
                  className="rounded bg-brand-bg border-brand-border text-brand-yellow focus:ring-0 cursor-pointer h-3.5 w-3.5 accent-brand-yellow"
                  id="chk-show-ema50"
                />
                <span className="text-[11px] font-bold text-brand-gray/90 font-mono">Show EMA 50 filter line</span>
              </label>
            </div>

            {/* Opacities control */}
            <div className="pt-2 border-t border-brand-border space-y-2">
              <div>
                <div className="flex justify-between items-center mb-0.5">
                  <span className="text-brand-gray text-[10px] font-bold uppercase">FVG Frame Opacity</span>
                  <span className="font-mono text-brand-yellow text-[10px] font-bold">{settings.fvg_opacity}%</span>
                </div>
                <input
                  type="range"
                  min="5"
                  max="45"
                  value={settings.fvg_opacity}
                  onChange={(e) => updateSetting('fvg_opacity', parseInt(e.target.value))}
                  className="w-full h-1 bg-brand-dark rounded accent-brand-yellow pb-1 cursor-pointer"
                  id="slider-val-fvg-opacity"
                />
              </div>

              <div>
                <div className="flex justify-between items-center mb-0.5">
                  <span className="text-brand-gray text-[10px] font-bold uppercase">OB Block opacity</span>
                  <span className="font-mono text-brand-yellow text-[10px] font-bold">{settings.ob_opacity}%</span>
                </div>
                <input
                  type="range"
                  min="5"
                  max="45"
                  value={settings.ob_opacity}
                  onChange={(e) => updateSetting('ob_opacity', parseInt(e.target.value))}
                  className="w-full h-1 bg-brand-dark rounded accent-brand-yellow cursor-pointer"
                  id="slider-val-ob-opacity"
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
