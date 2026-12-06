import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { CategoryPicker } from '../../../src/components/entryModal/CategoryPicker';
import { useCustomCategories } from '../../../src/hooks/useCustomCategories';
import type { ModalState } from '../../../src/types';

jest.mock('../../../src/hooks/useCustomCategories', () => ({ useCustomCategories: jest.fn() }));

const mockUseCustomCategories = useCustomCategories as jest.Mock;
const addCategory = jest.fn();
const removeCategory = jest.fn();
const tStyle = { colors: { primary: '#fff', secondary: '#aaa', metricBg: '#111', pos: '#0f0', neg: '#f00' } };

const renderPicker = (modal: Partial<ModalState>) => {
  const setModal = jest.fn();
  const container = document.createElement('div');
  act(() => createRoot(container).render(
    <CategoryPicker modal={{ bladeId: 'inflows', category: '', ...modal } as ModalState} setModal={setModal} inputStyle={{}} labelStyle={{}} tStyle={tStyle} />
  ));
  return { container, setModal };
};
const open = (container: HTMLElement) => act(() => (container.querySelector('#entry-category') as HTMLButtonElement).click());
const options = (container: HTMLElement) => Array.from(container.querySelectorAll('[role="option"]')).map((o) => o.textContent);

describe('CategoryPicker', () => {
  beforeEach(() => {
    mockUseCustomCategories.mockImplementation((scope: string) => ({
      presets: { inflows: ['Salary'], outflows: ['Housing'], savings: ['Pension'] }[scope],
      categories: { inflows: ['Rental'], outflows: ['Vet'], savings: ['Crypto'] }[scope],
      addCategory,
      removeCategory
    }));
  });

  it.each([
    ['inflows', ['Salary', 'Rental']],
    ['outflows', ['Housing', 'Vet']],
    ['savings', ['Pension', 'Crypto']]
  ] as const)('loads the %s presets and saved categories', (bladeId, expected) => {
    const { container } = renderPicker({ bladeId });
    expect(mockUseCustomCategories).toHaveBeenLastCalledWith(bladeId);
    open(container);
    expect(options(container)).toEqual(expected);
  });

  it('selects a category into the entry and keeps unknown legacy categories visible', () => {
    const { container, setModal } = renderPicker({ bladeId: 'outflows', category: 'Old custom' });
    expect((container.querySelector('#entry-category') as HTMLElement).textContent).toContain('Old custom');
    open(container);
    act(() => (container.querySelector('[role="option"] button') as HTMLButtonElement).click());
    expect(setModal.mock.calls[0][0]({ category: 'Old custom', name: 'Rent' })).toEqual({ category: 'Housing', name: 'Rent' });
  });

  it('adds new categories and removes saved ones through the hook', () => {
    const { container, setModal } = renderPicker({ bladeId: 'outflows' });
    open(container);
    act(() => (container.querySelector('[aria-label="Remove Vet category"]') as HTMLButtonElement).click());
    expect(removeCategory).toHaveBeenCalledWith('Vet');

    act(() => Array.from(container.querySelectorAll('button')).find((b) => b.textContent?.includes('Add New Category'))!.click());
    const input = container.querySelector('input[aria-label="New category name"]') as HTMLInputElement;
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, 'Gym');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    act(() => Array.from(container.querySelectorAll('button')).find((b) => b.textContent === 'ADD')!.click());
    expect(addCategory).toHaveBeenCalledWith('Gym');
    expect(setModal.mock.calls.at(-1)[0]({ category: '' })).toEqual({ category: 'Gym' });
  });
});
