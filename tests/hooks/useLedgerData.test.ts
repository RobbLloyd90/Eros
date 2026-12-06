import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { useLedgerData } from '../../src/hooks/useLedgerData';
import type { FoodModalState, GlobalLedger, ModalState, UserProfile } from '../../src/types';

let capturedSetLedger: React.Dispatch<React.SetStateAction<GlobalLedger>>;
let capturedSetHomeYear: (year: number) => void;
let capturedSetHomeMonth: (month: number) => void;
jest.mock('../../src/useEffects/useLedgerDataEffects', () => ({
  useCurrentUserEffect: jest.fn((_user, setLedger, setYear, setMonth) => {
    capturedSetLedger = setLedger;
    capturedSetHomeYear = setYear;
    capturedSetHomeMonth = setMonth;
  }),
  useTrackingEngineEffect: jest.fn(),
  useSaveLedgerEffect: jest.fn(),
  useSavingsCarryoverEffect: jest.fn(),
  useGoalCarryoverEffect: jest.fn(),
  useDebtCarryoverEffect: jest.fn()
}));
jest.mock('../../src/useEffects/useRecurringEntriesEffect', () => ({
  useRecurringEntriesEffect: jest.fn()
}));

const user: UserProfile = {
  id: 'u1', name: 'Ada', pinHash: 'hash', theme: 'bondi', createdAt: '2020-01-01T00:00:00.000Z'
};
const emptyMonth = () => ({
  data: { inflows: [], outflows: [], savings: [], debt: [] },
  goals: [],
  food: []
});
const modal = (overrides: Partial<ModalState> = {}): ModalState => ({
  isOpen: true,
  mode: 'add',
  isGoal: false,
  bladeId: 'inflows',
  id: null,
  name: 'Entry',
  tag: 'fixed',
  targetAmount: '',
  targetDate: '',
  linkedSavings: [],
  expected: '',
  actual: '',
  interestRate: '',
  contribution: '',
  currentBalance: '',
  interestEarned: '',
  minimumPayment: '',
  actualPayment: '',
  interestAccrued: '',
  category: '',
  ...overrides
});
const foodModal = (overrides: Partial<FoodModalState> = {}): FoodModalState => ({
  isOpen: true,
  mode: 'add',
  id: null,
  category: '',
  store: 'Market',
  item: 'Bread',
  method: 'Debit/Cash',
  price: '2.50',
  date: '2026-05-01',
  ...overrides
});

