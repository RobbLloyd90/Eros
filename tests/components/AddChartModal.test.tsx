import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { AddChartModal } from '../../src/components/AddChartModal';
import type { ChartModalState } from '../../src/types';

const base: ChartModalState = { isOpen: true, mode: 'add', id: null, title: '', type: 'pie', source: 'outflows', targetIds: [] };
const renderModal = (modal: ChartModalState = base, goals: any[] = []) => {
  const setModal = jest.fn(), handleSave = jest.fn();
  const container = document.createElement('div');
  act(() => createRoot(container).render(<AddChartModal modal={modal} setModal={setModal} theme="cybercore" isLight={false} tStyle={{ colors: { modalBg: '#111', primary: '#fff', secondary: '#aaa', metricBg: '#222' } }} goals={goals} handleSave={handleSave} />));
  return { container, setModal, handleSave };
};
const select = (element: HTMLSelectElement, value: string) => act(() => {
  Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')!.set!.call(element, value);
  element.dispatchEvent(new Event('change', { bubbles: true }));
});

describe('AddChartModal', () => {
  it('resets source according to chart type and renders matching source options', () => {
    const { container, setModal } = renderModal();
    select(container.querySelectorAll('select')[0], 'line');
    expect(setModal).toHaveBeenLastCalledWith(expect.objectContaining({ type: 'line', source: 'netWorth' }));

    const line = renderModal({ ...base, type: 'line', source: 'netWorth' });
    expect(line.container.textContent).toContain('Total Savings Over Time');
    select(line.container.querySelectorAll('select')[1], 'debt_trend');
    expect(line.setModal).toHaveBeenLastCalledWith(expect.objectContaining({ source: 'debt_trend' }));
    select(line.container.querySelectorAll('select')[0], 'bar');
    expect(line.setModal).toHaveBeenLastCalledWith(expect.objectContaining({ type: 'bar', source: 'outflows' }));
  });

  it('shows goal choices only for goal trends and safely formats malformed amounts', () => {
    expect(renderModal().container.querySelectorAll('input[type=checkbox]')).toHaveLength(0);
    const modal = { ...base, type: 'line' as const, source: 'goal_trend' as const, targetIds: ['g1'] };
    const { container, setModal } = renderModal(modal, [
      { id: 'g1', name: '', targetAmount: undefined },
      { id: 'g2', name: 'Holiday', targetAmount: Number.NaN }
    ]);
    expect(container.textContent).toContain('Unnamed Goal (£0.00)');
    expect(container.textContent).toContain('Holiday (£0.00)');
    const checks = container.querySelectorAll('input[type=checkbox]');
    expect((checks[0] as HTMLInputElement).checked).toBe(true);
    act(() => (checks[0] as HTMLInputElement).click());
    expect(setModal.mock.calls[0][0]({ targetIds: ['g1'] }).targetIds).toEqual([]);
    act(() => (checks[1] as HTMLInputElement).click());
    expect(setModal.mock.calls[1][0]({ targetIds: ['g1'] }).targetIds).toEqual(['g1', 'g2']);
  });

  it('invokes save and closes through the state updater', () => {
    const { container, setModal, handleSave } = renderModal();
    act(() => Array.from(container.querySelectorAll('button')).find((b) => b.textContent === 'ADD TO DASHBOARD')!.click());
    expect(handleSave).toHaveBeenCalledTimes(1);
    act(() => (container.querySelector('button') as HTMLButtonElement).click());
    expect(setModal.mock.calls.at(-1)?.[0](base)).toEqual(expect.objectContaining({ isOpen: false }));
  });
});
