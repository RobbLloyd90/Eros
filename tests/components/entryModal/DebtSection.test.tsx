import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { DebtSection } from '../../../src/components/entryModal/DebtSection';
import type { ModalState } from '../../../src/types';

const renderSection = (overrides: Partial<ModalState> = {}) => {
  const modal = { currentBalance: '1000', minimumPayment: '20', actualPayment: '100', interestRate: '36.5', interestAccrued: '10', paymentDate: '2026-02-01', ...overrides } as ModalState;
  const setModal = jest.fn();
  const container = document.createElement('div');
  act(() => createRoot(container).render(<DebtSection modal={modal} setModal={setModal} tStyle={{ colors: { secondary: '#aaa' } }} inputStyle={{}} labelStyle={{}} />));
  return { container, setModal };
};
const change = (element: HTMLInputElement, value: string) => act(() => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(element, value);
  element.dispatchEvent(new Event('change', { bubbles: true }));
});

describe('DebtSection', () => {
  it('shows the remaining balance and keeps accrued interest read-only', () => {
    const { container } = renderSection();
    expect(container.textContent).toContain('£910.00');
    expect((container.querySelector('#debt-interest-accrued') as HTMLInputElement).disabled).toBe(true);
  });

  it('recalculates interest for balance, APR and elapsed payment dates', () => {
    const fallback = renderSection();
    change(fallback.container.querySelector('#debt-current-balance')!, '2000');
    expect(fallback.setModal).toHaveBeenLastCalledWith(expect.objectContaining({ currentBalance: '2000', interestAccrued: '60.00' }));
    change(fallback.container.querySelector('#debt-interest-rate')!, '0');
    expect(fallback.setModal).toHaveBeenLastCalledWith(expect.objectContaining({ interestRate: '0', interestAccrued: '0.00' }));

    const dated = renderSection({ previousPaymentDate: '2026-01-01' });
    change(dated.container.querySelector('#debt-payment-date')!, '2026-01-11');
    expect(dated.setModal).toHaveBeenLastCalledWith(expect.objectContaining({ paymentDate: '2026-01-11', interestAccrued: '10.00' }));
  });

  it('wires minimum and actual payments', () => {
    const { container, setModal } = renderSection();
    change(container.querySelector('#debt-min-payment')!, '25');
    change(container.querySelector('#debt-actual-payment')!, '125');
    expect(setModal).toHaveBeenNthCalledWith(1, expect.objectContaining({ minimumPayment: '25' }));
    expect(setModal).toHaveBeenNthCalledWith(2, expect.objectContaining({ actualPayment: '125' }));
  });
});
