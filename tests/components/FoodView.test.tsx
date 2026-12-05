import React, { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { FoodView } from '../../src/components/FoodView';

let mockState: any;
const mockHandleDragEnd = jest.fn();
jest.mock('../../src/context/AppStateContext', () => ({ useAppState: () => mockState }));
jest.mock('../../src/hooks/useMonthPagination', () => ({
  useMonthPagination: () => ({ swipeDirection: 1, swipeVariants: {}, handleDragEnd: mockHandleDragEnd })
}));
jest.mock('framer-motion', () => ({
  motion: { div: ({ children, variants, custom, initial, animate, exit, transition, dragConstraints, dragElastic, ...props }: any) =>
    <div {...props}>{children}</div> }
}));

const food = (id: string, item: string, date: string) => ({
  id, item, date, category: 'Food', store: 'Shop', method: 'Debit/Cash', price: 5
});
const tStyle = { row: {}, colors: { primary: '#fff', secondary: '#999', pos: '#0f0', neg: '#f00', metricBg: '#222' } };

describe('FoodView', () => {
  let host: HTMLDivElement;
  let root: Root;
  const onEdit = jest.fn();
  const onRemove = jest.fn();
  beforeEach(() => {
    host = document.createElement('div'); root = createRoot(host);
    mockState = {
      activeFood: [food('old', 'Old', '2026-01-01'), food('new', 'New', '2026-02-01')],
      theme: 'cybercore', tStyle, isLight: false, openEditFood: onEdit, handleRemoveFood: onRemove,
      currentMonth: 2, currentYear: 2026, setCurrentMonth: jest.fn(), setCurrentYear: jest.fn(), activeMonthKey: '2026-02'
    };
  });
  afterEach(() => act(() => root.unmount()));

  it('sorts purchases newest-first without losing their details', () => {
    act(() => root.render(<FoodView />));
    expect(host.textContent!.indexOf('New')).toBeLessThan(host.textContent!.indexOf('Old'));
    expect(host.textContent).toContain('£5.00');
    expect(host.textContent).toContain('Debit/Cash');
  });

  it('renders the empty state and preserves vertical touch scrolling', () => {
    mockState.activeFood = [];
    act(() => root.render(<FoodView />));
    expect(host.textContent).toContain('NO FOOD ENTRIES THIS MONTH.');
    expect((host.firstElementChild as HTMLElement).style.touchAction).toBe('pan-y');
  });

  it('wires pagination and row edit/delete actions', () => {
    act(() => root.render(<FoodView />));
    const rootPropsNode = host.firstElementChild as HTMLElement;
    act(() => rootPropsNode.dispatchEvent(new Event('dragend', { bubbles: true })));
    expect(mockHandleDragEnd).toHaveBeenCalled();
    const buttons = host.querySelectorAll('button');
    act(() => buttons[0].dispatchEvent(new MouseEvent('click', { bubbles: true })));
    act(() => buttons[1].dispatchEvent(new MouseEvent('click', { bubbles: true })));
    expect(onEdit).toHaveBeenCalledWith(mockState.activeFood[0]);
    expect(onRemove).toHaveBeenCalledWith('new');
  });
});
