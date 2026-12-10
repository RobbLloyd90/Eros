import React, { useId, useRef, useState } from 'react';
import type { ThemeType, LineChartData } from '../../types';
import { getLabelFontFamily, isNothingTheme } from '../../utils/themeUtils';
import { formatMoneyTick, formatMoneyValue, getMoneyTicks } from '../../utils/chartAxis';
import {
  type ChartViewport,
  getDefaultViewport,
  getLabelStride,
  getPointAtX,
  getPointFraction,
  panViewport,
  zoomViewport
} from '../../utils/chartViewport';

interface CustomLineChartProps {
  data: LineChartData | null;
  theme: ThemeType;
  tStyle: any;
  isLight: boolean;
}

type PointerPos = { x: number; y: number };
type GestureState = { isTap: boolean; origin: PointerPos; pinch: { view: ChartViewport; distance: number; midX: number } | null };

/** Finger travel allowed before a press stops counting as a tap and starts panning. */
const TAP_SLOP_PX = 8;
const CHART_HEIGHT = 100;
const CHART_WIDTH = 280;

export const CustomLineChart: React.FC<CustomLineChartProps> = ({ data, theme, tStyle, isLight }) => {
  const count = data?.labels.length ?? 0;
  // View and selection remember the month count they were made for, so a new month resets them.
  const [viewState, setViewState] = useState<{ count: number; view: ChartViewport } | null>(null);
  const [selected, setSelected] = useState<{ count: number; index: number } | null>(null);
  const clipId = `line-clip-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const plotRef = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, PointerPos>());
  const gesture = useRef<GestureState>({ isTap: false, origin: { x: 0, y: 0 }, pinch: null });

  const resolveView = (state: typeof viewState) => (state && state.count === count ? state.view : getDefaultViewport(count));
  const view = resolveView(viewState);
  const selectedIndex = selected && selected.count === count ? selected.index : null;

  const plotRect = () => plotRef.current?.getBoundingClientRect();
  const localX = (clientX: number) => clientX - (plotRect()?.left ?? 0);
  const plotWidth = () => plotRect()?.width ?? 0;

  const startPinch = () => {
    const [a, b] = Array.from(pointers.current.values());
    gesture.current.pinch = { view, distance: Math.hypot(a.x - b.x, a.y - b.y), midX: localX((a.x + b.x) / 2) };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    // Keep the widget's tap-to-edit / long-press-to-delete from firing while interacting with the plot.
    e.stopPropagation();
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* unsupported or pointer already gone */ }
    const pos = { x: e.clientX, y: e.clientY };
    pointers.current.set(e.pointerId, pos);
    if (pointers.current.size === 1) {
      gesture.current = { isTap: true, origin: pos, pinch: null };
    } else {
      gesture.current.isTap = false;
      if (pointers.current.size === 2) startPinch();
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const prev = pointers.current.get(e.pointerId);
    if (!prev) return;
    const next = { x: e.clientX, y: e.clientY };
    pointers.current.set(e.pointerId, next);
    const width = plotWidth();

    if (pointers.current.size === 1) {
      const { origin } = gesture.current;
      if (Math.hypot(next.x - origin.x, next.y - origin.y) > TAP_SLOP_PX) gesture.current.isTap = false;
      if (!gesture.current.isTap) {
        setViewState((state) => ({ count, view: panViewport(resolveView(state), next.x - prev.x, width, count) }));
      }
    } else if (pointers.current.size === 2 && gesture.current.pinch) {
      const [a, b] = Array.from(pointers.current.values());
      const { pinch } = gesture.current;
      const scale = Math.hypot(a.x - b.x, a.y - b.y) / pinch.distance;
      setViewState({ count, view: zoomViewport(pinch.view, scale, pinch.midX, localX((a.x + b.x) / 2), width, count) });
    }
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pointers.current.has(e.pointerId)) return;
    const wasTap = e.type === 'pointerup' && gesture.current.isTap && pointers.current.size === 1;
    pointers.current.delete(e.pointerId);
    if (pointers.current.size === 2) startPinch();
    else gesture.current.pinch = null;

    if (wasTap) {
      const index = getPointAtX(localX(e.clientX), plotWidth(), view, count);
      setSelected(index === null || index === selectedIndex ? null : { count, index });
    }
  };

  // CRITICAL SAFETY: If labels are empty OR datasets are completely empty, abort render gracefully
  if (!data || data.labels.length === 0 || data.datasets.length === 0) {
    return <div style={{ height: "150px", display: "flex", alignItems: "center", justifyContent: "center", color: tStyle.colors.secondary, fontSize: "11px", fontFamily: getLabelFontFamily(theme) }}>INSUFFICIENT HISTORICAL DATA</div>;
  }

  const allValues = data.datasets.flatMap(ds => ds.data);

  // CRITICAL SAFETY: If there are literally no values inside the datasets, abort to prevent NaN crashes
  if (allValues.length === 0) {
    return <div style={{ height: "150px", display: "flex", alignItems: "center", justifyContent: "center", color: tStyle.colors.secondary, fontSize: "11px", fontFamily: getLabelFontFamily(theme) }}>NO DATA AVAILABLE</div>;
  }

  const validTarget = typeof data.targetValue === 'number' && !isNaN(data.targetValue) && data.targetValue > 0 ? data.targetValue : undefined;

  // The money axis covers the whole history (not just the visible window) so it stays steady while panning.
  const ticks = getMoneyTicks(Math.min(...allValues), Math.max(...allValues, validTarget ?? -Infinity));
  const minVal = ticks[0];
  const maxVal = ticks[ticks.length - 1];
  const range = maxVal - minVal;

  const getY = (val: number) => CHART_HEIGHT - (((val - minVal) / range) * CHART_HEIGHT);
  const getX = (index: number) => getPointFraction(index, view) * CHART_WIDTH;
  const isInView = (index: number) => {
    const fraction = getPointFraction(index, view);
    return fraction >= 0 && fraction <= 1;
  };
  const labelStride = getLabelStride(view.span);
  const labelFont = getLabelFontFamily(theme);
  const showSelection = selectedIndex !== null && isInView(selectedIndex);
  const selectedFraction = selectedIndex !== null ? getPointFraction(selectedIndex, view) : 0;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "12px", marginTop: "12px", width: "100%" }}>

      <div style={{ display: "flex", gap: "6px", width: "100%" }}>
        {/* Money axis */}
        <div aria-label="Amount axis" style={{ position: "relative", width: "40px", height: "120px", flexShrink: 0 }}>
          {ticks.map((tick) => (
            <span
              key={tick}
              style={{ position: "absolute", right: 0, top: `${(getY(tick) / CHART_HEIGHT) * 100}%`, transform: "translateY(-50%)", fontSize: "8px", color: tStyle.colors.secondary, fontWeight: "bold", fontFamily: labelFont, whiteSpace: "nowrap" }}
            >
              {formatMoneyTick(tick)}
            </span>
          ))}
        </div>

        <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: "4px" }}>
          <div
            ref={plotRef}
            aria-label="Chart plot: drag to scroll months, pinch to zoom, tap a point for its values"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerEnd}
            onPointerCancel={handlePointerEnd}
            onClick={(e) => e.stopPropagation()}
            style={{ height: "120px", position: "relative", touchAction: "pan-y", cursor: "grab" }}
          >
            <svg viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`} style={{ width: "100%", height: "100%", overflow: "visible" }} preserveAspectRatio="none">
              <defs>
                {/* Clips horizontally to the visible months while letting markers poke above/below the plot */}
                <clipPath id={clipId}>
                  <rect x="0" y={-20} width={CHART_WIDTH} height={CHART_HEIGHT + 40} />
                </clipPath>
              </defs>

              {/* Gridlines, with zero emphasised when the data crosses it */}
              {ticks.map((tick) => (
                <line key={tick} x1="0" y1={getY(tick)} x2={CHART_WIDTH} y2={getY(tick)} stroke={tStyle.colors.secondary} strokeWidth="1" strokeDasharray={tick === 0 && minVal < 0 ? "4 4" : undefined} opacity={tick === 0 && minVal < 0 ? 0.5 : 0.15} vectorEffect="non-scaling-stroke" />
              ))}

              {/* Target Dotted Line */}
              {validTarget !== undefined && (
                <g>
                  <line x1="0" y1={getY(validTarget)} x2={CHART_WIDTH} y2={getY(validTarget)} stroke={tStyle.colors.pos} strokeWidth="1.5" strokeDasharray="4 4" opacity={0.8} />
                  <text x={CHART_WIDTH - 2} y={getY(validTarget) - 4} fontSize="8" fill={tStyle.colors.pos} textAnchor="end" fontWeight="bold" fontFamily={labelFont}>
                    TARGET: £{validTarget.toFixed(2)}
                  </text>
                </g>
              )}

              <g clipPath={`url(#${clipId})`}>
                {showSelection && (
                  <line data-testid="selection-guide" x1={getX(selectedIndex)} y1="0" x2={getX(selectedIndex)} y2={CHART_HEIGHT} stroke={tStyle.colors.secondary} strokeWidth="1" strokeDasharray="2 3" opacity={0.6} vectorEffect="non-scaling-stroke" />
                )}

                {/* Lines; off-screen points are still drawn so segments run cleanly to the clip edge */}
                {data.datasets.map((dataset) => {
                  const points = dataset.data.map((val, index) => `${getX(index)},${getY(val)}`).join(' ');
                  return (
                    <g key={dataset.label}>
                      <polyline
                        points={points}
                        fill="none"
                        stroke={dataset.color}
                        strokeWidth={isNothingTheme(theme) ? "2" : "3"}
                        strokeLinejoin="round"
                        strokeLinecap="round"
                        style={{ filter: isLight ? `drop-shadow(0 4px 4px ${dataset.color}33)` : `drop-shadow(0 4px 6px ${dataset.color}66)` }}
                      />
                      {dataset.data.map((val, index) => (
                        <circle key={index} cx={getX(index)} cy={getY(val)} r={index === selectedIndex ? "5" : "3"} fill={index === selectedIndex ? dataset.color : tStyle.colors.modalBg} stroke={dataset.color} strokeWidth="2" />
                      ))}
                    </g>
                  );
                })}
              </g>
            </svg>

            {/* Tapped point readout; sits on the side of the point with more room */}
            {showSelection && (
              <div
                role="status"
                style={{
                  position: "absolute", top: "4px", pointerEvents: "none", zIndex: 1,
                  ...(selectedFraction < 0.5 ? { left: `calc(${selectedFraction * 100}% + 8px)` } : { right: `calc(${(1 - selectedFraction) * 100}% + 8px)` }),
                  padding: "6px 8px", borderRadius: "8px", backgroundColor: tStyle.colors.modalBg,
                  border: `1px solid ${tStyle.colors.secondary}55`, backdropFilter: "blur(8px)", WebkitBackdropFilter: "blur(8px)",
                  boxShadow: isLight ? "0 4px 12px rgba(0,0,0,0.12)" : "0 4px 12px rgba(0,0,0,0.5)",
                  fontFamily: labelFont, fontSize: "9px", whiteSpace: "nowrap", display: "flex", flexDirection: "column", gap: "3px"
                }}
              >
                <span style={{ color: tStyle.colors.primary, fontWeight: "bold" }}>{data.labels[selectedIndex].toUpperCase()}</span>
                {data.datasets.map((dataset) => (
                  <span key={dataset.label} style={{ display: "flex", alignItems: "center", gap: "5px", color: tStyle.colors.secondary }}>
                    <span style={{ width: "6px", height: "6px", borderRadius: "2px", backgroundColor: dataset.color }} />
                    {dataset.label}: <strong style={{ color: tStyle.colors.primary }}>{formatMoneyValue(dataset.data[selectedIndex] ?? 0)}</strong>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Month axis; each label sits under its point, thinned when zoomed out, always keeping the latest */}
          <div aria-label="Month axis" style={{ position: "relative", height: "12px", overflow: "hidden" }}>
            {data.labels.map((label, i) => (
              isInView(i) && (count - 1 - i) % labelStride === 0 && (
                <span key={i} style={{ position: "absolute", left: `${getPointFraction(i, view) * 100}%`, transform: "translateX(-50%)", fontSize: "8px", color: i === selectedIndex ? tStyle.colors.primary : tStyle.colors.secondary, fontWeight: "bold", fontFamily: labelFont, whiteSpace: "nowrap" }}>
                  {label}
                </span>
              )
            ))}
          </div>

          {/* Scroll position indicator, shown only when some months are off-screen */}
          {view.span < count && (
            <div aria-hidden="true" style={{ position: "relative", height: "2px", borderRadius: "1px", backgroundColor: `${tStyle.colors.secondary}33` }}>
              <div data-testid="viewport-thumb" style={{ position: "absolute", top: 0, bottom: 0, left: `${(view.start / count) * 100}%`, width: `${(view.span / count) * 100}%`, borderRadius: "1px", backgroundColor: tStyle.colors.secondary }} />
            </div>
          )}
        </div>
      </div>

      {/* LEGEND */}
      <div style={{ display: "flex", flexWrap: "wrap", gap: "12px", marginTop: "4px", justifyContent: "center" }}>
        {data.datasets.map((dataset) => (
          <div key={dataset.label} style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "9px", color: tStyle.colors.secondary, fontWeight: "bold", fontFamily: labelFont }}>
            <div style={{ width: "8px", height: "8px", borderRadius: "2px", backgroundColor: dataset.color }} />
            {dataset.label.toUpperCase()}
          </div>
        ))}
      </div>

    </div>
  );
};
