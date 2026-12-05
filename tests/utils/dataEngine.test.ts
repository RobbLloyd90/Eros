import {
  FALLBACK_DEBT_ACCRUAL_DAYS,
  addOneMonthPreservingCadence,
  calculateDailyDebtInterest,
  calculateMonthlySavingsInterest,
  getDaysBetweenDates,
  getFortnightlyFridays,
  getFridaysOfMonth,
  getLastDayOfMonth,
  getLastWorkingDayOfMonth,
  getLastWorkingFridayOfMonth
} from '../../src/utils/dataEngine';

const dateString = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const dates = (values: Date[]) => values.map(dateString);

describe('dataEngine', () => {
  test.each([
    [2026, 8, 31],
    [2026, 4, 30],
    [2026, 2, 28],
    [2028, 2, 29]
  ])('gets the last day of %i-%i', (year, month, day) => {
    expect(getLastDayOfMonth(year, month).getDate()).toBe(day);
  });

  test('calculates monthly savings interest without rounding away money precision', () => {
    expect(calculateMonthlySavingsInterest(1234.56, 4.75)).toBeCloseTo(4.8868, 10);
    expect(calculateMonthlySavingsInterest(0, 4.75)).toBe(0);
    expect(calculateMonthlySavingsInterest(1234.56, 0)).toBe(0);
  });

  test('counts whole days and preserves direction', () => {
    expect(getDaysBetweenDates('2026-02-28', '2026-03-02')).toBe(2);
    expect(getDaysBetweenDates('2026-03-02', '2026-02-28')).toBe(-2);
    expect(getDaysBetweenDates('', '2026-03-02')).toBe(0);
    expect(getDaysBetweenDates('2026-03-02', '')).toBe(0);
    expect(FALLBACK_DEBT_ACCRUAL_DAYS).toBe(30);
  });

  test.each([
    ['2026-05-15', '2026-06-15'],
    ['2026-08-31', '2026-09-30'],
    ['2026-01-30', '2026-02-28'],
    ['2026-02-28', '2026-03-31'],
    ['2028-02-29', '2028-03-31'],
    ['2026-12-31', '2027-01-31']
  ])('advances %s one month while preserving cadence', (input, expected) => {
    expect(addOneMonthPreservingCadence(input)).toBe(expected);
  });

  test('calculates daily APR debt interest', () => {
    expect(calculateDailyDebtInterest(2500, 19.9, 31)).toBeCloseTo(42.2534246575, 10);
    expect(calculateDailyDebtInterest(2500, 19.9, 0)).toBe(0);
    expect(calculateDailyDebtInterest(0, 19.9, 31)).toBe(0);
  });

  test.each([
    [2026, 4, '2026-04-30'],
    [2026, 10, '2026-10-30'],
    [2026, 5, '2026-05-29']
  ])('gets the last working day for %i-%i', (year, month, expected) => {
    expect(dateString(getLastWorkingDayOfMonth(year, month))).toBe(expected);
  });

  test.each([
    [2026, 7, '2026-07-31'],
    [2026, 8, '2026-08-28']
  ])('gets the last Friday for %i-%i', (year, month, expected) => {
    expect(dateString(getLastWorkingFridayOfMonth(year, month))).toBe(expected);
  });

  test('lists every Friday, including month boundaries', () => {
    expect(dates(getFridaysOfMonth(2026, 5))).toEqual([
      '2026-05-01', '2026-05-08', '2026-05-15', '2026-05-22', '2026-05-29'
    ]);
    expect(dates(getFridaysOfMonth(2026, 7))).toEqual([
      '2026-07-03', '2026-07-10', '2026-07-17', '2026-07-24', '2026-07-31'
    ]);
  });

  test('selects alternating Friday schedules', () => {
    expect(dates(getFortnightlyFridays(2026, 5, 1))).toEqual([
      '2026-05-01', '2026-05-15', '2026-05-29'
    ]);
    expect(dates(getFortnightlyFridays(2026, 5, 2))).toEqual(['2026-05-08', '2026-05-22']);
    expect(dates(getFortnightlyFridays(2026, 4, 1))).toEqual(['2026-04-03', '2026-04-17']);
    expect(dates(getFortnightlyFridays(2026, 4, 2))).toEqual(['2026-04-10', '2026-04-24']);
  });
});
