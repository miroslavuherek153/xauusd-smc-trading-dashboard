/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef, useEffect, useState } from 'react';
import { Candle, SMCStructure, FVGBox, OBBox, DashboardSettings, TradingPosition, PendingOrder } from '../types';
import { processSMC } from '../utils/indicators';
import { ZoomIn, ZoomOut, RotateCcw, Crosshair, Sparkles } from 'lucide-react';

interface GoldChartCanvasProps {
  candles: Candle[];
  settings: DashboardSettings;
  activePositions: TradingPosition[];
  pendingOrders: PendingOrder[];
  currentPrice: number;
}

export default function GoldChartCanvas({
  candles,
  settings,
  activePositions,
  pendingOrders,
  currentPrice,
}: GoldChartCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  
  // Chart view states
  const [zoomLevel, setZoomLevel] = useState<number>(30); // number of candles visible
  const [scrollOffset, setScrollOffset] = useState<number>(0); // how many candles from the end we are scrolled back
  const [isCrosshairActive, setIsCrosshairActive] = useState<boolean>(true);
  const [crosshairPos, setCrosshairPos] = useState<{ x: number; y: number } | null>(null);
  const [dimensions, setDimensions] = useState<{ width: number; height: number }>({ width: 800, height: 450 });

  // Process indicators
  const { structures, fvgBoxes, obBoxes, vwap, ema50 } = processSMC(candles, settings);

  // ResizeObserver to handle fluid responsive canvas resizing
  useEffect(() => {
    if (!containerRef.current) return;

    const observer = new ResizeObserver((entries) => {
      if (!entries || entries.length === 0) return;
      const { width, height } = entries[0].contentRect;
      setDimensions({
        width: Math.max(300, width),
        height: Math.max(250, height || 420),
      });
    });

    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, []);

  // Main rendering engine
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = dimensions.width;
    const height = dimensions.height;

    // Set high DPI canvas scaling if needed, but standard handles beautiful lines too
    canvas.width = width;
    canvas.height = height;

    // Background
    ctx.fillStyle = '#0B0F19';
    ctx.fillRect(0, 0, width, height);

    // Padding settings
    const paddingRight = 65; // pricing scale column width
    const paddingBottom = 30; // timeline row height
    const paddingTop = 20;

    const chartWidth = width - paddingRight;
    const chartHeight = height - paddingBottom - paddingTop;

    // Define slice of candles to render based on zoom and scroll settings
    const totalCandles = candles.length;
    const endIndex = Math.max(0, totalCandles - scrollOffset);
    const startIndex = Math.max(0, endIndex - zoomLevel);

    const visibleCandles = candles.slice(startIndex, endIndex);
    if (visibleCandles.length === 0) return;

    // 1. Min/Max Price values in the visible range to fit the chart vertically
    let minPrice = Infinity;
    let maxPrice = -Infinity;

    visibleCandles.forEach((candle, idx) => {
      const realIdx = startIndex + idx;
      minPrice = Math.min(minPrice, candle.low);
      maxPrice = Math.max(maxPrice, candle.high);

      // Check also visible indicator values so they aren't cut off
      if (settings.show_vwap && vwap[realIdx]) {
        minPrice = Math.min(minPrice, vwap[realIdx]);
        maxPrice = Math.max(maxPrice, vwap[realIdx]);
      }
      if (settings.show_ema50 && ema50[realIdx]) {
        minPrice = Math.min(minPrice, ema50[realIdx]);
        maxPrice = Math.max(maxPrice, ema50[realIdx]);
      }
    });

    // Padding for price scale (e.g. 5% upper and lower spacing)
    const priceRange = maxPrice - minPrice || 2.0;
    maxPrice += priceRange * 0.08;
    minPrice -= priceRange * 0.08;

    // Helper to map price to Y pixel coordinate
    const priceToY = (price: number): number => {
      return chartHeight - ((price - minPrice) / (maxPrice - minPrice)) * chartHeight + paddingTop;
    };

    // Helper to map Y pixel back to price
    const yToPrice = (y: number): number => {
      const pt = (chartHeight - (y - paddingTop)) / chartHeight;
      return minPrice + pt * (maxPrice - minPrice);
    };

    // Helper to map candle index directly to X coordinate
    const getXCoordinate = (candleIdx: number): number => {
      const relativeIdx = candleIdx - startIndex;
      const numVisible = visibleCandles.length;
      return (relativeIdx / (numVisible - 1 || 1)) * (chartWidth - 20) + 10;
    };

    const candleWidth = Math.max(1, (chartWidth / visibleCandles.length) * 0.7);

    // 2. Draw Session Killzones if requested
    if (settings.show_killzones) {
      visibleCandles.forEach((candle, idx) => {
        const realIdx = startIndex + idx;
        const x = getXCoordinate(realIdx);
        // Let's draw vertical shade strip for sessions (London/NY)
        const dateObj = new Date(candle.timestamp);
        const hour = dateObj.getUTCHours();
        
        let sessionColor = '';
        if (hour >= 8 && hour <= 11) {
          sessionColor = 'rgba(56, 189, 248, 0.04)'; // Light blue London
        } else if (hour >= 14 && hour <= 17) {
          sessionColor = 'rgba(245, 158, 11, 0.04)'; // Orange NY
        }

        if (sessionColor) {
          ctx.fillStyle = sessionColor;
          ctx.fillRect(x - candleWidth, paddingTop, candleWidth * 2, chartHeight);
        }
      });
    }

    // 3. Draw FVG Boxes in Background (Translucent)
    if (settings.show_fvg_boxes) {
      fvgBoxes.forEach((fvg) => {
        // If FVG is in range of visible segment
        const startX = getXCoordinate(fvg.startCandleIndex);
        const endInd = fvg.endCandleIndex === -1 ? totalCandles - 1 : fvg.endCandleIndex;
        
        // Skip rendering if completely out of visible range
        if (fvg.startCandleIndex > endIndex || endInd < startIndex) return;

        const endX = getXCoordinate(endInd);
        const yTop = priceToY(fvg.top);
        const yBottom = priceToY(fvg.bottom);

        // Styling based on FVG Bull/Bear type
        if (fvg.type === 'BULL') {
          ctx.fillStyle = fvg.mitigated 
            ? `rgba(16, 185, 129, ${settings.fvg_opacity * 0.003})` // Dull green if filled
            : `rgba(16, 185, 129, ${settings.fvg_opacity * 0.01})`; // Solid emerald gap
          ctx.strokeStyle = `rgba(16, 185, 129, 0.2)`;
        } else {
          ctx.fillStyle = fvg.mitigated 
            ? `rgba(244, 63, 94, ${settings.fvg_opacity * 0.003})` // Dull red if filled
            : `rgba(244, 63, 94, ${settings.fvg_opacity * 0.01})`; // Solid rose gap
          ctx.strokeStyle = `rgba(244, 63, 94, 0.2)`;
        }

        ctx.fillRect(startX, yTop, endX - startX, yBottom - yTop);
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 3]);
        ctx.strokeRect(startX, yTop, endX - startX, yBottom - yTop);
        ctx.setLineDash([]); // Reset dash
        
        // Write micro text labels for FVG
        if (fvg.startCandleIndex >= startIndex) {
          ctx.fillStyle = fvg.type === 'BULL' ? '#10B981' : '#F43F5E';
          ctx.font = '8px monospace';
          ctx.fillText(`FVG ${fvg.type === 'BULL' ? '+' : '-'}`, startX + 2, yTop + 10);
        }
      });
    }

    // 4. Draw Order Block Boxes
    if (settings.show_ob_boxes) {
      obBoxes.forEach((ob) => {
        const startX = getXCoordinate(ob.startCandleIndex);
        const endInd = ob.endCandleIndex === -1 ? totalCandles - 1 : ob.endCandleIndex;

        if (ob.startCandleIndex > endIndex || endInd < startIndex) return;

        const endX = getXCoordinate(endInd);
        const yTop = priceToY(ob.top);
        const yBottom = priceToY(ob.bottom);

        if (ob.type === 'BULL') {
          ctx.fillStyle = ob.mitigated 
            ? `rgba(59, 130, 246, ${settings.ob_opacity * 0.003})` // mitigated OB blue
            : `rgba(59, 130, 246, ${settings.ob_opacity * 0.01})`; // un-mitigated active OB block
          ctx.strokeStyle = 'rgba(59, 130, 246, 0.4)';
        } else {
          ctx.fillStyle = ob.mitigated 
            ? `rgba(245, 158, 11, ${settings.ob_opacity * 0.003})` // mitigated OB brown
            : `rgba(245, 158, 11, ${settings.ob_opacity * 0.01})`; // active OB block
          ctx.strokeStyle = 'rgba(245, 158, 11, 0.4)';
        }

        ctx.fillRect(startX, yTop, endX - startX, yBottom - yTop);
        ctx.lineWidth = 1.2;
        ctx.strokeRect(startX, yTop, endX - startX, yBottom - yTop);

        // Print micro OB label
        if (ob.startCandleIndex >= startIndex) {
          ctx.fillStyle = ob.type === 'BULL' ? '#4F46E5' : '#D97706';
          ctx.font = '8.5px monospace';
          ctx.fillText(`OB ${ob.type === 'BULL' ? 'BULL' : 'BEAR'}`, startX + 3, yTop + 10);
        }
      });
    }

    // 5. Grid levels
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.03)';
    ctx.lineWidth = 1;
    const horizontalGridLines = 5;
    for (let i = 0; i <= horizontalGridLines; i++) {
      const price = minPrice + (priceRange * i) / horizontalGridLines;
      const y = priceToY(price);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(chartWidth, y);
      ctx.stroke();

      // Price right labels
      ctx.fillStyle = '#64748B';
      ctx.font = '9.5px monospace';
      ctx.fillText(price.toFixed(2), chartWidth + 5, y + 3);
    }

    // 6. Optimal Entry Model (OEM Fibonacci retracements)
    // Draw OEM levels over the most recent Swing structure if enabled
    if (settings.show_oem_levels) {
      const sortedSH = structures.filter(s => s.type === 'HH' || s.type === 'LH').sort((a,b) => b.candleIndex - a.candleIndex);
      const sortedSL = structures.filter(s => s.type === 'HL' || s.type === 'LL').sort((a,b) => b.candleIndex - a.candleIndex);
      
      if (sortedSH.length > 0 && sortedSL.length > 0) {
        const recentSH = sortedSH[0];
        const recentSL = sortedSL[0];

        // Draw Fibonacci boundaries
        const highPrice = recentSH.price;
        const lowPrice = recentSL.price;
        const minIdx = Math.min(recentSH.candleIndex, recentSL.candleIndex);
        const maxIdx = Math.max(recentSH.candleIndex, recentSL.candleIndex);

        if (maxIdx >= startIndex && minIdx <= endIndex) {
          const xStart = getXCoordinate(minIdx);
          const xEnd = getXCoordinate(totalCandles - 1);

          const fibLevels = [
            { pct: 0.25, color: 'rgba(239, 68, 68, 0.25)', label: '25% Premium' },
            { pct: 0.50, color: 'rgba(234, 179, 8, 0.25)', label: '50% Equilibrium' },
            { pct: 0.62, color: 'rgba(16, 185, 129, 0.25)', label: '62% Discount OEM' },
          ];

          fibLevels.forEach((level) => {
            const fibPrice = highPrice - (highPrice - lowPrice) * level.pct;
            const fibY = priceToY(fibPrice);

            ctx.strokeStyle = level.color;
            ctx.setLineDash([5, 5]);
            ctx.beginPath();
            ctx.moveTo(xStart, fibY);
            ctx.lineTo(xEnd, fibY);
            ctx.stroke();
            ctx.setLineDash([]);

            ctx.fillStyle = '#94A3B8';
            ctx.font = '8px sans-serif';
            ctx.fillText(`${level.label} (${fibPrice.toFixed(2)})`, xStart + 5, fibY - 3);
          });
        }
      }
    }

    // 7. Indicators Lines: EMA 50 & VWAP
    if (settings.show_ema50) {
      ctx.strokeStyle = '#38BDF8'; // Sky blue
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      let first = true;
      visibleCandles.forEach((c, idx) => {
        const realIdx = startIndex + idx;
        const emaPrice = ema50[realIdx];
        if (emaPrice) {
          const x = getXCoordinate(realIdx);
          const y = priceToY(emaPrice);
          if (first) {
            ctx.moveTo(x, y);
            first = false;
          } else {
            ctx.lineTo(x, y);
          }
        }
      });
      ctx.stroke();
    }

    if (settings.show_vwap) {
      ctx.strokeStyle = '#EAB308'; // VWAP Yellow
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      let first = true;
      visibleCandles.forEach((c, idx) => {
        const realIdx = startIndex + idx;
        const vwapPrice = vwap[realIdx];
        if (vwapPrice) {
          const x = getXCoordinate(realIdx);
          const y = priceToY(vwapPrice);
          if (first) {
            ctx.moveTo(x, y);
            first = false;
          } else {
            ctx.lineTo(x, y);
          }
        }
      });
      ctx.stroke();
    }

    // 8. Draw Candlesticks
    visibleCandles.forEach((candle, idx) => {
      const realIdx = startIndex + idx;
      const x = getXCoordinate(realIdx);
      const yOpen = priceToY(candle.open);
      const yClose = priceToY(candle.close);
      const yHigh = priceToY(candle.high);
      const yLow = priceToY(candle.low);

      const isBull = candle.close >= candle.open;
      const themeColor = isBull ? '#10B981' : '#EF4444'; // Emerald/Red

      // Draw wick
      ctx.strokeStyle = themeColor;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x, yHigh);
      ctx.lineTo(x, yLow);
      ctx.stroke();

      // Draw body
      ctx.fillStyle = themeColor;
      const bodyH = Math.max(1.5, Math.abs(yClose - yOpen));
      ctx.fillRect(x - candleWidth / 2, Math.min(yOpen, yClose), candleWidth, bodyH);
    });

    // 9. Draw SMC Structure High/Low labels and Breakout lines
    structures.forEach((st) => {
      if (st.candleIndex < startIndex || st.candleIndex >= endIndex) return;

      const x = getXCoordinate(st.candleIndex);
      const y = priceToY(st.price);

      // Label configuration
      ctx.font = 'bold 8px system-ui';
      ctx.textAlign = 'center';

      if (st.type === 'BOS') {
        ctx.strokeStyle = st.direction === 'BULL' ? 'rgba(16, 185, 129, 0.4)' : 'rgba(239, 68, 68, 0.4)';
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(chartWidth, y);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = st.direction === 'BULL' ? '#10B981' : '#EF4444';
        ctx.fillRect(x + 10, y - 6, 32, 12);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText(st.label, x + 26, y + 2.5);
      } else if (st.type === 'SWEEP' && settings.show_sweep_marks) {
        ctx.fillStyle = '#F59E0B';
        ctx.beginPath();
        // Sweep up/down arrow marker
        ctx.arc(x, st.direction === 'BULL' ? y - 10 : y + 10, 3.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.font = 'bold 7px sans-serif';
        ctx.fillStyle = '#F3F4F6';
        ctx.fillText('LIQ SWEEP', x, st.direction === 'BULL' ? y - 16 : y + 18);
      } else {
        // Pivot labels: HH, HL, LH, LL
        ctx.fillStyle = st.direction === 'BULL' ? 'rgba(16, 185, 129, 0.2)' : 'rgba(244, 63, 94, 0.2)';
        ctx.fillRect(x - 8, st.direction === 'BULL' ? y + 8 : y - 16, 16, 10);
        ctx.strokeStyle = st.direction === 'BULL' ? '#10B981' : '#F43F5E';
        ctx.strokeRect(x - 8, st.direction === 'BULL' ? y + 8 : y - 16, 16, 10);

        ctx.fillStyle = st.direction === 'BULL' ? '#10B981' : '#F43F5E';
        ctx.fillText(st.label, x, st.direction === 'BULL' ? y + 16 : y - 8);
      }
    });

    // 10. Draw SL / TP Zones of Active Positions & Pending orders
    activePositions.forEach((pos) => {
      const entryY = priceToY(pos.entryPrice);
      const slY = priceToY(pos.sl);
      const tpY = priceToY(pos.tp);

      // Translucent Stop Loss Red band
      ctx.fillStyle = 'rgba(239, 68, 68, 0.05)';
      ctx.fillRect(0, Math.min(entryY, slY), chartWidth, Math.abs(entryY - slY));
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.4)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, slY);
      ctx.lineTo(chartWidth, slY);
      ctx.stroke();

      ctx.fillStyle = '#EF4444';
      ctx.font = '8px monospace';
      ctx.fillText(`Active Long SL: ${pos.sl.toFixed(2)}`, 10, slY - 3);

      // Translucent Take Profit Green band
      ctx.fillStyle = 'rgba(16, 185, 129, 0.05)';
      ctx.fillRect(0, Math.min(entryY, tpY), chartWidth, Math.abs(entryY - tpY));
      ctx.strokeStyle = 'rgba(16, 185, 129, 0.4)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, tpY);
      ctx.lineTo(chartWidth, tpY);
      ctx.stroke();

      ctx.fillStyle = '#10B981';
      ctx.fillText(`Active Long TP: ${pos.tp.toFixed(2)}`, 10, tpY - 3);

      // Entry dot-line
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([5, 3]);
      ctx.beginPath();
      ctx.moveTo(0, entryY);
      ctx.lineTo(chartWidth, entryY);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(`ENTRY: ${pos.entryPrice.toFixed(2)} (${pos.lots} lots)`, 10, entryY - 3);
    });

    // Pending Orders representation
    pendingOrders.forEach((o) => {
      const y = priceToY(o.price);
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 1;
      ctx.setLineDash([2, 2]);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(chartWidth, y);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = '#F59E0B';
      ctx.font = '8.5px monospace';
      ctx.fillText(`STOP/LIMIT ORDER: ${o.price.toFixed(2)} (${o.lots} lots)`, 10, y - 3);
    });

    // 11. Timeline Row (Horizontal scale timestamps)
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
    ctx.beginPath();
    ctx.moveTo(0, chartHeight + paddingTop);
    ctx.lineTo(chartWidth, chartHeight + paddingTop);
    ctx.stroke();

    const timelineTickSpacing = Math.max(5, Math.floor(visibleCandles.length / 5));
    visibleCandles.forEach((candle, idx) => {
      if (idx % timelineTickSpacing === 0) {
        const realIdx = startIndex + idx;
        const x = getXCoordinate(realIdx);
        ctx.fillStyle = '#475569';
        ctx.font = '8.5px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(candle.time, x, chartHeight + paddingTop + 15);
      }
    });

    // 12. Crosshairs overlay
    if (isCrosshairActive && crosshairPos && crosshairPos.x < chartWidth && crosshairPos.y < chartHeight + paddingTop) {
      const activeX = crosshairPos.x;
      const activeY = crosshairPos.y;

      // Draw dashed crosshair lines
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);

      // Horizontal line
      ctx.beginPath();
      ctx.moveTo(0, activeY);
      ctx.lineTo(chartWidth, activeY);
      ctx.stroke();

      // Vertical line
      ctx.beginPath();
      ctx.moveTo(activeX, paddingTop);
      ctx.lineTo(activeX, chartHeight + paddingTop);
      ctx.stroke();
      ctx.setLineDash([]);

      // Draw dynamic price tag on the right axis
      const hoverPrice = yToPrice(activeY);
      ctx.fillStyle = '#F1F5F9';
      ctx.font = 'bold 9px monospace';
      ctx.fillRect(chartWidth, activeY - 8, paddingRight, 16);
      ctx.fillStyle = '#0B0F19';
      ctx.fillText(hoverPrice.toFixed(2), chartWidth + 5, activeY + 3);

      // Find nearest candle
      const relativeXPercent = (activeX - 10) / (chartWidth - 20);
      const candleIndexOffset = Math.round(relativeXPercent * (visibleCandles.length - 1));
      const nearestCandleIdx = Math.max(0, Math.min(visibleCandles.length - 1, candleIndexOffset));
      const targetCandle = visibleCandles[nearestCandleIdx];
      const realGlobalIdx = startIndex + nearestCandleIdx;

      if (targetCandle) {
        // Draw timeline date tag under crosshair
        const candleX = getXCoordinate(realGlobalIdx);
        ctx.fillStyle = '#F1F5F9';
        ctx.font = 'bold 8.5px monospace';
        const tagText = targetCandle.time;
        const textW = ctx.measureText(tagText).width;
        ctx.fillRect(candleX - textW / 2 - 4, chartHeight + paddingTop + 1, textW + 8, 14);
        ctx.fillStyle = '#0B0F19';
        ctx.fillText(tagText, candleX, chartHeight + paddingTop + 11);

        // Header statistics details block of the highlighted candle
        ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
        ctx.font = '10px monospace';
        ctx.textAlign = 'left';
        
        const isHoverBull = targetCandle.close >= targetCandle.open;
        const candleStatColor = isHoverBull ? '#10B981' : '#EF4444';
        
        ctx.fillStyle = '#94A3B8';
        ctx.fillText('O: ', 10, paddingTop + 12);
        ctx.fillStyle = candleStatColor;
        ctx.fillText(targetCandle.open.toFixed(2), 22, paddingTop + 12);

        ctx.fillStyle = '#94A3B8';
        ctx.fillText('H: ', 85, paddingTop + 12);
        ctx.fillStyle = candleStatColor;
        ctx.fillText(targetCandle.high.toFixed(2), 97, paddingTop + 12);

        ctx.fillStyle = '#94A3B8';
        ctx.fillText('L: ', 160, paddingTop + 12);
        ctx.fillStyle = candleStatColor;
        ctx.fillText(targetCandle.low.toFixed(2), 172, paddingTop + 12);

        ctx.fillStyle = '#94A3B8';
        ctx.fillText('C: ', 235, paddingTop + 12);
        ctx.fillStyle = candleStatColor;
        ctx.fillText(targetCandle.close.toFixed(2), 247, paddingTop + 12);

        ctx.fillStyle = '#94A3B8';
        ctx.fillText('Vol: ', 310, paddingTop + 12);
        ctx.fillStyle = '#F3F4F6';
        ctx.fillText(targetCandle.volume.toLocaleString(), 335, paddingTop + 12);

        if (vwap[realGlobalIdx]) {
          ctx.fillStyle = '#EAB308';
          ctx.fillText(`VWAP: ${vwap[realGlobalIdx].toFixed(2)}`, 415, paddingTop + 12);
        }
      }
    } else {
      // If crosshair is out of bounds, print current latest price metadata
      const latestCandle = candles[candles.length - 1];
      if (latestCandle) {
        ctx.fillStyle = '#94A3B8';
        ctx.font = '10px monospace';
        ctx.textAlign = 'left';
        ctx.fillText(`XAUUSD SPOT | C: ${latestCandle.close.toFixed(2)} (Live Ticking)`, 10, paddingTop + 12);
      }
    }
  }, [dimensions, candles, settings, activePositions, pendingOrders, currentPrice, zoomLevel, scrollOffset, isCrosshairActive, crosshairPos, vwap, ema50, structures, fvgBoxes, obBoxes]);

  // Handle zooming & panning directly on canvas events
  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    setCrosshairPos({ x, y });
  };

  const handleMouseLeave = () => {
    setCrosshairPos(null);
  };

  return (
    <div id="chart-terminal-container" className="flex flex-col bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-2xl">
      {/* Top Header controls */}
      <div className="flex flex-wrap items-center justify-between border-b border-slate-800 bg-[#0F131E] px-4 py-2.5">
        <div className="flex items-center gap-3">
          <div className="flex items-center justify-center h-7 w-7 rounded bg-amber-500/10 border border-amber-500/20">
            <Sparkles className="h-4 w-4 text-amber-500 animate-pulse" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-100 font-sans tracking-tight">XAUUSD.spot [GOLD]</h3>
            <span className="text-[10px] text-slate-400 font-mono">1 Hour Interval Trading View</span>
          </div>
        </div>

        {/* Dynamic price ticker display */}
        <div className="flex items-center gap-4 font-mono text-xs">
          <div className="text-right">
            <div className="text-[10px] text-slate-500">LAST BID</div>
            <span className="font-semibold text-slate-100">{currentPrice.toFixed(2)}</span>
          </div>
          <div className="text-right">
            <div className="text-[10px] text-slate-500 text-rose-400">ASK</div>
            <span className="font-semibold text-rose-400">{(currentPrice + 0.35).toFixed(2)}</span>
          </div>
          <div className="text-right">
            <div className="text-[10px] text-emerald-400">SPREAD</div>
            <span className="font-semibold text-emerald-400">35 pts (0.35)</span>
          </div>
        </div>

        {/* Zoom Controls */}
        <div className="flex items-center gap-1.5 bg-[#181D2D] p-1 rounded-lg border border-slate-700">
          <button
            onClick={() => setZoomLevel(prev => Math.min(100, prev + 5))}
            className="p-1 text-slate-400 hover:text-slate-100 hover:bg-slate-700 rounded transition"
            title="Zoom Out"
            id="btn-zoom-out"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          <span className="text-[10.5px] font-mono text-slate-300 font-bold px-1.5 min-w-[32px] text-center">
            {zoomLevel}
          </span>
          <button
            onClick={() => setZoomLevel(prev => Math.max(10, prev - 5))}
            className="p-1 text-slate-400 hover:text-slate-100 hover:bg-slate-700 rounded transition"
            title="Zoom In"
            id="btn-zoom-in"
          >
            <ZoomIn className="h-4 w-4" />
          </button>
          <div className="w-px h-4 bg-slate-700/80 mx-1"></div>
          <button
            onClick={() => {
              setZoomLevel(30);
              setScrollOffset(0);
            }}
            className="p-1 text-slate-400 hover:text-slate-100 hover:bg-slate-700 rounded transition"
            title="Reset Scale"
            id="btn-reset-chart"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={() => setIsCrosshairActive(!isCrosshairActive)}
            className={`p-1 rounded transition ${isCrosshairActive ? 'text-blue-400 bg-blue-500/10' : 'text-slate-400 hover:text-slate-100'}`}
            title="Toggle Crosshairs"
            id="btn-toggle-crosshair"
          >
            <Crosshair className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Main Canvas Area */}
      <div 
        ref={containerRef} 
        className="relative w-full h-[380px] md:h-[430px] flex-grow bg-[#0B0F19] cursor-crosshair"
      >
        <canvas
          ref={canvasRef}
          onMouseMove={handleMouseMove}
          onMouseLeave={handleMouseLeave}
          className="w-full h-full block"
          id="gold-chart-canvas-view"
        />
        {/* Navigation / Scroll sliders */}
        {candles.length > zoomLevel && (
          <div className="absolute bottom-11 left-4 right-16 flex items-center gap-3 bg-[#0F131E]/90 px-3 py-1.5 rounded-lg border border-slate-800/80 backdrop-blur-sm shadow-md">
            <span className="text-[9px] font-mono text-slate-400 select-none">Scroll History:</span>
            <input
              type="range"
              min="0"
              max={candles.length - zoomLevel}
              value={scrollOffset}
              onChange={(e) => setScrollOffset(parseInt(e.target.value))}
              className="flex-grow accent-blue-500 cursor-pointer h-1 bg-slate-800 rounded-lg appearance-none"
              id="chart-history-slider"
            />
            <span className="text-[9px] font-mono text-blue-400 font-semibold select-none">{scrollOffset === 0 ? 'LIVE' : `-${scrollOffset} bars`}</span>
          </div>
        )}
      </div>

      {/* Legend Block for indicators */}
      <div className="flex flex-wrap items-center gap-4 bg-[#0B0F19]/95 border-t border-slate-800 px-4 py-2 text-[10px] text-slate-400">
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-1 bg-[#EAB308] rounded"></span>
          <span className="font-mono text-slate-300">VWAP (Daily Session)</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-1 bg-[#38BDF8] rounded"></span>
          <span className="font-mono text-slate-300">EMA 50</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2 bg-emerald-500/10 border border-emerald-500/30 rounded"></span>
          <span className="font-mono text-slate-300">Bullish FVG</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2 bg-rose-500/10 border border-rose-500/30 rounded"></span>
          <span className="font-mono text-slate-400">Bearish FVG</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2 bg-blue-500/10 border border-blue-500/40 rounded"></span>
          <span className="font-mono text-slate-300">Bullish Order Block</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2 bg-amber-500/10 border border-amber-500/40 rounded"></span>
          <span className="font-mono text-slate-300">Bearish Order Block</span>
        </div>
      </div>
    </div>
  );
}
