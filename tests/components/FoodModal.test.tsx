import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { FoodModal } from '../../src/components/FoodModal';
import type { FoodModalState } from '../../src/types';

const base: FoodModalState = { isOpen: true, mode: 'add', id: null, category: '', store: '', item: '', method: 'Debit/Cash', price: '', date: '2026-12-05' };
const renderModal = (modal: FoodModalState = base) => {
  const setModal = jest.fn(), handleSave = jest.fn();
  const container = document.createElement('div');
  act(() => createRoot(container).render(<FoodModal modal={modal} setModal={setModal} theme="cybercore" isLight={false} tStyle={{ colors: { modalBg: '#111', primary: '#fff', secondary: '#aaa' } }} handleSave={handleSave} />));
  return { container, setModal, handleSave };
};
const change = (element: HTMLInputElement | HTMLSelectElement, value: string) => act(() => {
  const proto = element instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(element, value);
  element.dispatchEvent(new Event('change', { bubbles: true }));
});

describe('FoodModal', () => {
  it('detects existing custom categories and updates custom text', () => {
    const modal = { ...base, mode: 'edit' as const, category: 'Brunch', store: 'Cafe', item: 'Toast', method: 'Credit' as const, price: '9.25', date: '2026-11-02' };
    const { container, setModal } = renderModal(modal);
    expect((container.querySelector('#food-category') as HTMLSelectElement).value).toBe('Custom');
    const custom = container.querySelector('[placeholder="Type custom category..."]') as HTMLInputElement;
    expect(custom.value).toBe('Brunch');
    change(custom, 'Lunch');
    expect(setModal).toHaveBeenCalledWith(expect.objectContaining({ category: 'Lunch' }));
    expect((container.querySelector('#food-store') as HTMLInputElement).value).toBe('Cafe');
    expect((container.querySelector('#food-price') as HTMLInputElement).value).toBe('9.25');
  });

  it('maps preset and Custom category selections', () => {
    const preset = renderModal();
    change(preset.container.querySelector('#food-category')!, 'Coffee');
    expect(preset.setModal).toHaveBeenLastCalledWith(expect.objectContaining({ category: 'Coffee' }));
    change(preset.container.querySelector('#food-category')!, 'Custom');
    expect(preset.setModal).toHaveBeenLastCalledWith(expect.objectContaining({ category: '' }));
  });

  it('wires fields, save, and close callbacks without transforming values locally', () => {
    const { container, setModal, handleSave } = renderModal();
    change(container.querySelector('#food-store')!, 'Market');
    change(container.querySelector('#food-item')!, 'Groceries');
    change(container.querySelector('#food-method')!, 'Credit');
    change(container.querySelector('#food-price')!, '14.50');
    change(container.querySelector('#food-date')!, '2026-12-01');
    expect(setModal).toHaveBeenCalledWith(expect.objectContaining({ store: 'Market' }));
    expect(setModal).toHaveBeenCalledWith(expect.objectContaining({ item: 'Groceries' }));
    expect(setModal).toHaveBeenCalledWith(expect.objectContaining({ method: 'Credit' }));
    expect(setModal).toHaveBeenCalledWith(expect.objectContaining({ price: '14.50' }));
    expect(setModal).toHaveBeenCalledWith(expect.objectContaining({ date: '2026-12-01' }));
    act(() => Array.from(container.querySelectorAll('button')).find((b) => b.textContent === 'SAVE ENTRY')!.click());
    expect(handleSave).toHaveBeenCalledTimes(1);
    act(() => (container.querySelectorAll('button')[0] as HTMLButtonElement).click());
    expect(typeof setModal.mock.calls.at(-1)?.[0]).toBe('function');
    expect(setModal.mock.calls.at(-1)?.[0](base)).toEqual(expect.objectContaining({ isOpen: false }));
  });
});
