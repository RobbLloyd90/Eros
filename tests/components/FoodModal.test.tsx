import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { FoodModal } from '../../src/components/FoodModal';
import type { FoodModalState } from '../../src/types';
import { useCustomCategories } from '../../src/hooks/useCustomCategories';

jest.mock('../../src/hooks/useCustomCategories', () => ({ useCustomCategories: jest.fn() }));

const base: FoodModalState = { isOpen: true, mode: 'add', id: null, category: '', store: '', item: '', method: 'Debit/Cash', price: '', date: '2026-12-05' };
const renderModal = (modal: FoodModalState = base, customCategories: string[] = ['Brunch']) => {
  const setModal = jest.fn(), handleSave = jest.fn(), onAddCategory = jest.fn(), onRemoveCategory = jest.fn();
  (useCustomCategories as jest.Mock).mockReturnValue({
    presets: ['Food', 'Drink', 'Alcohol', 'Coffee', 'Snack'], categories: customCategories,
    addCategory: onAddCategory, removeCategory: onRemoveCategory
  });
  const container = document.createElement('div');
  act(() => createRoot(container).render(
    <FoodModal
      modal={modal} setModal={setModal} theme="cybercore" isLight={false}
      tStyle={{ colors: { modalBg: '#111', primary: '#fff', secondary: '#aaa', metricBg: '#222', pos: '#0f0', neg: '#f00' } }}
      handleSave={handleSave}
    />
  ));
  return { container, setModal, handleSave, onAddCategory, onRemoveCategory };
};
const clickButton = (container: HTMLElement, text: string) =>
  act(() => Array.from(container.querySelectorAll('button')).find((b) => b.textContent?.trim() === text)!.click());
const applyLastUpdate = (setModal: jest.Mock, prev: FoodModalState = base) => setModal.mock.calls.at(-1)?.[0](prev);
const change = (element: HTMLInputElement | HTMLSelectElement, value: string) => act(() => {
  const proto = element instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(element, value);
  element.dispatchEvent(new Event('change', { bubbles: true }));
});

describe('FoodModal', () => {
  it('uses the food category scope', () => {
    renderModal();
    expect(useCustomCategories).toHaveBeenLastCalledWith('food');
  });

  it('shows an existing custom category on edit and lists presets plus saved categories', () => {
    const modal = { ...base, mode: 'edit' as const, category: 'Brunch', store: 'Cafe', price: '9.25' };
    const { container } = renderModal(modal);
    const trigger = container.querySelector('#food-category') as HTMLButtonElement;
    expect(trigger.textContent).toContain('Brunch');
    act(() => trigger.click());
    expect(Array.from(container.querySelectorAll('[role="option"]')).map((o) => o.textContent))
      .toEqual(['Food', 'Drink', 'Alcohol', 'Coffee', 'Snack', 'Brunch']);
    expect((container.querySelector('#food-store') as HTMLInputElement).value).toBe('Cafe');
  });

  it('creates, saves, and selects a new category from Add New Category', () => {
    const { container, setModal, onAddCategory } = renderModal();
    act(() => (container.querySelector('#food-category') as HTMLButtonElement).click());
    clickButton(container, 'Add New Category...');
    const input = container.querySelector('input[aria-label="New category name"]') as HTMLInputElement;
    expect(input).not.toBeNull();
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, 'Takeaway');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    clickButton(container, 'ADD');
    expect(onAddCategory).toHaveBeenCalledWith('Takeaway');
    expect(applyLastUpdate(setModal)).toEqual(expect.objectContaining({ category: 'Takeaway' }));
  });

  it('selects a preset and removes a custom category without changing the selection', () => {
    const { container, setModal, onRemoveCategory } = renderModal({ ...base, category: 'Brunch' });
    act(() => (container.querySelector('#food-category') as HTMLButtonElement).click());
    act(() => (container.querySelector('[aria-label="Remove Brunch category"]') as HTMLButtonElement).click());
    expect(onRemoveCategory).toHaveBeenCalledWith('Brunch');
    expect(setModal).not.toHaveBeenCalled();
    clickButton(container, 'Coffee');
    expect(applyLastUpdate(setModal)).toEqual(expect.objectContaining({ category: 'Coffee' }));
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
