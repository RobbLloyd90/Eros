import { formatMoneyTick, getMoneyTicks } from '../../src/utils/chartAxis';

describe('getMoneyTicks', () => {
  it.each([
    [600, 652.5, [600, 620, 640, 660]],
    [0, 95, [0, 50, 100]],
    [-1200, 2500, [-2000, 0, 2000, 4000]],
    [12, 18.4, [10, 12.5, 15, 17.5, 20]],
    [0.2, 0.9, [0, 0.25, 0.5, 0.75, 1]]
  ])('covers %p to %p with tidy steps', (min, max, expected) => {
    expect(getMoneyTicks(min, max)).toEqual(expected);
  });

  it('pads a flat line so it sits mid-axis', () => {
    expect(getMoneyTicks(500, 500)).toEqual([450, 500, 550]);
    expect(getMoneyTicks(0, 0)).toEqual([-1, 0, 1]);
  });
});

describe('formatMoneyTick', () => {
  it.each([
    [0, '£0'],
    [850, '£850'],
    [12.5, '£12.5'],
    [1000, '£1k'],
    [1250, '£1.3k'],
    [-40, '-£40'],
    [-2000, '-£2k']
  ])('formats %p as %p', (value, expected) => {
    expect(formatMoneyTick(value)).toBe(expected);
  });
});
