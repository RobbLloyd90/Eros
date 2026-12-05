import React, { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { Blade } from '../../src/components/Blade';

jest.mock('framer-motion', () => ({
  motion: {
    div: ({ children, animate, transition, initial, ...props }: any) =>
      <div {...props} style={{ ...props.style, ...animate }}>{children}</div>
  }
}));

const tStyle = {
  colors: { primary: '#fff', secondary: '#999', pos: '#0f0', neg: '#f00', metricBg: '#222' },
  bladeContainer: () => ({}), tabHandle: () => ({}), tabTitle: () => ({}), bladeContent: () => ({}), row: {}
};
const data = {
  inflows: [{ id: 'i', name: 'Pay', actual: 100 }],
  outflows: [
    { id: 'fixed', name: 'Rent', actual: 50, tag: 'fixed' as const },
    { id: 'fluid', name: 'Coffee', actual: 10, tag: 'fluid' as const }
  ],
  savings: [{ id: 's', name: 'ISA', currentBalance: 100, contribution: 20, interestEarned: 5 }],
  debt: [{ id: 'd', name: 'Card', currentBalance: 1200, interestRate: 12, actualPayment: 100 }]
};
const handlers = {
  onToggle: jest.fn(), openEditEntry: jest.fn(), handleRemoveEntry: jest.fn(),
  openEditGoal: jest.fn(), openDeleteGoal: jest.fn()
};

describe('Blade', () => {
  let host: HTMLDivElement;
  let root: Root;
  beforeEach(() => { host = document.createElement('div'); root = createRoot(host); });
  afterEach(() => act(() => root.unmount()));

  const render = (id: string, isActive = true, extra: any = {}) => act(() => root.render(
    <Blade config={{ id, title: id.toUpperCase(), color: '#0ff' }} index={1} isActive={isActive}
      topPosition={65} bladeHeight="300px" data={data} goals={[]} theme="cybercore"
      tStyle={tStyle} isLight={false} {...handlers} {...extra} />
  ));

  it.each([
    ['inflows', '£100.00'],
    ['outflows', '£60.00'],
    ['savings', '£125.00'],
    ['debt', '£1112.00']
  ])('calculates the %s total', (id, total) => {
    render(id, false);
    expect(host.textContent).toContain(total);
  });

  it('renders fixed and fluid outflows in separate sections and wires row actions', () => {
    render('outflows');
    expect(host.textContent).toContain('Rent');
    expect(host.textContent).toContain('FLUID OUTGOINGS');
    expect(host.textContent).toContain('Coffee');
    const buttons = host.querySelectorAll('button');
    act(() => buttons[0].dispatchEvent(new MouseEvent('click', { bubbles: true })));
    act(() => buttons[1].dispatchEvent(new MouseEvent('click', { bubbles: true })));
    expect(handlers.openEditEntry).toHaveBeenCalledWith('outflows', data.outflows[0]);
    expect(handlers.handleRemoveEntry).toHaveBeenCalledWith('outflows', 'fixed');
  });

  it('toggles from the header and applies animated position and height', () => {
    render('inflows');
    const outer = host.firstElementChild as HTMLElement;
    expect(outer.style.top).toBe('65px');
    expect(outer.style.height).toBe('300px');
    act(() => (outer.firstElementChild as HTMLElement).dispatchEvent(new MouseEvent('click', { bubbles: true })));
    expect(handlers.onToggle).toHaveBeenCalledTimes(1);
  });

  it('renders goals and forwards their edit/remove actions', () => {
    const goal = { id: 'g', name: 'House', targetAmount: 100, targetDate: '2027-01', linkedSavings: ['s'] };
    render('goals', true, { goals: [goal] });
    expect(host.textContent).toContain('House');
    const buttons = host.querySelectorAll('button');
    act(() => buttons[0].dispatchEvent(new MouseEvent('click', { bubbles: true })));
    act(() => buttons[1].dispatchEvent(new MouseEvent('click', { bubbles: true })));
    expect(handlers.openEditGoal).toHaveBeenCalledWith(goal);
    expect(handlers.openDeleteGoal).toHaveBeenCalledWith(goal);
  });
});
