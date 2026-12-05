import React, { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { GoalCard } from '../../src/components/GoalCard';

const tStyle = {
  row: {}, colors: { primary: '#fff', secondary: '#999', metricBg: '#222', pos: '#ceff00', neg: '#f00' }
};
const config = { color: '#0ff' };

describe('GoalCard', () => {
  let host: HTMLDivElement;
  let root: Root;
  const onEdit = jest.fn();
  const onRemove = jest.fn();
  beforeEach(() => { host = document.createElement('div'); root = createRoot(host); });
  afterEach(() => act(() => root.unmount()));

  const goal = { id: 'g', name: 'House', targetAmount: 200, targetDate: '2027-01', linkedSavings: ['a', 'b'] };
  const render = (goalValue: any = goal, theme: any = 'cybercore', isLight = false, savingsData: any[] = [
    { id: 'a', name: 'ISA', currentBalance: 50, contribution: 20, interestEarned: 5 },
    { id: 'b', name: 'Saver', currentBalance: 25 },
    { id: 'other', name: 'Other', currentBalance: 999 }
  ]) => act(() => root.render(<GoalCard goal={goalValue} config={config} savingsData={savingsData}
    theme={theme} tStyle={tStyle} isLight={isLight} onEdit={onEdit} onRemove={onRemove} />));

  it('sums only linked savings and reports progress and amount remaining', () => {
    render();
    expect(host.textContent).toContain('Saved: 50%');
    expect(host.textContent).toContain('Left: £100');
    expect(host.querySelector('div[style*="width: 50%"]')).not.toBeNull();
  });

  it('clamps overfunded, empty, and zero-target progress safely', () => {
    render(goal, 'cybercore', false, [{ id: 'a', name: 'A', currentBalance: 300 }]);
    expect(host.textContent).toContain('Saved: 100%');
    expect(host.textContent).toContain('Left: £0');
    expect(host.innerHTML).not.toContain('Infinity');

    render({ ...goal, targetAmount: 0, linkedSavings: [] });
    expect(host.textContent).toContain('Saved: 0%');
    expect(host.innerHTML).not.toContain('NaN');
  });

  it('uses dotted Nothing borders and glow/light accent overrides', () => {
    render(goal, 'nothing_os');
    expect((host.firstElementChild as HTMLElement).style.borderLeft).toContain('dotted');
    render(goal, 'nothing_glow');
    expect((host.firstElementChild as HTMLElement).style.borderLeft).toContain('rgb(206, 255, 0)');
    render(goal, 'nothing_glow', true);
    expect((host.firstElementChild as HTMLElement).style.borderLeft).toContain('rgb(0, 255, 255)');
  });

  it('calls edit and remove with the goal', () => {
    render();
    const buttons = host.querySelectorAll('button');
    act(() => buttons[0].dispatchEvent(new MouseEvent('click', { bubbles: true })));
    act(() => buttons[1].dispatchEvent(new MouseEvent('click', { bubbles: true })));
    expect(onEdit).toHaveBeenCalledWith(goal);
    expect(onRemove).toHaveBeenCalledWith(goal);
  });
});
