import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import {
  getMissingRecurringEntries,
  getPreviousMonthKey,
  useRecurringEntriesEffect
} from '../../src/useEffects/useRecurringEntriesEffect';
import type { GlobalLedger, MonthlyLedger, UserProfile } from '../../src/types';

const user: UserProfile = {
  id: 'u1', name: 'Ada', pinHash: 'hash', theme: 'bondi', createdAt: '2020-01-01T00:00:00.000Z'
};
const emptyMonth = (): MonthlyLedger => ({
  data: { inflows: [], outflows: [], savings: [], debt: [] },
  goals: [],
  food: []
});
const salary = {
  id: 'pay', name: 'Salary', actual: 2000, isRecurring: true,
  recurringProfile: { frequency: 'fortnightly' as const, fortnightStartWeek: 2 as const }
};
const rent = { id: 'rent', name: 'Rent', actual: 900, tag: 'fixed' as const, isRecurring: true };

describe('getPreviousMonthKey', () => {
  it('returns the latest earlier month, bridging gaps and year boundaries', () => {
    const ledger = { '2025-11': emptyMonth(), '2026-02': emptyMonth(), '2026-05': emptyMonth() };
    expect(getPreviousMonthKey(ledger, '2026-01')).toBe('2025-11');
    expect(getPreviousMonthKey(ledger, '2026-05')).toBe('2026-02');
    expect(getPreviousMonthKey(ledger, '2025-11')).toBeUndefined();
  });
});

describe('getMissingRecurringEntries', () => {
  it('returns only recurring, untombstoned entries absent from the active month', () => {
    const previous = emptyMonth();
    previous.data.outflows.push(
      rent,
      { id: 'once', name: 'Repair', isRecurring: false },
      { id: 'gone', name: 'Gym', isRecurring: true },
      { id: 'kept', name: 'Phone', isRecurring: true }
    );
    previous.removedIds = ['gone'];
    const current = emptyMonth();
    current.data.outflows.push({ id: 'kept', name: 'Phone', isRecurring: true });

    expect(getMissingRecurringEntries({ '2026-04': previous, '2026-05': current }, '2026-05', 'outflows')).toEqual([rent]);
  });

  it('skips a recurring entry when the month already has one with the same name', () => {
    const previous = emptyMonth();
    previous.data.inflows.push(salary);
    const current = emptyMonth();
    current.data.inflows.push({ id: 'imported', name: ' salary ', actual: 1900 });
    expect(getMissingRecurringEntries({ '2026-04': previous, '2026-05': current }, '2026-05', 'inflows')).toEqual([]);
  });

  it('honours tombstones recorded in the active month and returns nothing without history', () => {
    const previous = emptyMonth();
    previous.data.inflows.push(salary);
    const current = { ...emptyMonth(), removedIds: ['pay'] };
    expect(getMissingRecurringEntries({ '2026-04': previous, '2026-05': current }, '2026-05', 'inflows')).toEqual([]);
    expect(getMissingRecurringEntries({}, '2026-05', 'inflows')).toEqual([]);
  });
});

describe('useRecurringEntriesEffect', () => {
  let root: Root;
  let consoleLog: jest.SpyInstance;

  const run = (ledger: GlobalLedger, activeMonthKey: string, currentUser: UserProfile | null = user) => {
    const setLedger = jest.fn();
    function Harness() {
      useRecurringEntriesEffect(currentUser, ledger, activeMonthKey, setLedger);
      return null;
    }
    act(() => root.render(React.createElement(Harness)));
    return setLedger;
  };
  const applyUpdate = (setLedger: jest.Mock, previous: GlobalLedger): GlobalLedger => setLedger.mock.calls[0][0](previous);

  beforeEach(() => {
    root = createRoot(document.createElement('div'));
    consoleLog = jest.spyOn(console, 'log').mockImplementation(() => undefined);
  });

  afterEach(() => {
    act(() => root.unmount());
    consoleLog.mockRestore();
  });

  it('carries recurring income and outgoings together into a skipped future month', () => {
    const february = emptyMonth();
    february.data.inflows.push(salary, { id: 'bonus', name: 'Bonus' });
    february.data.outflows.push(rent);
    const ledger = { '2026-02': february };

    const setLedger = run(ledger, '2026-05');
    const next = applyUpdate(setLedger, ledger);

    expect(next['2026-05'].data.inflows).toEqual([salary]);
    expect(next['2026-05'].data.outflows).toEqual([rent]);
    expect(next['2026-05'].removedIds).toEqual([]);
    expect(next['2026-02']).toBe(february);
  });

  it('gives each month independent copies so later edits never reach earlier months', () => {
    const april = emptyMonth();
    april.data.inflows.push(salary);
    april.data.outflows.push(rent);
    const ledger = { '2026-04': april };

    const next = applyUpdate(run(ledger, '2026-05'), ledger);
    const [carriedSalary] = next['2026-05'].data.inflows;
    const [carriedRent] = next['2026-05'].data.outflows;

    expect(carriedSalary).not.toBe(salary);
    expect(carriedSalary.recurringProfile).not.toBe(salary.recurringProfile);
    expect(carriedRent).not.toBe(rent);
  });

  it('stops carrying once the latest earlier month has the entry unticked', () => {
    const april = emptyMonth(), may = emptyMonth();
    april.data.outflows.push(rent);
    may.data.outflows.push({ ...rent, isRecurring: false });
    expect(run({ '2026-04': april, '2026-05': may }, '2026-06')).not.toHaveBeenCalled();
  });

  it('merges into the latest state and preserves both months\' tombstones', () => {
    const april = { ...emptyMonth(), removedIds: ['old'] };
    april.data.outflows.push(rent);
    const may = { ...emptyMonth(), removedIds: ['other'] };
    const ledger = { '2026-04': april, '2026-05': may };
    const setLedger = run(ledger, '2026-05');

    const concurrent = { ...ledger, '2026-05': { ...may, goals: [{ id: 'g', name: 'Goal', targetAmount: 1, targetDate: '2027-01', linkedSavings: [] }] } };
    const next = applyUpdate(setLedger, concurrent);

    expect(next['2026-05'].goals).toHaveLength(1);
    expect(next['2026-05'].data.outflows).toEqual([rent]);
    expect(next['2026-05'].removedIds).toEqual(['other', 'old']);
  });

  it('returns the latest state unchanged if the entries were already added', () => {
    const april = emptyMonth();
    april.data.outflows.push(rent);
    const setLedger = run({ '2026-04': april }, '2026-05');
    const alreadyCarried = { '2026-04': april, '2026-05': { ...emptyMonth(), data: { ...emptyMonth().data, outflows: [rent] } } };
    expect(applyUpdate(setLedger, alreadyCarried)).toBe(alreadyCarried);
  });

  it('does nothing without a user or without recurring history', () => {
    const april = emptyMonth();
    april.data.outflows.push(rent);
    expect(run({ '2026-04': april }, '2026-05', null)).not.toHaveBeenCalled();
    expect(run({}, '2026-05')).not.toHaveBeenCalled();
  });
});
