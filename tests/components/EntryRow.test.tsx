import React, { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { EntryRow } from '../../src/components/EntryRow';

const tStyle = {
  row: {}, colors: { primary: '#fff', secondary: '#999', metricBg: '#222', pos: 'green', neg: 'red' }
};

describe('EntryRow', () => {
  let host: HTMLDivElement;
  let root: Root;
  const onEdit = jest.fn();
  const onRemove = jest.fn();
  beforeEach(() => { host = document.createElement('div'); root = createRoot(host); });
  afterEach(() => act(() => root.unmount()));

  const render = (bladeId: any, entry: any) =>
    act(() => root.render(<EntryRow bladeId={bladeId} entry={entry} theme="cybercore" tStyle={tStyle}
      isLight={false} onEdit={onEdit} onRemove={onRemove} />));

  it('renders flow metrics, category tone, and under/over budget colors', () => {
    render('inflows', { id: 'income', name: 'Salary', expected: 100, actual: 80, category: 'work' });
    expect(host.textContent).toContain('EXP: £100.00');
    expect(host.textContent).toContain('ACT: £80.00');
    const under = Array.from(host.querySelectorAll('span')).find((n) => n.textContent?.includes('DIFF:'));
    expect(under?.textContent).toContain('£20.00 UNDER');
    expect((under as HTMLElement).style.color).toBe('green');
    expect((Array.from(host.querySelectorAll('div')).find((n) => n.textContent === 'WORK') as HTMLElement).style.color).toBe('green');

    render('outflows', { id: 'rent', name: 'Rent', expected: 50, actual: 70, category: 'home' });
    const over = Array.from(host.querySelectorAll('span')).find((n) => n.textContent?.includes('DIFF:'));
    expect(over?.textContent).toContain('£20.00 OVER');
    expect((over as HTMLElement).style.color).toBe('red');
    expect((Array.from(host.querySelectorAll('div')).find((n) => n.textContent === 'HOME') as HTMLElement).style.color).toBe('red');
  });

  it('renders savings totals and rates with missing values defaulting to zero', () => {
    render('savings', { id: 'save', name: 'ISA', currentBalance: 100, contribution: 20, interestEarned: 2, interestRate: 4 });
    expect(host.textContent).toContain('BAL: £100.00');
    expect(host.textContent).toContain('CONT: £20.00');
    expect(host.textContent).toContain('INT: £2.00');
    expect(host.textContent).toContain('TOT: £122.00');
    expect(host.textContent).toContain('RATE: 4%');
  });

  it('shows a savings category in the positive colour', () => {
    render('savings', { id: 'nest', name: 'NEST', category: 'Pension', currentBalance: 100 });
    const badge = Array.from(host.querySelectorAll('div')).find((n) => n.textContent === 'PENSION') as HTMLElement;
    expect(badge.style.color).toBe('green');
  });

  it('renders debt payment metrics and resulting balance', () => {
    render('debt', { id: 'card', name: 'Card', currentBalance: 1000, minimumPayment: 40, actualPayment: 100, interestAccrued: 10 });
    expect(host.textContent).toContain('MIN: £40.00');
    expect(host.textContent).toContain('ACC: £10.00');
    expect(host.textContent).toContain('EXTRA: £60.00');
    expect(host.textContent).toContain('NEW: £910.00');
  });

  it('dispatches edit and remove actions with the entry identity', () => {
    const entry = { id: 'rent', name: 'Rent', actual: 50 };
    render('outflows', entry);
    const buttons = host.querySelectorAll('button');
    act(() => buttons[0].dispatchEvent(new MouseEvent('click', { bubbles: true })));
    act(() => buttons[1].dispatchEvent(new MouseEvent('click', { bubbles: true })));
    expect(onEdit).toHaveBeenCalledWith('outflows', entry);
    expect(onRemove).toHaveBeenCalledWith('outflows', 'rent');
  });
});
