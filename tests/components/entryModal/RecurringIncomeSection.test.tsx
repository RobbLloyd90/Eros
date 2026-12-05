import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { RecurringIncomeSection } from '../../../src/components/entryModal/RecurringIncomeSection';
import type { ModalState } from '../../../src/types';

const base = { isRecurring: false, recurringFreq: undefined, fortnightStartWeek: undefined } as ModalState;
const renderSection = (modal: ModalState) => {
  const setModal = jest.fn();
  const container = document.createElement('div');
  act(() => createRoot(container).render(<RecurringIncomeSection modal={modal} setModal={setModal} theme="cybercore" isLight={false} tStyle={{ colors: { metricBg: '#111', primary: '#fff', secondary: '#aaa' } }} inputStyle={{}} labelStyle={{}} />));
  return { container, setModal };
};
const change = (element: Element, value: string) => act(() => {
  Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')!.set!.call(element, value);
  element.dispatchEvent(new Event('change', { bubbles: true }));
});

describe('RecurringIncomeSection', () => {
  it('hides configuration until recurring is enabled and supplies defaults', () => {
    const { container, setModal } = renderSection(base);
    expect(container.querySelector('select')).toBeNull();
    act(() => (container.querySelector('input') as HTMLInputElement).click());
    expect(setModal).toHaveBeenCalledWith(expect.objectContaining({
      isRecurring: true, recurringFreq: 'monthly_last_day', fortnightStartWeek: 1
    }));
  });

  it('offers every frequency and only shows cycle start for fortnightly', () => {
    const { container, setModal } = renderSection({ ...base, isRecurring: true, recurringFreq: 'fortnightly' });
    expect(Array.from(container.querySelectorAll('#recurring-freq option')).map((o) => o.getAttribute('value')))
      .toEqual(['weekly', 'fortnightly', 'monthly_last_friday', 'monthly_last_day']);
    expect(container.querySelector('#fortnight-start')).not.toBeNull();
    change(container.querySelector('#fortnight-start')!, '2');
    expect(setModal).toHaveBeenLastCalledWith(expect.objectContaining({ fortnightStartWeek: 2 }));
    change(container.querySelector('#recurring-freq')!, 'weekly');
    expect(setModal).toHaveBeenLastCalledWith(expect.objectContaining({ recurringFreq: 'weekly' }));
  });
});
