import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { DeleteChartModal } from '../../src/components/DeleteChartModal';

const props = (isOpen = true) => ({
  modal: { isOpen, chartId: 'chart-1', chartTitle: 'Cash flow' },
  setModal: jest.fn(), theme: 'cybercore' as const,
  tStyle: { colors: { modalBg: '#111', primary: '#fff', secondary: '#aaa', metricBg: '#222', neg: '#f00' } },
  isLight: false, handleConfirm: jest.fn()
});
const renderModal = (value = props()) => {
  const container = document.createElement('div');
  act(() => createRoot(container).render(<DeleteChartModal {...value} />));
  return { container, value };
};
const button = (container: HTMLElement, text: string) =>
  Array.from(container.querySelectorAll('button')).find((b) => b.textContent === text)!;

describe('DeleteChartModal', () => {
  it('is hidden when closed and displays an upper-cased chart title when open', () => {
    expect(renderModal(props(false)).container.textContent).toBe('');
    expect(renderModal().container.textContent).toContain('"CASH FLOW"');
  });

  it('BACK closes without confirming while REMOVE confirms', () => {
    const { container, value } = renderModal();
    act(() => button(container, 'BACK').click());
    expect(value.setModal).toHaveBeenCalledWith({ isOpen: false, chartId: '', chartTitle: '' });
    expect(value.handleConfirm).not.toHaveBeenCalled();
    act(() => button(container, 'REMOVE').click());
    expect(value.handleConfirm).toHaveBeenCalledTimes(1);
  });
});
