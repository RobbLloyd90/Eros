import { MONTH_NAMES } from '../config';
import type { GlobalLedger, ChartDataPoint, LineChartData, ThemeType, ChartConfig, ChartSource, MonthlyLedger } from '../types';

const CHART_SOURCE_LABELS: Record<ChartSource, string> = {
  food: 'Food Budget (By Category)',
  outflows: 'Outgoings (By Item)',
  inflows: 'Incoming (By Source)',
  netWorth: 'Long-Term Tracking (Savings vs Debt)',
  savings_trend: 'Total Savings Over Time',
  debt_trend: 'Total Debt Over Time',
  inflows_trend: 'Total Incoming Over Time',
  outflows_trend: 'Total Outgoings Over Time',
  food_trend: 'Total Food Budget Over Time',
  goal_trend: 'Goal Progress'
};

// Charts no longer have a manually-typed title; this derives one from the selected data source.
export const getChartSourceLabel = (source: ChartSource): string => CHART_SOURCE_LABELS[source] || 'Chart';

const CHART_COLORS = ['#10b981', '#0ea5e9', '#a855f7', '#f43f5e', '#f97316', '#eab308', '#8b5cf6'];

const sliceColor = (theme: ThemeType, index: number) =>
  theme === 'nothing_glow' && index === 0 ? '#CEFF00' : theme === 'nothing_os' ? (index % 2 === 0 ? '#fff' : '#555') : CHART_COLORS[index % CHART_COLORS.length];

const toAmount = (value: unknown) => {
  const amount = Number(value);
  return Number.isFinite(amount) ? amount : 0;
};

/**
 * Totals per label for one month, ready for a pie or bar chart. Labels are grouped case-insensitively,
 * missing/invalid amounts count as 0, and only positive totals are kept, since a pie can't show a
 * refund or a zero slice.
 */
const buildPoints = (totals: Array<[string, number]>, theme: ThemeType): ChartDataPoint[] => {
  const grouped = new Map<string, { label: string; value: number }>();
  totals.forEach(([label, value]) => {
    const name = label.trim() || 'Other';
    const key = name.toLowerCase();
    const current = grouped.get(key) ?? { label: name, value: 0 };
    current.value += value;
    grouped.set(key, current);
  });
  const positive = [...grouped.values()]
    .map((point) => ({ ...point, value: Math.round(point.value * 100) / 100 }))
    .filter((point) => point.value > 0)
    .sort((a, b) => b.value - a.value);
  const total = positive.reduce((sum, point) => sum + point.value, 0);
  return positive.map((point, i) => ({ ...point, percentage: (point.value / total) * 100, color: sliceColor(theme, i) }));
};

/** Pie/bar data for the given month: food by category, outgoings by item (with the food total), incoming by source. */
export const getChartData = (source: string, activeMonthData: MonthlyLedger | undefined, theme: ThemeType): ChartDataPoint[] => {
  if (!activeMonthData) return [];
  const food = activeMonthData.food || [];

  if (source === 'food') {
    return buildPoints(food.map((f) => [f.category || 'Other', toAmount(f.price)]), theme);
  }

  if (source === 'outflows' || source === 'inflows') {
    const entries = activeMonthData.data?.[source] || [];
    const points: Array<[string, number]> = entries
      .filter((e) => !(source === 'outflows' && e.id === 'fluid-food'))
      .map((e) => [e.name || 'Other', toAmount(e.actual)]);
    // Match the dashboard's Outgoings total, which includes the month's food spending.
    if (source === 'outflows') {
      const foodTotal = food.reduce((sum, f) => sum + toAmount(f.price), 0);
      if (foodTotal > 0) points.push(['Food Budget', foodTotal]);
    }
    return buildPoints(points, theme);
  }
  return [];
};

