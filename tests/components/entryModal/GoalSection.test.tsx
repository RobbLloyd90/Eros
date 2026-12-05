import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { GoalSection } from '../../../src/components/entryModal/GoalSection';
import type { ModalState } from '../../../src/types';

const renderSection = (linkedSavings?: string[], savingsData: any[] = [{ id: 'a', name: 'ISA' }, { id: 'b', name: 'Cash' }]) => {
  const modal = { linkedSavings, targetAmount: '100', targetDate: '2027-01' } as ModalState;
  const setModal = jest.fn();
  const container = document.createElement('div');
  act(() => createRoot(container).render(<GoalSection modal={modal} setModal={setModal} savingsData={savingsData} theme="cybercore" isLight={false} tStyle={{ colors: { metricBg: '#111', secondary: '#aaa' } }} inputStyle={{}} labelStyle={{}} />));
  return { container, setModal };
};
const change = (element: HTMLInputElement, value: string) => act(() => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(element, value);
  element.dispatchEvent(new Event('change', { bubbles: true }));
});

describe('GoalSection', () => {
  it('safely renders missing links and toggles links without losing others', () => {
    const missing = renderSection(undefined);
    expect(missing.container.querySelectorAll('input[type=checkbox]')).toHaveLength(2);
    act(() => (missing.container.querySelector('input[type=checkbox]') as HTMLInputElement).click());
    const updater = missing.setModal.mock.calls[0][0];
    expect(updater({ linkedSavings: undefined })).toEqual(expect.objectContaining({ linkedSavings: ['a'] }));

    const linked = renderSection(['a', 'b']);
    act(() => (linked.container.querySelector('input[type=checkbox]') as HTMLInputElement).click());
    expect(linked.setModal.mock.calls[0][0]({ linkedSavings: ['a', 'b'] }).linkedSavings).toEqual(['b']);
  });

  it('shows empty state and wires amount and date fields', () => {
    expect(renderSection([], []).container.textContent).toContain('NO SAVINGS ENTRIES FOUND');
    const { container, setModal } = renderSection([]);
    change(container.querySelector('#goal-target-amount')!, '250');
    change(container.querySelector('#goal-target-date')!, '2028-04');
    expect(setModal).toHaveBeenNthCalledWith(1, expect.objectContaining({ targetAmount: '250' }));
    expect(setModal).toHaveBeenNthCalledWith(2, expect.objectContaining({ targetDate: '2028-04' }));
  });
});
