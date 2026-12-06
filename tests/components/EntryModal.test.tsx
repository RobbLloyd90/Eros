import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { EntryModal } from '../../src/components/EntryModal';
import type { ModalState } from '../../src/types';

jest.mock('../../src/hooks/useCustomCategories', () => ({
  useCustomCategories: () => ({ presets: ['Housing'], categories: [], addCategory: jest.fn(), removeCategory: jest.fn() })
}));

const base: ModalState = {
  isOpen: true, mode: 'add', isGoal: false, bladeId: 'outflows', id: null, name: '', tag: 'fixed',
  targetAmount: '', targetDate: '', linkedSavings: [], expected: '', actual: '', interestRate: '',
  contribution: '', currentBalance: '', interestEarned: '', minimumPayment: '', actualPayment: '',
  interestAccrued: '', category: ''
};
const renderModal = (overrides: Partial<ModalState> = {}) => {
  const modal = { ...base, ...overrides }, setModal = jest.fn(), handleModalSave = jest.fn();
  const container = document.createElement('div');
  act(() => createRoot(container).render(<EntryModal modal={modal} setModal={setModal} theme="cybercore" isLight={false} savingsData={[{ id: 's1', name: 'ISA' }]} tStyle={{ colors: { modalBg: '#111', primary: '#fff', secondary: '#aaa', metricBg: '#222', pos: '#0f0', neg: '#f00' } }} handleModalSave={handleModalSave} />));
  return { container, modal, setModal, handleModalSave };
};
const labels = (container: HTMLElement) => container.textContent || '';

describe('EntryModal', () => {
  it.each([
    ['savings', 'CURRENT BALANCE (£)', 'REMAINING LOAN VALUE (£)'],
    ['debt', 'REMAINING LOAN VALUE (£)', 'CURRENT BALANCE (£)'],
    ['inflows', 'RECURRING INCOME', 'CURRENT BALANCE (£)'],
    ['outflows', 'CATEGORY', 'RECURRING INCOME']
  ] as const)('routes %s to its section', (bladeId, shown, hidden) => {
    const { container } = renderModal({ bladeId });
    expect(labels(container)).toContain(shown);
    expect(labels(container)).not.toContain(hidden);
  });

  it('renders goals based on isGoal and passes savings choices', () => {
    const { container } = renderModal({ bladeId: 'goals', isGoal: true });
    expect(labels(container)).toContain('TARGET AMOUNT (£)');
    expect(labels(container)).toContain('ISA');
    expect(labels(container)).not.toContain('CATEGORY');
  });

  it('enables section changes for add, disables them for edit, and resets category', () => {
    expect((renderModal().container.querySelector('#entry-section') as HTMLSelectElement).disabled).toBe(false);
    expect((renderModal({ mode: 'edit' }).container.querySelector('#entry-section') as HTMLSelectElement).disabled).toBe(true);
    const { container, setModal } = renderModal({ category: 'Housing' });
    const section = container.querySelector('#entry-section') as HTMLSelectElement;
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')!.set!.call(section, 'goals');
      section.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(setModal).toHaveBeenCalledWith(expect.objectContaining({ bladeId: 'goals', isGoal: true, category: '' }));
  });

  it('locks linked food fields and marks actual as linked', () => {
    const { container } = renderModal({ id: 'fluid-food' });
    expect((container.querySelector('#entry-name') as HTMLInputElement).disabled).toBe(true);
    expect((container.querySelector('#entry-actual') as HTMLInputElement).disabled).toBe(true);
    expect(labels(container)).toContain('ACTUAL (LINKED)');
    expect(labels(container)).not.toContain('REPEAT EVERY MONTH');
  });

  it('shows the category picker for savings but not debt or goals', () => {
    expect(labels(renderModal({ bladeId: 'savings' }).container)).toContain('CATEGORY');
    expect(labels(renderModal({ bladeId: 'debt' }).container)).not.toContain('CATEGORY');
  });

  it('offers repeat-monthly only for outgoings', () => {
    expect(labels(renderModal({ bladeId: 'outflows' }).container)).toContain('REPEAT EVERY MONTH');
    expect(labels(renderModal({ bladeId: 'inflows' }).container)).not.toContain('REPEAT EVERY MONTH');
    expect(labels(renderModal({ bladeId: 'savings' }).container)).not.toContain('REPEAT EVERY MONTH');
  });

  it('wires name, save, and close without adding nonexistent local validation', () => {
    const { container, modal, setModal, handleModalSave } = renderModal();
    const name = container.querySelector('#entry-name') as HTMLInputElement;
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(name, 'Rent');
      name.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(setModal).toHaveBeenCalledWith(expect.objectContaining({ name: 'Rent' }));
    act(() => Array.from(container.querySelectorAll('button')).find((b) => b.textContent === 'SAVE')!.click());
    expect(handleModalSave).toHaveBeenCalledTimes(1);
    act(() => (container.querySelector('button') as HTMLButtonElement).click());
    expect(setModal.mock.calls.at(-1)?.[0](modal)).toEqual(expect.objectContaining({ isOpen: false }));
  });

  it('wires expected and actual amount inputs for standard flows', () => {
    const { container, setModal } = renderModal({ bladeId: 'inflows' });
    const expected = container.querySelector('#entry-expected') as HTMLInputElement;
    const actual = container.querySelector('#entry-actual') as HTMLInputElement;
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(expected, '1000');
      expected.dispatchEvent(new Event('change', { bubbles: true }));
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(actual, '975.50');
      actual.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(setModal).toHaveBeenCalledWith(expect.objectContaining({ expected: '1000' }));
    expect(setModal).toHaveBeenCalledWith(expect.objectContaining({ actual: '975.50' }));
  });
});
