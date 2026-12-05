import React, { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { MonthLedger } from '../../src/components/MonthLedger';
import { TAB_HEIGHT } from '../../src/config';

let mockState: any;
let mockPaginateCallback: (() => void) | undefined;
const mockHandleDragEnd = jest.fn(() => mockPaginateCallback?.());
const mockBlade = jest.fn(({ config, isActive, topPosition, bladeHeight, onToggle }: any) =>
  <button data-id={config.id} data-active={isActive} data-top={topPosition} data-height={bladeHeight} onClick={onToggle}>{config.title}</button>);
jest.mock('../../src/context/AppStateContext', () => ({ useAppState: () => mockState }));
jest.mock('../../src/hooks/useMonthPagination', () => ({
  useMonthPagination: (_m: any, _y: any, _sm: any, _sy: any, callback: any) => {
    mockPaginateCallback = callback;
    return { swipeDirection: 1, swipeVariants: {}, handleDragEnd: mockHandleDragEnd };
  }
}));
jest.mock('../../src/components/Blade', () => ({ Blade: (props: any) => mockBlade(props) }));
jest.mock('framer-motion', () => ({
  motion: { div: ({ children, variants, custom, initial, animate, exit, transition, dragConstraints, dragElastic, ...props }: any) =>
    <div {...props}>{children}</div> }
}));

describe('MonthLedger', () => {
  let host: HTMLDivElement;
  let root: Root;
  beforeEach(() => {
    host = document.createElement('div'); root = createRoot(host);
    mockState = {
      currentMonth: 1, currentYear: 2026, setCurrentMonth: jest.fn(), setCurrentYear: jest.fn(),
      activeMonthKey: '2026-01', activeData: { inflows: [], outflows: [], savings: [], debt: [] }, activeGoals: [],
      theme: 'cybercore', tStyle: {}, isLight: false, openEditEntry: jest.fn(), handleRemoveEntry: jest.fn(),
      openEditGoal: jest.fn(), openDeleteGoal: jest.fn()
    };
  });
  afterEach(() => act(() => root.unmount()));

  it('renders every configured blade with the initial stacking geometry', () => {
    act(() => root.render(<MonthLedger />));
    const blades = host.querySelectorAll('button[data-id]');
    expect(blades).toHaveLength(5);
    expect(blades[0].getAttribute('data-active')).toBe('true');
    expect(blades[0].getAttribute('data-top')).toBe('0');
    expect(blades[0].getAttribute('data-height')).toBe(`calc(100% - ${4 * TAB_HEIGHT}px)`);
    expect(blades[4].getAttribute('data-top')).toBe(`calc(100% - ${TAB_HEIGHT}px)`);
  });

  it('recomputes blades above, at, and below a newly active blade', () => {
    act(() => root.render(<MonthLedger />));
    act(() => (host.querySelector('[data-id="goals"]') as HTMLElement).dispatchEvent(new MouseEvent('click', { bubbles: true })));
    const blades = host.querySelectorAll('button[data-id]');
    expect(blades[2].getAttribute('data-top')).toBe(String(2 * TAB_HEIGHT));
    expect(blades[3].getAttribute('data-active')).toBe('true');
    expect(blades[4].getAttribute('data-top')).toBe(`calc(100% - ${TAB_HEIGHT}px)`);
  });

  it('resets the active blade when month pagination completes', () => {
    act(() => root.render(<MonthLedger />));
    act(() => (host.querySelector('[data-id="debt"]') as HTMLElement).click());
    expect(host.querySelector('[data-id="debt"]')?.getAttribute('data-active')).toBe('true');
    act(() => (host.firstElementChild as HTMLElement).dispatchEvent(new Event('dragend', { bubbles: true })));
    expect(mockHandleDragEnd).toHaveBeenCalled();
    expect(host.querySelector('[data-id="inflows"]')?.getAttribute('data-active')).toBe('true');
  });
});