describe('useLedgerData', () => {
  let root: Root;
  let container: HTMLDivElement;
  let result: ReturnType<typeof useLedgerData>;

  const render = () => {
    function Harness() {
      result = useLedgerData(user);
      return null;
    }
    act(() => root.render(React.createElement(Harness)));
  };
  const seed = (ledger: GlobalLedger) => act(() => capturedSetLedger(ledger));

  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-05-15T12:00:00Z'));
    container = document.createElement('div');
    root = createRoot(container);
    render();
  });

  afterEach(() => {
    act(() => root.unmount());
    jest.useRealTimers();
  });

  it('derives a zero-padded active month key and exposes empty defaults', () => {
    expect(result.activeMonthKey).toBe('2026-05');
    expect(result.activeData).toEqual({ inflows: [], outflows: [], savings: [], debt: [] });
    expect(result.activeGoals).toEqual([]);
    expect(result.activeFood).toEqual([]);
  });

  it('updates and synthesizes the food-budget outflow from food totals', () => {
    const month = emptyMonth();
    month.data.outflows.push({ id: 'fluid-food', name: 'Food Budget', actual: 99 });
    month.food.push(
      { id: 'f1', category: 'Food', store: 'A', item: 'A', method: 'Credit', price: 4, date: '2026-05-01' },
      { id: 'f2', category: 'Food', store: 'B', item: 'B', method: 'Credit', price: 6, date: '2026-05-02' }
    );
    seed({ '2026-05': month });
    expect(result.activeData.outflows[0]).toEqual(expect.objectContaining({ id: 'fluid-food', actual: 10 }));

    month.data.outflows = [{ id: 'rent', name: 'Rent' }];
    seed({ '2026-05': month });
    expect(result.activeData.outflows).toEqual([
      { id: 'rent', name: 'Rent' },
      { id: 'fluid-food', name: 'Food Budget', expected: 200, actual: 10, tag: 'fluid', category: 'Food' }
    ]);

    month.food = [];
    seed({ '2026-05': month });
    expect(result.activeData.outflows).toEqual([{ id: 'rent', name: 'Rent' }]);
  });

  it('returns to the login-resolved month after browsing other months', () => {
    act(() => {
      capturedSetHomeYear(2026);
      capturedSetHomeMonth(6);
    });
    expect(result.activeMonthKey).toBe('2026-06');

    act(() => {
      result.setCurrentYear(2025);
      result.setCurrentMonth(11);
    });
    expect(result.activeMonthKey).toBe('2025-11');

    act(() => result.goToCurrentMonth());
    expect(result.activeMonthKey).toBe('2026-06');
  });

  it('keeps the login setters stable so the user effect does not re-run each render', () => {
    const [setYear, setMonth] = [capturedSetHomeYear, capturedSetHomeMonth];
    act(() => result.setCurrentMonth(2));
    expect(capturedSetHomeYear).toBe(setYear);
    expect(capturedSetHomeMonth).toBe(setMonth);
  });

  it('ignores modal saves with no name and reports whether a save happened', () => {
    const before = result.ledger;
    let saved: boolean | undefined;
    act(() => { saved = result.handleModalSave(modal({ name: '' })); });
    expect(saved).toBe(false);
    expect(result.ledger).toBe(before);
    act(() => { saved = result.handleModalSave(modal({ name: 'Pay' })); });
    expect(saved).toBe(true);
  });

  it('adds and edits goals, applying numeric and date defaults', () => {
    act(() => result.handleModalSave(modal({
      bladeId: 'goals', name: 'House', targetAmount: 'bad', targetDate: '', linkedSavings: ['s']
    })));
    expect(result.activeGoals).toEqual([{
      id: '1778846400000', name: 'House', targetAmount: 0, targetDate: '2026-05', linkedSavings: ['s']
    }]);
    act(() => result.handleModalSave(modal({
      mode: 'edit', bladeId: 'inflows', isGoal: true, id: '1778846400000',
      name: 'Home', targetAmount: '500', targetDate: '2027-01', linkedSavings: []
    })));
    expect(result.activeGoals).toEqual([expect.objectContaining({ name: 'Home', targetAmount: 500, targetDate: '2027-01' })]);
  });

  it('adds fixed and manual savings and edits the matching account only', () => {
    act(() => result.handleModalSave(modal({
      bladeId: 'savings', name: 'ISA', currentBalance: '1200', contribution: '100',
      interestRate: '12', interestEarned: '999', isFixedInterestRate: true, isRecurringContribution: true
    })));
    expect(result.activeData.savings[0]).toEqual({
      id: '1778846400000', name: 'ISA', currentBalance: 1200, contribution: 100,
      interestRate: 12, interestEarned: 12, isRecurringContribution: true, isFixedInterestRate: true
    });
    act(() => result.handleModalSave(modal({
      mode: 'edit', id: '1778846400000', bladeId: 'savings', name: 'ISA 2',
      currentBalance: 'bad', contribution: '', interestRate: '', interestEarned: '3.5'
    })));
    expect(result.activeData.savings).toEqual([expect.objectContaining({
      id: '1778846400000', name: 'ISA 2', currentBalance: 0, interestEarned: 3.5,
      isFixedInterestRate: false
    })]);
  });

  it('saves and edits a savings category, leaving it out when blank', () => {
    act(() => result.handleModalSave(modal({ bladeId: 'savings', name: 'NEST', category: 'Pension', currentBalance: '5000' })));
    expect(result.activeData.savings[0]).toEqual(expect.objectContaining({ name: 'NEST', category: 'Pension' }));
    act(() => result.handleModalSave(modal({ mode: 'edit', id: '1778846400000', bladeId: 'savings', name: 'NEST', category: 'Workplace Pension' })));
    expect(result.activeData.savings[0].category).toBe('Workplace Pension');
    act(() => result.handleModalSave(modal({ mode: 'edit', id: '1778846400000', bladeId: 'savings', name: 'NEST', category: '' })));
    expect(result.activeData.savings[0]).not.toHaveProperty('category', expect.anything());
  });

  it('calculates debt interest from elapsed or fallback days', () => {
    act(() => result.handleModalSave(modal({
      bladeId: 'debt', name: 'Loan', currentBalance: '1000', interestRate: '36.5',
      minimumPayment: '10', actualPayment: '20', previousPaymentDate: '2026-04-15',
      paymentDate: '2026-05-15'
    })));
    expect(result.activeData.debt[0]).toEqual(expect.objectContaining({
      interestAccrued: 30, paymentDate: '2026-05-15'
    }));
    act(() => result.handleModalSave(modal({
      mode: 'edit', id: '1778846400000', bladeId: 'debt', name: 'Loan',
      currentBalance: '1000', interestRate: '36.5', paymentDate: ''
    })));
    expect(result.activeData.debt[0]).toEqual(expect.objectContaining({
      interestAccrued: 30, paymentDate: undefined
    }));
  });

  it('saves inflows without tags and outflows with tags, including edit mode', () => {
    act(() => result.handleModalSave(modal({
      name: 'Pay', bladeId: 'inflows', expected: '100', actual: '90', category: ''
    })));
    expect(result.activeData.inflows[0]).toEqual({
      id: '1778846400000', name: 'Pay', expected: 100, actual: 90, category: undefined, isRecurring: false
    });
    act(() => result.handleModalSave(modal({
      name: 'Rent', bladeId: 'outflows', expected: 'bad', actual: '', category: 'Home', tag: 'fixed'
    })));
    expect(result.activeData.outflows[0]).toEqual(expect.objectContaining({ name: 'Rent', expected: 0, actual: 0, tag: 'fixed' }));
    act(() => result.handleModalSave(modal({
      mode: 'edit', id: '1778846400000', name: 'Wages', bladeId: 'inflows'
    })));
    expect(result.activeData.inflows).toEqual([expect.objectContaining({ name: 'Wages' })]);
  });

  it('persists the recurring income flag and pay-cycle profile', () => {
    act(() => result.handleModalSave(modal({
      name: 'Salary', isRecurring: true, recurringFreq: 'fortnightly', fortnightStartWeek: 2
    })));
    expect(result.activeData.inflows[0]).toEqual(expect.objectContaining({
      isRecurring: true, recurringProfile: { frequency: 'fortnightly', fortnightStartWeek: 2 }
    }));

    act(() => result.handleModalSave(modal({ name: 'Bonus', isRecurring: true })));
    expect(result.activeData.inflows[1]).toEqual(expect.objectContaining({
      isRecurring: true, recurringProfile: { frequency: 'monthly_last_day' }
    }));
  });

  it('persists the repeat-monthly flag on outgoings without a pay-cycle profile', () => {
    act(() => result.handleModalSave(modal({
      bladeId: 'outflows', name: 'Rent', actual: '900', isRecurring: true, recurringFreq: 'weekly'
    })));
    expect(result.activeData.outflows[0]).toEqual(expect.objectContaining({ name: 'Rent', isRecurring: true }));
    expect(result.activeData.outflows[0]).not.toHaveProperty('recurringProfile');
  });

  it('editing or un-recurring income in a later month leaves earlier months untouched', () => {
    const salary = {
      id: 'pay', name: 'Salary', expected: 2000, actual: 2000, isRecurring: true,
      recurringProfile: { frequency: 'monthly_last_day' as const }
    };
    const april = emptyMonth(), may = emptyMonth();
    april.data.inflows.push(salary);
    may.data.inflows.push({ ...salary });
    seed({ '2026-04': april, '2026-05': may });

    act(() => result.handleModalSave(modal({
      mode: 'edit', id: 'pay', name: 'Salary', expected: '2500', actual: '2500', isRecurring: false
    })));

    expect(result.ledger['2026-04'].data.inflows).toEqual([salary]);
    expect(result.activeData.inflows).toEqual([expect.objectContaining({
      id: 'pay', actual: 2500, isRecurring: false
    })]);
    expect(result.activeData.inflows[0]).not.toHaveProperty('recurringProfile');
  });

  it('validates, adds, defaults, and edits food entries', () => {
    const before = result.ledger;
    const results: boolean[] = [];
    act(() => {
      results.push(result.handleFoodSave(foodModal({ item: '' })));
      results.push(result.handleFoodSave(foodModal({ price: '' })));
    });
    expect(results).toEqual([false, false]);
    expect(result.ledger).toBe(before);
    act(() => { results.push(result.handleFoodSave(foodModal())); });
    expect(results[2]).toBe(true);
    expect(result.activeFood[0]).toEqual({
      id: '1778846400000', category: 'General', store: 'Market', item: 'Bread',
      method: 'Debit/Cash', price: 2.5, date: '2026-05-01'
    });
    act(() => result.handleFoodSave(foodModal({
      mode: 'edit', id: '1778846400000', item: 'Tea', category: 'Drink', price: '4'
    })));
    expect(result.activeFood).toEqual([expect.objectContaining({ item: 'Tea', category: 'Drink', price: 4 })]);
  });

  it('removes entries from active/future months and deduplicates tombstones', () => {
    const past = emptyMonth(), active = emptyMonth(), future = emptyMonth();
    past.data.outflows.push({ id: 'x', name: 'Past' });
    active.data.outflows.push({ id: 'x', name: 'Active' });
    future.data.outflows.push({ id: 'x', name: 'Future' });
    active.removedIds = ['x'];
    seed({ '2026-04': past, '2026-05': active, '2026-06': future });
    act(() => result.handleRemoveEntry('outflows', 'x'));
    expect(result.ledger['2026-04']).toBe(past);
    expect(result.ledger['2026-05'].data.outflows).toEqual([]);
    expect(result.ledger['2026-05'].removedIds).toEqual(['x']);
    expect(result.ledger['2026-06'].data.outflows).toEqual([]);
    expect(result.ledger['2026-06'].removedIds).toEqual(['x']);
  });

  it('removes food only from the active month and no-ops when it is absent', () => {
    const active = emptyMonth(), future = emptyMonth();
    const item = { id: 'f', category: 'Food', store: 'A', item: 'A', method: 'Credit' as const, price: 1, date: '2026-05-01' };
    active.food.push(item);
    future.food.push(item);
    seed({ '2026-05': active, '2026-06': future });
    act(() => result.handleRemoveFood('f'));
    expect(result.ledger['2026-05'].food).toEqual([]);
    expect(result.ledger['2026-06'].food).toHaveLength(1);
    seed({});
    const before = result.ledger;
    act(() => result.handleRemoveFood('f'));
    expect(result.ledger).toBe(before);
  });

  it('imports spreadsheet months with unique ids and returns the summary', () => {
    const may = emptyMonth();
    may.data.outflows.push({ id: 'rent', name: 'Rent', actual: 900 });
    seed({ '2026-05': may });

    let summary: ReturnType<typeof result.importEntries> | undefined;
    act(() => {
      summary = result.importEntries({
        '2026-05': {
          inflows: [{ id: '', name: 'Salary', actual: 2000 }, { id: '', name: 'Bonus', actual: 50 }],
          outflows: [{ id: '', name: 'rent', actual: 900 }],
          savings: [], debt: [], food: []
        }
      });
    });

    expect(summary).toEqual({ added: { inflows: 2, outflows: 0, savings: 0, debt: 0, food: 0 }, updated: 0, filled: 0, removed: 0, duplicates: 1, months: ['2026-05'] });
    expect(result.activeData.inflows.map((e) => e.id)).toEqual(['imp_1778846400000_0', 'imp_1778846400000_1']);
    expect(result.activeData.outflows).toEqual([{ id: 'rent', name: 'Rent', actual: 900 }]);
  });

  it('removes goals forward with tombstones or everywhere without changing tombstones', () => {
    const goal = { id: 'g', name: 'Goal', targetAmount: 1, targetDate: '2027-01', linkedSavings: [] };
    const past = emptyMonth(), active = emptyMonth(), future = emptyMonth();
    past.goals.push(goal); active.goals.push(goal); future.goals.push(goal);
    active.removedIds = ['old'];
    seed({ '2026-04': past, '2026-05': active, '2026-06': future });
    act(() => result.handleRemoveGoal('g'));
    expect(result.ledger['2026-04'].goals).toHaveLength(1);
    expect(result.ledger['2026-05'].goals).toEqual([]);
    expect(result.ledger['2026-05'].removedIds).toEqual(['old', 'g']);
    expect(result.ledger['2026-06'].removedIds).toEqual(['g']);

    act(() => result.handleRemoveGoalEverywhere('g'));
    expect(Object.values(result.ledger).every((month) => month.goals.length === 0)).toBe(true);
    expect(result.ledger['2026-05'].removedIds).toEqual(['old', 'g']);
  });
});
