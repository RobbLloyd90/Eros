import React from 'react';
import type { ThemeType, LineChartData } from '../../types';
import { getLabelFontFamily, isNothingTheme } from '../../utils/themeUtils';
import { formatMoneyTick, getMoneyTicks } from '../../utils/chartAxis';

interface CustomLineChartProps {
  data: LineChartData | null;
  theme: ThemeType;
  tStyle: any;
  isLight: boolean;
}

export const CustomLineChart: React.FC<CustomLineChartProps> = ({ data, theme, tStyle, isLight }) => {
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

  // The money axis runs from the lowest value (bottom) to the highest (top), rounded to tidy steps.
  const ticks = getMoneyTicks(Math.min(...allValues), Math.max(...allValues, validTarget ?? -Infinity));
  const minVal = ticks[0];
  const maxVal = ticks[ticks.length - 1];
  const range = maxVal - minVal;

  const chartHeight = 100;
  const chartWidth = 280;

  const getY = (val: number) => chartHeight - (((val - minVal) / range) * chartHeight);
  const getX = (index: number) => (index / (Math.max(data.labels.length - 1, 1))) * chartWidth;
  const labelEvery = Math.ceil(data.labels.length / 6);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "12px", marginTop: "12px", width: "100%" }}>

      <div style={{ display: "flex", gap: "6px", width: "100%" }}>
        {/* Money axis */}
        <div aria-label="Amount axis" style={{ position: "relative", width: "40px", height: "120px", flexShrink: 0 }}>
          {ticks.map((tick) => (
            <span
              key={tick}
              style={{ position: "absolute", right: 0, top: `${(getY(tick) / chartHeight) * 100}%`, transform: "translateY(-50%)", fontSize: "8px", color: tStyle.colors.secondary, fontWeight: "bold", fontFamily: getLabelFontFamily(theme), whiteSpace: "nowrap" }}
            >
              {formatMoneyTick(tick)}
            </span>
          ))}
        </div>

        <div style={{ flex: 1, height: "120px", position: "relative" }}>
          <svg viewBox={`0 0 ${chartWidth} ${chartHeight}`} style={{ width: "100%", height: "100%", overflow: "visible" }} preserveAspectRatio="none">

            {/* Gridlines, with zero emphasised when the data crosses it */}
            {ticks.map((tick) => (
              <line key={tick} x1="0" y1={getY(tick)} x2={chartWidth} y2={getY(tick)} stroke={tStyle.colors.secondary} strokeWidth="1" strokeDasharray={tick === 0 && minVal < 0 ? "4 4" : undefined} opacity={tick === 0 && minVal < 0 ? 0.5 : 0.15} vectorEffect="non-scaling-stroke" />
            ))}

            {/* Target Dotted Line */}
            {validTarget !== undefined && (
              <g>
                <line x1="0" y1={getY(validTarget)} x2={chartWidth} y2={getY(validTarget)} stroke={tStyle.colors.pos} strokeWidth="1.5" strokeDasharray="4 4" opacity={0.8} />
                <text x={chartWidth - 2} y={getY(validTarget) - 4} fontSize="8" fill={tStyle.colors.pos} textAnchor="end" fontWeight="bold" fontFamily={getLabelFontFamily(theme)}>
                  TARGET: £{validTarget.toFixed(2)}
                </text>
              </g>
            )}

            {/* Lines */}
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
                    <circle key={index} cx={getX(index)} cy={getY(val)} r="3" fill={tStyle.colors.modalBg} stroke={dataset.color} strokeWidth="2" />
                  ))}
                </g>
              );
            })}
          </svg>

          {/* Month axis; long histories show every few months so labels don't overlap */}
          <div style={{ display: "flex", justifyContent: "space-between", position: "absolute", bottom: "-15px", left: 0, right: 0 }}>
            {data.labels.map((label, i) => (
              <span key={i} style={{ fontSize: "8px", color: tStyle.colors.secondary, fontWeight: "bold", fontFamily: getLabelFontFamily(theme), visibility: i % labelEvery === 0 || i === data.labels.length - 1 ? "visible" : "hidden" }}>
                {label}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* LEGEND */}
      <div style={{ display: "flex", flexWrap: "wrap", gap: "12px", marginTop: "16px", justifyContent: "center" }}>
        {data.datasets.map((dataset) => (
          <div key={dataset.label} style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "9px", color: tStyle.colors.secondary, fontWeight: "bold", fontFamily: getLabelFontFamily(theme) }}>
            <div style={{ width: "8px", height: "8px", borderRadius: "2px", backgroundColor: dataset.color }} />
            {dataset.label.toUpperCase()}
          </div>
        ))}
      </div>

    </div>
  );
};