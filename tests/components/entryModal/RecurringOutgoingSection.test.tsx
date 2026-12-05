import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { RecurringOutgoingSection } from '../../../src/components/entryModal/RecurringOutgoingSection';
import type { ModalState } from '../../../src/types';

const renderSection = (modal: ModalState) => {
  const setModal = jest.fn();
  const container = document.createElement('div');
  act(() => createRoot(container).render(
    <RecurringOutgoingSection modal={modal} setModal={setModal} isLight={false} tStyle={{ colors: { metricBg: '#111', primary: '#fff' } }} labelStyle={{}} />
  ));
  return { container, setModal, checkbox: container.querySelector('input[type="checkbox"]') as HTMLInputElement };
};

describe('RecurringOutgoingSection', () => {
  it('reflects the saved flag and toggles it on', () => {
    const { container, setModal, checkbox } = renderSection({ name: 'Rent', isRecurring: false } as ModalState);
    expect(container.textContent).toContain('REPEAT EVERY MONTH');
    expect(checkbox.checked).toBe(false);
    act(() => checkbox.click());
    expect(setModal).toHaveBeenCalledWith(expect.objectContaining({ name: 'Rent', isRecurring: true }));
  });

  it('toggles a recurring outgoing off', () => {
    const { setModal, checkbox } = renderSection({ name: 'Rent', isRecurring: true } as ModalState);
    expect(checkbox.checked).toBe(true);
    act(() => checkbox.click());
    expect(setModal).toHaveBeenCalledWith(expect.objectContaining({ isRecurring: false }));
  });
});
