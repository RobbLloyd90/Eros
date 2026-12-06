import { getChartData, getChartSourceLabel, getLineChartData } from '../../src/utils/chartDataEngine';
import type { ChartConfig, ChartSource, GlobalLedger, ThemeType } from '../../src/types';

const tStyle = { colors: { pos: '#positive', neg: '#negative' } };
const chart = (source: ChartSource): ChartConfig => ({ id: source, title: '', type: 'line', source });
const line = (source: ChartSource, ledger: GlobalLedger, theme: ThemeType = 'cybercore', isLight = false) =>
  getLineChartData(chart(source), ledger, theme, tStyle, isLight);

const ledger: GlobalLedger = {
  '2026-02': {
    data: {
      inflows: [{ id: 'i2', name: 'Bonus', actual: 500 }],
      outflows: [{ id: 'o2', name: 'Rent', actual: 300 }],
      savings: [{ id: 's1', name: 'ISA', currentBalance: 1000, contribution: 100, interestEarned: 5 }],
      debt: [{ id: 'd1', name: 'Card', currentBalance: 600, interestRate: 12, actualPayment: 50 }]
    },
    goals: [],
    food: [{ id: 'f2', item: 'Tea', store: 'Shop', category: 'Drink', method: 'Debit/Cash', price: 4, date: '2026-02-01' }]
  },
  '2026-01': {
    data: {
      inflows: [{ id: 'i1', name: 'Salary', actual: 2000 }, { id: 'i0', name: 'Missing actual' }],
      outflows: [{ id: 'o1', name: 'Bills', actual: 750 }],
      savings: [{ id: 's1', name: 'ISA', currentBalance: 800, contribution: 100, interestEarned: 4 }],
      debt: [{ id: 'd1', name: 'Card', currentBalance: 500, interestAccrued: 7, actualPayment: 100 }]
    },
    goals: [],
    food: [{ id: 'f1', item: 'Meal', store: 'Shop', category: 'Food', method: 'Credit', price: 20, date: '2026-01-01' }]
  }
};

describe('getChartSourceLabel', () => {
  test.each([
    ['food', 'Food Budget (By Category)'],
    ['outflows', 'Outgoings (By Item)'],
    ['inflows', 'Incoming (By Source)'],
    ['netWorth', 'Long-Term Tracking (Savings vs Debt)'],
    ['savings_trend', 'Total Savings Over Time'],
    ['debt_trend', 'Total Debt Over Time'],
    ['inflows_trend', 'Total Incoming Over Time'],
    ['outflows_trend', 'Total Outgoings Over Time'],
    ['food_trend', 'Total Food Budget Over Time'],
    ['goal_trend', 'Goal Progress']
  ] as const)('labels %s', (source, expected) => expect(getChartSourceLabel(source)).toBe(expected));

  test('falls back for an unknown runtime value', () => {
    expect(getChartSourceLabel('unknown' as ChartSource)).toBe('Chart');
  });
});