export const getLineChartData = (chart: ChartConfig, ledger: GlobalLedger, theme: ThemeType, tStyle: any, isLight: boolean): LineChartData | null => {
  const validLineSources = ['netWorth', 'inflows_trend', 'outflows_trend', 'food_trend', 'savings_trend', 'debt_trend', 'goal_trend'];
  if (!validLineSources.includes(chart.source)) return null;

  const monthKeys = Object.keys(ledger).sort();
  if (monthKeys.length === 0) return null;

  const targetValue: number | undefined = undefined;

  // // --- BULLETPROOF GOAL PROGRESS ENGINE ---
  // if (chart.source === 'goal_trend') {
  //   let combinedTarget = 0;
  //   let earliestMonthIndex = monthKeys.length;
    
  //   // SAFETY: Fallback to empty array if undefined
  //   const targets = chart.targetIds || [];

  //   targets.forEach(goalId => {
  //     monthKeys.forEach((key, index) => {
  //       // SAFETY: Fallback for goals array
  //       if ((ledger[key].goals || []).some(g => g.id === goalId)) {
  //         if (index < earliestMonthIndex) earliestMonthIndex = index;
  //       }
  //     });
  //     for (let i = monthKeys.length - 1; i >= 0; i--) {
  //       const g = (ledger[monthKeys[i]].goals || []).find(x => x.id === goalId);
  //       if (g) {
  //         combinedTarget += Number(g.targetAmount || 0);
  //         // CRITICAL SAFETY: linkedSavings might be undefined on old goals
  //         (g.linkedSavings || []).forEach(s => combinedLinkedSavings.add(s));
  //         break;
  //       }
  //     }
  //   });
    
  //   targetValue = combinedTarget;
    
  //   // Truncate timeline to only show from when the earliest goal was created
  //   if (earliestMonthIndex < monthKeys.length) {
  //     monthKeys = monthKeys.slice(earliestMonthIndex);
  //   } else {
  //     // If no valid history was found, return an empty timeline
  //     monthKeys = [];
  //   }
  // }

  const labels: string[] = [];
  const data1: number[] = []; const data2: number[] = []; const data3: number[] = [];

  monthKeys.forEach(key => {
    const [y, m] = key.split('-');
    labels.push(`${MONTH_NAMES[parseInt(m) - 1]} '${y.slice(2)}`);
    const monthLedger = ledger[key];

    if (chart.source === 'netWorth' || chart.source === 'savings_trend' || chart.source === 'debt_trend') {
      let totalSav = 0; let totalDbt = 0;
      (monthLedger.data?.savings || []).forEach(s => totalSav += (s.currentBalance || 0) + (s.contribution || 0) + (s.interestEarned || 0));
      (monthLedger.data?.debt || []).forEach(d => {
        const accrued = d.interestAccrued !== undefined ? d.interestAccrued : ((d.currentBalance || 0) * ((d.interestRate || 0)/100) / 12);
        totalDbt += (d.currentBalance || 0) + accrued - (d.actualPayment || 0);
      });
      if (chart.source === 'netWorth') { data1.push(totalSav); data2.push(totalDbt); data3.push(totalSav - totalDbt); } 
      else if (chart.source === 'savings_trend') data1.push(totalSav);
      else if (chart.source === 'debt_trend') data1.push(totalDbt);
    } 
    else if (chart.source === 'inflows_trend') data1.push((monthLedger.data?.inflows || []).reduce((acc, curr) => acc + (curr.actual || 0), 0));
    else if (chart.source === 'outflows_trend') data1.push((monthLedger.data?.outflows || []).reduce((acc, curr) => acc + (curr.actual || 0), 0));
    else if (chart.source === 'food_trend') data1.push((monthLedger.food || []).reduce((acc, curr) => acc + curr.price, 0));
    
    // Goal linking is not active until the goal-history block above is enabled.
    else if (chart.source === 'goal_trend') data1.push(0);
  });

  if (chart.source === 'netWorth') return { labels, datasets: [{ label: "Total Savings", data: data1, color: tStyle.colors.pos }, { label: "Total Debt", data: data2, color: tStyle.colors.neg }, { label: "Net Worth", data: data3, color: theme === 'nothing_glow' ? '#CEFF00' : (isLight ? '#0f172a' : '#ffffff') }] };

  let label = "Trend"; let color = tStyle.colors.pos;
  if (chart.source === 'inflows_trend') { label = "Incoming Trend"; color = tStyle.colors.pos; }
  if (chart.source === 'outflows_trend') { label = "Outgoings Trend"; color = tStyle.colors.neg; }
  if (chart.source === 'food_trend') { label = "Food Budget Trend"; color = tStyle.colors.neg; }
  if (chart.source === 'savings_trend') { label = "Savings Growth"; color = tStyle.colors.pos; }
  if (chart.source === 'debt_trend') { label = "Debt Levels"; color = tStyle.colors.neg; }
  if (chart.source === 'goal_trend') { label = "Goal Progress"; color = tStyle.colors.pos; }

  return { labels, datasets: [{ label, data: data1, color }], targetValue };
};