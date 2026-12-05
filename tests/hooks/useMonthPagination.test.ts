import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { swipeVariants, useMonthPagination } from '../../src/hooks/useMonthPagination';

type HookResult = ReturnType<typeof useMonthPagination>;

describe('useMonthPagination', () => {
  let container: HTMLDivElement;
  let root: Root;
  let result: HookResult;
  let setMonth: jest.Mock;
  let setYear: jest.Mock;
  let onPaginate: jest.Mock;

  const render = (month = 6, year = 2026, callback: (() => void) | undefined = onPaginate) => {
    function Harness() {
      result = useMonthPagination(month, year, setMonth, setYear, callback);
      return null;
    }
    act(() => root.render(React.createElement(Harness)));
  };

  beforeEach(() => {
    container = document.createElement('div');
    root = createRoot(container);
    setMonth = jest.fn();
    setYear = jest.fn();
    onPaginate = jest.fn();
  });

  afterEach(() => act(() => root.unmount()));

  it.each([
    [6, 2026, 1, 7, 2026],
    [6, 2026, -1, 5, 2026],
    [12, 2026, 1, 1, 2027],
    [1, 2026, -1, 12, 2025]
  ])('paginates month %i/%i by %i', (month, year, direction, expectedMonth, expectedYear) => {
    render(month, year);
    act(() => result.paginateMonth(direction));
    expect(result.swipeDirection).toBe(direction);
    expect(setMonth).toHaveBeenCalledWith(expectedMonth);
    expect(setYear).toHaveBeenCalledWith(expectedYear);
    expect(onPaginate).toHaveBeenCalledTimes(1);
  });

  it('supports an omitted pagination callback', () => {
    render(3, 2026, undefined);
    expect(() => act(() => result.paginateMonth(1))).not.toThrow();
  });

  it.each([
    [-101, -100, 1],
    [101, 100, -1]
  ])('maps a qualifying drag (%i, %i) to direction %i', (offset, velocity, direction) => {
    render();
    act(() => result.handleDragEnd(null, { offset: { x: offset, y: 0 }, velocity: { x: velocity, y: 0 } } as never));
    expect(setMonth).toHaveBeenCalledWith(6 + direction);
    expect(result.swipeDirection).toBe(direction);
  });

  it.each([
    [100, 100],
    [-100, 100],
    [500, 10]
  ])('ignores a drag at or within the confidence threshold', (offset, velocity) => {
    render();
    act(() => result.handleDragEnd(null, { offset: { x: offset, y: 0 }, velocity: { x: velocity, y: 0 } } as never));
    expect(setMonth).not.toHaveBeenCalled();
    expect(setYear).not.toHaveBeenCalled();
  });

  it('exports complete directional animation variants', () => {
    expect(swipeVariants.enter(1)).toEqual({ x: 300, opacity: 0 });
    expect(swipeVariants.enter(-1)).toEqual({ x: -300, opacity: 0 });
    expect(swipeVariants.center).toEqual({ zIndex: 1, x: 0, opacity: 1 });
    expect(swipeVariants.exit(1)).toEqual({ zIndex: 0, x: -300, opacity: 0 });
    expect(swipeVariants.exit(-1)).toEqual({ zIndex: 0, x: 300, opacity: 0 });
  });
});
