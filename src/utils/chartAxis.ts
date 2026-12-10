const niceStep = (rough: number) => {
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const fraction = rough / magnitude;
  return (fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 2.5 ? 2.5 : fraction <= 5 ? 5 : 10) * magnitude;
};

/** Evenly spaced, rounded axis values covering [min, max], lowest first. */
export const getMoneyTicks = (min: number, max: number, targetCount = 4): number[] => {
  let low = min;
  let high = max;
  if (low === high) {
    const pad = Math.abs(low) * 0.1 || 1;
    low -= pad;
    high += pad;
  }
  const step = niceStep((high - low) / (targetCount - 1));
  const start = Math.floor(low / step) * step;
  const end = Math.ceil(high / step) * step;
  const ticks: number[] = [];
  for (let value = start; value <= end + step / 2; value += step) ticks.push(Math.round(value * 100) / 100);
  return ticks;
};

/** Short axis label: £850, £1.2k, -£40. */
export const formatMoneyTick = (value: number): string => {
  const sign = value < 0 ? '-' : '';
  const abs = Math.abs(value);
  if (abs >= 1000) return `${sign}£${Number((abs / 1000).toFixed(1))}k`;
  return `${sign}£${Number(abs.toFixed(2))}`;
};

/** Full-precision amount for tooltips: £1,234.56, -£40.00. */
export const formatMoneyValue = (value: number): string => {
  const sign = value < 0 ? '-' : '';
  return `${sign}£${Math.abs(value).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};
