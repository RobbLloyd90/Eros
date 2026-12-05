import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { DeleteGoalModal } from '../../src/components/DeleteGoalModal';

const props = (isOpen = true) => ({
  modal: { isOpen, goalId: 'g1', goalName: 'House deposit' }, setModal: jest.fn(),
  theme: 'cybercore' as const, isLight: false,
  tStyle: { colors: { modalBg: '#111', primary: '#fff', secondary: '#aaa', metricBg: '#222', neg: '#f00' } },
  onRemoveFromHere: jest.fn(), onRemoveEverywhere: jest.fn()
});
const renderModal = (value = props()) => {
  const container = document.createElement('div');
  act(() => createRoot(container).render(<DeleteGoalModal {...value} />));
  return { container, value };
};
const clickText = (container: HTMLElement, text: string) => act(() => {
  Array.from(container.querySelectorAll('button')).find((b) => b.textContent?.includes(text))!.click();
});

describe('DeleteGoalModal', () => {
  it('is hidden when closed and names the goal when open', () => {
    expect(renderModal(props(false)).container.textContent).toBe('');
    expect(renderModal().container.textContent).toContain('"HOUSE DEPOSIT"');
  });

  it.each([
    ['STOP FROM THIS MONTH ONWARD', 'onRemoveFromHere', 'onRemoveEverywhere'],
    ['DELETE PERMANENTLY', 'onRemoveEverywhere', 'onRemoveFromHere']
  ] as const)('%s invokes only its callback and closes', (text, called, notCalled) => {
    const { container, value } = renderModal();
    clickText(container, text);
    expect(value[called]).toHaveBeenCalledTimes(1);
    expect(value[notCalled]).not.toHaveBeenCalled();
    expect(value.setModal).toHaveBeenCalledWith({ isOpen: false, goalId: '', goalName: '' });
  });

  it('CANCEL only closes', () => {
    const { container, value } = renderModal();
    clickText(container, 'CANCEL');
    expect(value.setModal).toHaveBeenCalledWith({ isOpen: false, goalId: '', goalName: '' });
    expect(value.onRemoveFromHere).not.toHaveBeenCalled();
  });
});
