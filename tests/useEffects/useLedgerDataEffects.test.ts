import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { db } from '../../src/storage/database';
import {
  useCurrentUserEffect,
  useDebtCarryoverEffect,
  useGoalCarryoverEffect,
  useSaveLedgerEffect,
  useSavingsCarryoverEffect,
  useTrackingEngineEffect
} from '../../src/useEffects/useLedgerDataEffects';
import type { GlobalLedger, UserProfile } from '../../src/types';
import { addOneMonthPreservingCadence, calculateDailyDebtInterest, getDaysBetweenDates } from '../../src/utils/dataEngine';

jest.mock('../../src/storage/database', () => ({
  db: { getLedger: jest.fn(), saveLedger: jest.fn() }
}));

const user: UserProfile = {
  id: 'u1', name: 'Ada', pinHash: 'hash', theme: 'bondi', createdAt: '2020-01-01T00:00:00.000Z'
};
const emptyMonth = () => ({
  data: { inflows: [], outflows: [], savings: [], debt: [] },
  goals: [],
  food: []
});
const applyUpdate = (setter: jest.Mock, previous: GlobalLedger): GlobalLedger => {
  const update = setter.mock.calls[0][0];
  return typeof update === 'function' ? update(previous) : update;
};

describe('useLedgerDataEffects', () => {
  let root: Root;
  let container: HTMLDivElement;
  let consoleLog: jest.SpyInstance;

  const mount = (hook: () => void) => {
    function Harness() {
      hook();
      return null;
    }
    act(() => root.render(React.createElement(Harness)));
  };

  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-05-15T12:00:00Z'));
    container = document.createElement('div');
    root = createRoot(container);
    consoleLog = jest.spyOn(console, 'log').mockImplementation(() => undefined);
  });

  afterEach(() => {
    act(() => root.unmount());
    consoleLog.mockRestore();
    jest.useRealTimers();
  });

  describe('useCurrentUserEffect', () => {
    it('does nothing without a current user', () => {
      const setters = [jest.fn(), jest.fn(), jest.fn()];
      mount(() => useCurrentUserEffect(null, setters[0], setters[1], setters[2]));
      expect(db.getLedger).not.toHaveBeenCalled();
      setters.forEach((setter) => expect(setter).not.toHaveBeenCalled());
    });

    it('loads the user ledger and selects today when no final recurring pay exists', () => {
      const ledger = { '2026-05': emptyMonth() };
      (db.getLedger as jest.Mock).mockReturnValue(ledger);
      const setLedger = jest.fn(), setYear = jest.fn(), setMonth = jest.fn();
      mount(() => useCurrentUserEffect(user, setLedger, setYear, setMonth));
      expect(db.getLedger).toHaveBeenCalledWith('u1');
      expect(setLedger).toHaveBeenCalledWith(ledger);
      expect(setYear).toHaveBeenCalledWith(2026);
      expect(setMonth).toHaveBeenCalledWith(5);
    });

    it.each(['monthly_last_day', 'monthly_last_friday', 'weekly', 'fortnightly'] as const)(
      'rolls forward after final pay for %s',
      (frequency) => {
        jest.setSystemTime(new Date('2026-05-31T12:00:00Z'));
        const month = emptyMonth();
        month.data.inflows.push({ id: 'pay', name: 'Pay', isRecurring: true, recurringProfile: { frequency } });
        (db.getLedger as jest.Mock).mockReturnValue({ '2026-05': month });
        const setYear = jest.fn(), setMonth = jest.fn();
        mount(() => useCurrentUserEffect(user, jest.fn(), setYear, setMonth));
        expect(setYear).toHaveBeenCalledWith(2026);
        expect(setMonth).toHaveBeenCalledWith(6);
      }
    );

    it('rolls December into January of the next year', () => {
      jest.setSystemTime(new Date('2026-12-31T12:00:00Z'));
      const month = emptyMonth();
      month.data.inflows.push({
        id: 'pay', name: 'Pay', isRecurring: true,
        recurringProfile: { frequency: 'monthly_last_day' }
      });
      (db.getLedger as jest.Mock).mockReturnValue({ '2026-12': month });
      const setYear = jest.fn(), setMonth = jest.fn();
      mount(() => useCurrentUserEffect(user, jest.fn(), setYear, setMonth));
      expect(setYear).toHaveBeenCalledWith(2027);
      expect(setMonth).toHaveBeenCalledWith(1);
    });
  });

  it('tracks totals including explicit and APR-derived debt interest', () => {
    const jan = emptyMonth();
    jan.data.savings.push({ id: 's', name: 'ISA', currentBalance: 100, contribution: 20, interestEarned: 2 });
    jan.data.debt.push(
      { id: 'd1', name: 'Card', currentBalance: 1000, interestAccrued: 10, actualPayment: 100 },
      { id: 'd2', name: 'Loan', currentBalance: 1200, interestRate: 12, actualPayment: 50 }
    );
    mount(() => useTrackingEngineEffect({ '2026-01': jan }));
    expect(consoleLog).toHaveBeenCalledWith('[SILENT TRACKING ENGINE] Updated:', {
      totalSavings: 122,
      totalDebt: 2072,
      netWorth: -1950,
      totalInterestGained: 2,
      totalContributions: 20,
      monthlyInterestAccrued: 22
    });
  });

  it('tracks an empty ledger without throwing', () => {
    expect(() => mount(() => useTrackingEngineEffect({}))).not.toThrow();
    expect(consoleLog).toHaveBeenCalledWith('[SILENT TRACKING ENGINE] Updated:', expect.objectContaining({
      totalSavings: 0, totalDebt: 0
    }));
  });

  describe('useSaveLedgerEffect', () => {
    it('saves non-empty ledgers for a user', () => {
      const ledger = { '2026-01': emptyMonth() };
      mount(() => useSaveLedgerEffect(ledger, user));
      expect(db.saveLedger).toHaveBeenCalledWith('u1', ledger);
    });

    it.each([[{}, user], [{ '2026-01': emptyMonth() }, null]] as const)(
      'does not save without both user and data',
      (ledger, currentUser) => {
        mount(() => useSaveLedgerEffect(ledger as GlobalLedger, currentUser));
        expect(db.saveLedger).not.toHaveBeenCalled();
      }
    );
  });

  describe('carryover effects', () => {
    it('rolls savings balances, recurring contributions, and fixed interest', () => {
      const previous = emptyMonth();
      previous.data.savings.push(
        { id: 'fixed', name: 'Fixed', currentBalance: 1000, contribution: 100, interestEarned: 10, interestRate: 12, isRecurringContribution: true, isFixedInterestRate: true },
        { id: 'manual', name: 'Manual', currentBalance: 50, contribution: 5, interestEarned: 2 }
      );
      const ledger = { '2026-04': previous };
      const setter = jest.fn();
      mount(() => useSavingsCarryoverEffect(user, ledger, '2026-05', setter));
      const savings = applyUpdate(setter, ledger)['2026-05'].data.savings;
      expect(savings).toEqual([
        expect.objectContaining({ id: 'fixed', currentBalance: 1110, contribution: 100, interestEarned: 11.1 }),
        expect.objectContaining({ id: 'manual', currentBalance: 57, contribution: 0, interestEarned: 0 })
      ]);
    });

    it('rolls savings across skipped months and stops contributions once unticked', () => {
      const february = emptyMonth(), march = emptyMonth();
      february.data.savings.push({ id: 's', name: 'ISA', currentBalance: 100, contribution: 50, isRecurringContribution: true });
      march.data.savings.push({ id: 's', name: 'ISA', currentBalance: 150, contribution: 50, isRecurringContribution: false });
      const ledger = { '2026-02': february, '2026-03': march };
      const setter = jest.fn();
      mount(() => useSavingsCarryoverEffect(user, ledger, '2026-06', setter));
      const next = applyUpdate(setter, ledger);
      expect(next['2026-06'].data.savings).toEqual([
        expect.objectContaining({ id: 's', currentBalance: 200, contribution: 0 })
      ]);
      expect(next['2026-02']).toBe(february);
      expect(next['2026-03']).toBe(march);
    });

    it('does not carry savings or debt into a month that already has the same account under another id', () => {
      const april = emptyMonth(), may = emptyMonth();
      april.data.savings.push(
        { id: 'a1', name: 'Acorn Saver', category: 'Lifetime ISA', currentBalance: 100 },
        { id: 'a2', name: 'Acorn Saver', category: 'Regular Saver', currentBalance: 20 }
      );
      april.data.debt.push({ id: 'd1', name: 'Harbour Loan', currentBalance: 900 });
      may.data.savings.push({ id: 'b1', name: 'acorn saver', category: 'Lifetime ISA', currentBalance: 110 });
      may.data.debt.push({ id: 'd2', name: 'HARBOUR LOAN', currentBalance: 850 });
      const ledger = { '2026-04': april, '2026-05': may };
      const savingsSetter = jest.fn(), debtSetter = jest.fn();

      mount(() => {
        useSavingsCarryoverEffect(user, ledger, '2026-05', savingsSetter);
        useDebtCarryoverEffect(user, ledger, 2026, 5, '2026-05', debtSetter);
      });

      expect(applyUpdate(savingsSetter, ledger)['2026-05'].data.savings.map((s) => s.id)).toEqual(['b1', 'a2']);
      expect(debtSetter).not.toHaveBeenCalled();
    });

    it('carries goals as clones while preserving existing goals', () => {
      const previous = emptyMonth();
      const goal = { id: 'g1', name: 'House', targetAmount: 100, targetDate: '2027-01', linkedSavings: ['s'] };
      previous.goals.push(goal);
      const current = emptyMonth();
      current.goals.push({ ...goal, id: 'g2' });
      const ledger = { '2026-04': previous, '2026-05': current };
      const setter = jest.fn();
      mount(() => useGoalCarryoverEffect(user, ledger, 2026, 5, '2026-05', setter));
      const goals = applyUpdate(setter, ledger)['2026-05'].goals;
      expect(goals.map((g) => g.id)).toEqual(['g2', 'g1']);
      expect(goals[1]).not.toBe(goal);
    });

    it('resolves previous December for all balance carryovers in January', () => {
      const december = emptyMonth();
      december.data.savings.push({ id: 's', name: 'Savings', currentBalance: 10 });
      december.goals.push({ id: 'g', name: 'Goal', targetAmount: 100, targetDate: '2027-01', linkedSavings: [] });
      december.data.debt.push({ id: 'd', name: 'Debt', currentBalance: 50 });
      const ledger = { '2025-12': december };
      const setters = [jest.fn(), jest.fn(), jest.fn()];

      function JanuaryCarryovers() {
        useSavingsCarryoverEffect(user, ledger, '2026-01', setters[0]);
        useGoalCarryoverEffect(user, ledger, 2026, 1, '2026-01', setters[1]);
        useDebtCarryoverEffect(user, ledger, 2026, 1, '2026-01', setters[2]);
        return null;
      }

      act(() => root.render(React.createElement(JanuaryCarryovers)));
      setters.forEach((setter) => expect(setter).toHaveBeenCalledTimes(1));
    });

    it('rolls debt and advances an end-of-month payment date', () => {
      const previous = emptyMonth();
      previous.data.debt.push({
        id: 'd', name: 'Loan', currentBalance: 1000, interestAccrued: 10,
        actualPayment: 110, interestRate: 12, paymentDate: '2026-04-30'
      });
      const ledger = { '2026-04': previous };
      const setter = jest.fn();
      mount(() => useDebtCarryoverEffect(user, ledger, 2026, 5, '2026-05', setter));
      const nextDate = addOneMonthPreservingCadence('2026-04-30');
      expect(applyUpdate(setter, ledger)['2026-05'].data.debt[0]).toEqual(expect.objectContaining({
        id: 'd',
        currentBalance: 900,
        paymentDate: nextDate,
        interestAccrued: calculateDailyDebtInterest(900, 12, getDaysBetweenDates('2026-04-30', nextDate))
      }));
    });

    it('uses fallback accrual days when debt has no payment date', () => {
      const previous = emptyMonth();
      previous.data.debt.push({ id: 'd', name: 'Loan', currentBalance: 1000, interestRate: 12 });
      const ledger = { '2026-04': previous };
      const setter = jest.fn();
      mount(() => useDebtCarryoverEffect(user, ledger, 2026, 5, '2026-05', setter));
      expect(applyUpdate(setter, ledger)['2026-05'].data.debt[0]).toEqual(expect.objectContaining({
        currentBalance: 1000,
        paymentDate: undefined,
        interestAccrued: 1000 * (0.12 / 365) * 30
      }));
    });

    it('does nothing for savings carryover without a user or earlier month', () => {
      const setter = jest.fn();
      mount(() => useSavingsCarryoverEffect(null, {}, '2026-05', setter));
      mount(() => useSavingsCarryoverEffect(user, { '2026-06': emptyMonth() }, '2026-05', setter));
      expect(setter).not.toHaveBeenCalled();
    });

    it.each([
      ['goals', useGoalCarryoverEffect],
      ['debt', useDebtCarryoverEffect]
    ] as const)('does nothing for %s carryover without a user or ledger', (_name, hook) => {
      const setter = jest.fn();
      mount(() => hook(null, {}, 2026, 5, '2026-05', setter));
      expect(setter).not.toHaveBeenCalled();
    });

    it('respects current-month tombstones for every carryover type', () => {
      const previous = emptyMonth();
      previous.data.savings.push({ id: 'x', name: 'Save' });
      previous.data.debt.push({ id: 'x', name: 'Debt' });
      previous.goals.push({ id: 'x', name: 'Goal', targetAmount: 1, targetDate: '2026-12', linkedSavings: [] });
      const current = { ...emptyMonth(), removedIds: ['x'] };
      const ledger = { '2026-04': previous, '2026-05': current };
      const setters = [jest.fn(), jest.fn(), jest.fn()];
      mount(() => {
        useSavingsCarryoverEffect(user, ledger, '2026-05', setters[0]);
        useGoalCarryoverEffect(user, ledger, 2026, 5, '2026-05', setters[1]);
        useDebtCarryoverEffect(user, ledger, 2026, 5, '2026-05', setters[2]);
      });
      setters.forEach((setter) => expect(setter).not.toHaveBeenCalled());
    });
  });
});
