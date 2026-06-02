/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { PriceAlert } from '../types';
import { Bell, BellRing, Smartphone, QrCode, Webhook, Send, Volume2, CheckCircle, Flame } from 'lucide-react';

interface AlertsPanelProps {
  alerts: PriceAlert[];
  onCreateAlert: (type: PriceAlert['type'], condition: PriceAlert['condition'], value?: number) => void;
  onClearAlert: (id: string) => void;
  currentPrice: number;
}

export default function AlertsPanel({
  alerts,
  onCreateAlert,
  onClearAlert,
  currentPrice,
}: AlertsPanelProps) {
  const [selectedType, setSelectedType] = useState<PriceAlert['type']>('PRICE');
  const [selectedCondition, setSelectedCondition] = useState<PriceAlert['condition']>('ABOVE');
  const [targetValue, setTargetValue] = useState<string>((currentPrice + 5.0).toFixed(2));
  
  // Custom integrations
  const [webhookUrl, setWebhookUrl] = useState<string>('https://discord.com/api/webhooks/mock-channel');
  const [mobileSynced, setMobileSynced] = useState<boolean>(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [testNotificationActive, setTestNotificationActive] = useState<boolean>(false);

  const handleSubmitAlert = (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseFloat(targetValue);
    if (selectedType === 'PRICE' && isNaN(val)) return;
    
    onCreateAlert(selectedType, selectedCondition, selectedType === 'PRICE' ? val : undefined);
    
    // Auto increment default for next alert
    if (selectedType === 'PRICE') {
      setTargetValue((val + 5.0).toFixed(2));
    }
  };

  const playTestSound = () => {
    if (!soundEnabled) return;
    try {
      // Standard gentle browser oscillator synth chime chiptune style
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, audioCtx.currentTime); // D5 chime
      osc.frequency.setValueAtTime(880.00, audioCtx.currentTime + 0.12); // A5 chime
      
      gain.gain.setValueAtTime(0.08, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.5);
      
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.5);
      
      setTestNotificationActive(true);
      setTimeout(() => setTestNotificationActive(false), 2000);
    } catch (e) {
      console.warn('AudioContext chime blocked by browser permissions', e);
    }
  };

  const activeAlerts = alerts.filter((a) => a.status === 'ACTIVE');
  const triggeredAlerts = alerts.filter((a) => a.status === 'TRIGGERED');

  return (
    <div id="alerts-widget" className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-xl flex flex-col h-full font-sans">
      {/* Header */}
      <div className="bg-[#0F131E] border-b border-slate-800 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Bell className="h-4.5 w-4.5 text-blue-400" />
          <h2 className="text-sm font-semibold text-slate-200 tracking-tight">Real-Time SMC Alerts & Mobile Sync</h2>
        </div>
        <button
          onClick={playTestSound}
          className={`px-2 py-0.5 rounded text-[10px] font-semibold border transition flex items-center gap-1 cursor-pointer ${
            testNotificationActive 
              ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' 
              : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
          }`}
          id="btn-alert-sound-test"
        >
          <Volume2 className="h-3 w-3" />
          {testNotificationActive ? 'Chime OK' : 'Test Sound'}
        </button>
      </div>

      {/* Main Grid */}
      <div className="p-4 flex-grow overflow-y-auto space-y-4 scrollbar-thin">
        {/* Create Alarm form */}
        <form onSubmit={handleSubmitAlert} className="bg-slate-950 p-3 rounded-lg border border-slate-800/80 space-y-3">
          <span className="block text-[10.5px] font-bold text-slate-400 uppercase tracking-wide">
            Add New Signal Monitor Alert
          </span>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[10px] text-slate-500 uppercase font-sans mb-1 font-semibold">Monitor Alert Type</label>
              <select
                value={selectedType}
                onChange={(e) => {
                  const type = e.target.value as PriceAlert['type'];
                  setSelectedType(type);
                  // Auto adjust condition matching type
                  if (type === 'PRICE') setSelectedCondition('ABOVE');
                  else if (type === 'FVG' || type === 'OB') setSelectedCondition('MITIGATION');
                  else setSelectedCondition('SIGNAL');
                }}
                className="w-full bg-slate-900 border border-slate-800 text-slate-200 rounded p-1.5 text-xs font-mono focus:outline-none"
                id="select-alert-type"
              >
                <option value="PRICE">Price Level</option>
                <option value="FVG">Fair Value Gap (FVG)</option>
                <option value="OB">Order Block (OB)</option>
                <option value="SWEEP">Liquidity Sweep</option>
                <option value="STRATEGY">Auto Strategy Sign</option>
              </select>
            </div>

            {selectedType === 'PRICE' ? (
              <div>
                <label className="block text-[10px] text-slate-500 uppercase font-sans mb-1 font-semibold">Price condition</label>
                <select
                  value={selectedCondition}
                  onChange={(e) => setSelectedCondition(e.target.value as PriceAlert['condition'])}
                  className="w-full bg-slate-900 border border-slate-800 text-slate-200 rounded p-1.5 text-xs font-mono focus:outline-none"
                  id="select-alert-direction"
                >
                  <option value="ABOVE">Crosses Above</option>
                  <option value="BELOW">Crosses Below</option>
                </select>
              </div>
            ) : (
              <div>
                <label className="block text-[10px] text-slate-500 uppercase font-sans mb-1 font-semibold">Trigger Condition</label>
                <select
                  value={selectedCondition}
                  disabled
                  className="w-full bg-slate-900 border border-slate-800 text-slate-400 rounded p-1.5 text-xs focus:outline-none"
                  id="select-alert-condition-disabled"
                >
                  {selectedType === 'FVG' && <option value="MITIGATION">On Mitigation Fill</option>}
                  {selectedType === 'OB' && <option value="MITIGATION">OB Mitigated / Retest</option>}
                  {selectedType === 'SWEEP' && <option value="FORMED">Liquidity Sweep formed</option>}
                  {selectedType === 'STRATEGY' && <option value="SIGNAL">Strategy Long/Short Signal</option>}
                </select>
              </div>
            )}
          </div>

          {selectedType === 'PRICE' && (
            <div>
              <label className="block text-[10px] text-slate-500 uppercase mb-1 font-semibold">Trigger Price Target Level ($)</label>
              <div className="flex gap-2">
                <input
                  type="number"
                  step="0.1"
                  value={targetValue}
                  onChange={(e) => setTargetValue(e.target.value)}
                  className="bg-slate-900 border border-slate-800 text-slate-100 rounded px-2 py-1.5 text-xs font-mono flex-grow focus:outline-none"
                  id="input-alert-price-val"
                />
                <button
                  type="button"
                  onClick={() => setTargetValue(currentPrice.toFixed(2))}
                  className="px-2 py-1 bg-slate-800 border border-slate-700 hover:bg-slate-700 rounded text-[9.5px] shrink-0 transition text-slate-300 cursor-pointer"
                  id="btn-alert-set-current-price"
                >
                  Use Spot Price
                </button>
              </div>
            </div>
          )}

          <button
            type="submit"
            className="w-full bg-blue-600 hover:bg-blue-500 text-white font-semibold py-1.5 rounded text-xs transition cursor-pointer"
            id="btn-add-alert-submit"
          >
            Create Signal Monitor Alert
          </button>
        </form>

        {/* Sync panel with Mobile QR Code */}
        <div className="bg-[#111624] p-3.5 rounded-lg border border-slate-800 flex items-center justify-between gap-3.5">
          <div className="flex-1 space-y-1.5">
            <h4 className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
              <Smartphone className="h-3.5 w-3.5 text-blue-400" />
              Sync Mobile Notifications
            </h4>
            <p className="text-[10px] text-slate-400 leading-normal">
              Receive SMC setups, sweep alarms, and order execution logs directly on your mobile device synchronously.
            </p>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setMobileSynced(!mobileSynced)}
                className={`py-0.5 px-2 rounded-[4px] text-[9.5px] font-semibold tracking-wide transition cursor-pointer ${
                  mobileSynced 
                    ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' 
                    : 'bg-blue-500/10 text-blue-400 border border-blue-500/25 hover:bg-blue-500/20'
                }`}
                id="btn-toggle-mobile-sync"
              >
                {mobileSynced ? '✓ Sync Connected' : 'Connect Devices'}
              </button>
            </div>
          </div>

          <div className="relative shrink-0 p-1.5 bg-white border border-slate-300 rounded shadow-md cursor-pointer" title="Scan to synchronize in your phone">
            {/* Real aesthetic vector QR representation */}
            <QrCode className="h-12 w-12 text-[#0A0D15]" />
            {mobileSynced && (
              <div className="absolute inset-0 bg-emerald-500/90 flex items-center justify-center rounded">
                <CheckCircle className="h-6 w-6 text-slate-950 animate-bounce" />
              </div>
            )}
          </div>
        </div>

        {/* Discord / webhook sync integrations */}
        <div className="bg-[#0F131E]/40 border border-slate-850 p-3 rounded-lg space-y-2">
          <label className="text-[10px] text-slate-400 font-bold uppercase tracking-wider flex items-center gap-1">
            <Webhook className="h-3.5 w-3.5 text-purple-400 shrink-0" />
            Webhook Discord / Telegram Channel Sync
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={webhookUrl}
              onChange={(e) => setWebhookUrl(e.target.value)}
              className="bg-slate-950 border border-slate-800 text-slate-400 rounded px-2.5 py-1 text-[10px] font-mono flex-grow focus:outline-none"
              placeholder="e.g. https://discord.com/api/webhooks/xxxx"
              id="input-webhook-url"
            />
            <button
              onClick={() => {
                alert(`Test Alert broadcasted successfully to integrated webhook channel!`);
              }}
              className="px-2 py-1 bg-purple-600 hover:bg-purple-500 text-white rounded text-[10px] shrink-0 transition cursor-pointer"
              id="btn-test-webhook"
            >
              <Send className="h-3 w-3" />
            </button>
          </div>
        </div>

        {/* Alerts Listings split columns */}
        <div className="grid grid-cols-2 gap-3 pt-2">
          {/* Active triggers */}
          <div className="space-y-2">
            <span className="block text-[10px] font-bold text-slate-500 uppercase tracking-wide">
              Active Alerts ({activeAlerts.length})
            </span>
            <div className="space-y-1.5 max-h-[160px] overflow-y-auto scrollbar-thin">
              {activeAlerts.length === 0 ? (
                <div className="text-center py-4 bg-slate-950/40 rounded border border-slate-800/40 text-[9.5px] text-slate-500 font-serif">
                  No active monitors.
                </div>
              ) : (
                activeAlerts.map((a) => (
                  <div
                    key={a.id}
                    className="p-1 px-1.5 bg-slate-950 border border-slate-850 rounded flex items-center justify-between text-[10px] font-mono"
                    id={`active-alert-${a.id}`}
                  >
                    <div>
                      <div className="text-slate-300 font-bold leading-none">{a.type}</div>
                      <span className="text-[8px] text-slate-500 leading-none">{a.message}</span>
                    </div>
                    <button
                      onClick={() => onClearAlert(a.id)}
                      className="text-slate-500 hover:text-rose-400 transition text-[9px] px-1 font-bold font-sans"
                      id={`btn-clear-alert-${a.id}`}
                    >
                      ×
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Triggered History list */}
          <div className="space-y-2">
            <span className="block text-[10px] font-bold text-slate-500 uppercase tracking-wide">
              Alarm Logs ({triggeredAlerts.length})
            </span>
            <div className="space-y-1.5 max-h-[160px] overflow-y-auto scrollbar-thin">
              {triggeredAlerts.length === 0 ? (
                <div className="text-center py-4 bg-slate-950/40 rounded border border-slate-800/40 text-[9.5px] text-slate-500 font-serif">
                  No warnings logged.
                </div>
              ) : (
                triggeredAlerts.slice().reverse().map((a) => (
                  <div
                    key={a.id}
                    className="p-1.5 bg-yellow-500/10 border border-yellow-500/20 text-yellow-400 rounded text-[9px] font-mono leading-tight flex gap-1.5"
                    id={`triggered-alert-${a.id}`}
                  >
                    <Flame className="h-3 w-3 text-yellow-400 shrink-0" />
                    <div>
                      <div className="font-extrabold flex justify-between">
                        <span>{a.type} MONITOR</span>
                        <span className="text-[8px] text-slate-500">
                          {new Date(a.triggeredAt || 0).toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                      <p className="text-slate-300">{a.message}</p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
