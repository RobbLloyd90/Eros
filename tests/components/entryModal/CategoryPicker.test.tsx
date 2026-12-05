import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { CategoryPicker } from '../../../src/components/entryModal/CategoryPicker';
import type { ModalState } from '../../../src/types';

const modal = (overrides: Partial<ModalState> = {}) => ({
  bladeId: 'inflows', category: '', ...overrides
} as ModalState);

const renderPicker = (value: ModalState) => {
  const setModal = jest.fn();
  const container = document.createElement('div');
  const root = createRoot(container);
  act(() => root.render(<CategoryPicker modal={value} setModal={setModal} inputStyle={{}} labelStyle={{}} />));
  return { container, setModal };
};

const change = (element: Element, value: string) => act(() => {
  const prototype = element instanceof HTMLSelectElement
    ? HTMLSelectElement.prototype
    : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(prototype, 'value')!.set;
  setter!.call(element, value);
  element.dispatchEvent(new Event('change', { bubbles: true }));
});

describe('CategoryPicker', () => {
  afterEach(() => { document.body.innerHTML = ''; });

  it('uses the blade-specific presets and detects custom categories', () => {
    const inflow = renderPicker(modal({ category: 'Salary' })).container;
    expect(inflow.querySelector('input')).toBeNull();
    expect(inflow.textContent).toContain('Salary');
    expect(inflow.textContent).not.toContain('Housing');

    const outflow = renderPicker(modal({ bladeId: 'outflows', category: 'Vet bills' })).container;
    expect(outflow.textContent).toContain('Housing');
    expect((outflow.querySelector('input') as HTMLInputElement).value).toBe('Vet bills');
  });

  it('maps preset/custom selections and custom typing to category updates', () => {
    const value = modal({ bladeId: 'outflows', category: 'Vet bills' });
    const { container, setModal } = renderPicker(value);
    change(container.querySelector('select')!, 'Custom');
    expect(setModal).toHaveBeenLastCalledWith(expect.objectContaining({ category: '' }));
    change(container.querySelector('input')!, 'Insurance');
    expect(setModal).toHaveBeenLastCalledWith(expect.objectContaining({ category: 'Insurance' }));
  });
});