describe('getChartData', () => {
  test('returns empty data for absent month or unsupported source', () => {
    expect(getChartData('food', null, 'cybercore')).toEqual([]);
    expect(getChartData('debt', { data: {} }, 'cybercore')).toEqual([]);
  });

  test('groups food categories, defaults to Other, calculates percentages, and sorts', () => {
    const result = getChartData('food', {
      food: [
        { category: 'Food', price: 10 },
        { category: 'Food', price: 15 },
        { category: '', price: 5 }
      ]
    }, 'cybercore');
    expect(result).toEqual([
      { label: 'Food', value: 25, percentage: 83.33333333333334, color: '#10b981' },
      { label: 'Other', value: 5, percentage: 16.666666666666664, color: '#0ea5e9' }
    ]);
  });

  test('drops zero slices and applies Nothing colors', () => {
    expect(getChartData('food', { food: [{ category: 'Food', price: 0 }] }, 'nothing_glow')).toEqual([]);
    expect(getChartData('food', { food: [{ category: 'Food', price: 4 }] }, 'nothing_glow')[0]).toMatchObject({ percentage: 100, color: '#CEFF00' });
    expect(getChartData('food', {
      food: [{ category: 'A', price: 1 }, { category: 'B', price: 2 }, { category: 'C', price: 3 }]
    }, 'nothing_os').map((point) => point.color)).toEqual(['#fff', '#555', '#fff']);
  });

  test.each(['inflows', 'outflows'])('maps and sorts %s entries', (source) => {
    const result = getChartData(source, {
      data: { [source]: [{ name: 'Small', actual: 20 }, { name: 'Large', actual: 80 }] }
    }, 'cybercore');
    expect(result.map(({ label, value, percentage }) => ({ label, value, percentage }))).toEqual([
      { label: 'Large', value: 80, percentage: 80 },
      { label: 'Small', value: 20, percentage: 20 }
    ]);
  });

  test('ignores missing, invalid, and negative amounts instead of breaking every slice', () => {
    const result = getChartData('outflows', {
      data: { outflows: [
        { name: 'Flat', actual: 600 },
        { name: 'Gym' },
        { name: 'Bad', actual: 'abc' },
        { name: 'Refund', actual: -40 },
        { name: 'Power', actual: 200 }
      ] }
    }, 'cybercore');
    expect(result.map(({ label, value, percentage }) => [label, value, percentage])).toEqual([['Flat', 600, 75], ['Power', 200, 25]]);
  });

  test('handles food prices stored as text and groups categories case-insensitively', () => {
    const result = getChartData('food', { food: [{ category: 'Coffee', price: '3.50' }, { category: 'coffee', price: 1.5 }, { price: 5 }] }, 'cybercore');
    expect(result.map(({ label, value }) => [label, value])).toEqual([['Coffee', 5], ['Other', 5]]);
  });

  test('combines repeated entry names into one slice', () => {
    const result = getChartData('inflows', { data: { inflows: [{ name: 'Pay', actual: 100 }, { name: 'pay ', actual: 50 }, { name: '', actual: 10 }] } }, 'cybercore');
    expect(result.map(({ label, value }) => [label, value])).toEqual([['Pay', 150], ['Other', 10]]);
  });

  test('adds the month\'s food spending to outgoings, like the dashboard total', () => {
    const month = {
      data: { outflows: [{ id: 'flat', name: 'Flat', actual: 600 }, { id: 'fluid-food', name: 'Food Budget', actual: 999 }] },
      food: [{ category: 'Food', price: 30 }, { category: 'Coffee', price: 10 }]
    };
    expect(getChartData('outflows', month, 'cybercore').map(({ label, value }) => [label, value])).toEqual([['Flat', 600], ['Food Budget', 40]]);
    expect(getChartData('inflows', { data: { inflows: [] }, food: month.food }, 'cybercore')).toEqual([]);
  });

  test('copes with a month that has no data or food lists', () => {
    expect(getChartData('outflows', {}, 'cybercore')).toEqual([]);
  });
});

describe('getLineChartData', () => {
  test('rejects non-line sources and empty ledgers', () => {
    expect(line('food', ledger)).toBeNull();
    expect(line('netWorth', {})).toBeNull();
  });

  test('sorts month labels and computes savings, debt, and net worth money math', () => {
    expect(line('netWorth', ledger)).toEqual({
      labels: ["JAN '26", "FEB '26"],
      datasets: [
        { label: 'Total Savings', data: [904, 1105], color: '#positive' },
        { label: 'Total Debt', data: [407, 556], color: '#negative' },
        { label: 'Net Worth', data: [497, 549], color: '#ffffff' }
      ]
    });
    expect(line('netWorth', ledger, 'nothing_glow', true)?.datasets[2].color).toBe('#CEFF00');
    expect(line('netWorth', ledger, 'cybercore', true)?.datasets[2].color).toBe('#0f172a');
  });

  test.each([
    ['savings_trend', 'Savings Growth', [904, 1105], '#positive'],
    ['debt_trend', 'Debt Levels', [407, 556], '#negative'],
    ['inflows_trend', 'Incoming Trend', [2000, 500], '#positive'],
    ['outflows_trend', 'Outgoings Trend', [750, 300], '#negative'],
    ['food_trend', 'Food Budget Trend', [20, 4], '#negative'],
    ['goal_trend', 'Goal Progress', [0, 0], '#positive']
  ] as const)('builds %s', (source, label, data, color) => {
    expect(line(source, ledger)).toEqual({
      labels: ["JAN '26", "FEB '26"],
      datasets: [{ label, data, color }],
      targetValue: undefined
    });
  });
});
