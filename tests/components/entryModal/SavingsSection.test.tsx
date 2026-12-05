import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { SavingsSection } from '../../../src/components/entryModal/SavingsSection';
import type { ModalState } from '../../../src/types';

const renderSection = (overrides: Partial<ModalState> = {}) => {
  const modal = { currentBalance: '1200', contribution: '50', interestRate: '12', interestEarned: '2', isFixedInterestRate: false, isRecurringContribution: false, ...overrides } as ModalState;
  const setModal = jest.fn();
  const container = document.createElement('div');
  act(() => createRoot(container).render(<SavingsSection modal={modal} setModal={setModal} isLight={false} tStyle={{ colors: { metricBg: '#111', primary: '#fff' } }} inputStyle={{}} labelStyle={{}} />));
  return { container, setModal };
};
const change = (element: HTMLInputElement, value: string) => act(() => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(element, value);
  element.dispatchEvent(new Event('change', { bubbles: true }));
});

describe('SavingsSection', () => {
  it('toggles fixed interest, calculates monthly interest, and controls manual editing', () => {
    const { container, setModal } = renderSection();
    const checks = container.querySelectorAll('input[type=checkbox]');
    act(() => (checks[1] as HTMLInputElement).click());
    expect(setModal).toHaveBeenLastCalledWith(expect.objectContaining({ isFixedInterestRate: true, interestEarned: '12.00' }));
    expect((container.querySelector('#savings-interest-earned') as HTMLInputElement).disabled).toBe(false);

    const fixed = renderSection({ isFixedInterestRate: true });
    expect((fixed.container.querySelector('#savings-interest-earned') as HTMLInputElement).disabled).toBe(true);
    change(fixed.container.querySelector('#savings-current-balance')!, '2400');
    expect(fixed.setModal).toHaveBeenLastCalledWith(expect.objectContaining({ currentBalance: '2400', interestEarned: '24.00' }));
    change(fixed.container.querySelector('#savings-interest-rate')!, '6');
    expect(fixed.setModal).toHaveBeenLastCalledWith(expect.objectContaining({ interestRate: '6', interestEarned: '6.00' }));
  });

  it('wires contribution, recurring contribution, and manual interest', () => {
    const { container, setModal } = renderSection();
    change(container.querySelector('#savings-contribution')!, '75');
    act(() => (container.querySelector('input[type=checkbox]') as HTMLInputElement).click());
    change(container.querySelector('#savings-interest-earned')!, '3.50');
    expect(setModal).toHaveBeenNthCalledWith(1, expect.objectContaining({ contribution: '75' }));
    expect(setModal).toHaveBeenNthCalledWith(2, expect.objectContaining({ isRecurringContribution: true }));
    expect(setModal).toHaveBeenNthCalledWith(3, expect.objectContaining({ interestEarned: '3.50' }));
  });
});
