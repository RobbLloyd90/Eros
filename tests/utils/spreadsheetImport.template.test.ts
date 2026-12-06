import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { mergeImportedMonths, parseWorkbook, type ImportCell } from '../../src/utils/spreadsheetImport';
import { useDebtCarryoverEffect, useSavingsCarryoverEffect } from '../../src/useEffects/useLedgerDataEffects';
import { useRecurringEntriesEffect } from '../../src/useEffects/useRecurringEntriesEffect';
import { debtIdentity, savingsIdentity } from '../../src/utils/accountIdentity';
import type { GlobalLedger, UserProfile } from '../../src/types';

// End to end: a workbook shaped like the import template (an instructions tab, mixed month
// formats, a category typo, accounts that start and stop) is imported, then every month is
// opened through the real carry-over effects to prove nothing gets duplicated.

const user = { id: 'u1', name: 'Test', pinHash: '', theme: 'bondi', createdAt: '' } as UserProfile;
const excelDate = (year: number, month: number) => new Date(Date.UTC(year, month - 1, 1));

const workbook: Array<{ sheet: string; data: ImportCell[][] }> = [
  { sheet: 'Overview & Instructions', data: [[null, 'Import template'], [null, 'Section', 'Entries']] },
  {
    sheet: 'Incoming',
    data: [
      ['Entry Name', 'Category', 'Expected', 'Actual', 'Month'],
      ['Lantern Ltd', 'Salary', 1500, 1500, '2025-11'],
      ['Lantern Ltd', 'Salary', 1500, 1500, '2025-12'],
      ['Friend repayment', 'Money Owed', 40, 40, '2025-12'],
      ['Lantern Ltd', 'Salary', 1500, 1510, '2026-1']
    ]
  },
  {
    sheet: 'Outgoings',
    data: [
      ['Entry Name', 'Category', 'Expected', 'Actual', 'Month'],
      ['Flat', 'Housing', 600, 600, '2025-11'],
      ['Flat', 'Housing', 600, 600, excelDate(2025, 12)],
      ['Power', 'Utilities', 80, 85, excelDate(2026, 1)]
    ]
  },
  {
    sheet: 'Savings',
    data: [
      ['Entry Name', 'Category', 'Current Balance', 'Contribution', 'Interest Earned', 'Month'],
      ['Pinecone Bank', 'Stocks & Shares ISA', 300, 0, 1, '2025-11'],
      ['Pinecone Bank', 'Regular Saver', 50, 10, 0, '2025-11'],
      ['Acorn Saver', 'LISA', 900, 100, 4, '2025-11'],
      ['Pinecone Bank', 'Stocks & Shares ISA', 305, 0, 1, excelDate(2025, 12)],
      ['Pinecone Bank', 'Reguler Saver', 60, 10, 0, excelDate(2025, 12)],
      ['Acorn Saver', 'Lifetime ISA', 1004, 100, 4, excelDate(2025, 12)],
      ['Oak Pension', 'Pension', 2000, 50, 0, excelDate(2025, 12)],
      ['Pinecone Bank', 'Stocks & Shares ISA', 310, 0, 1, '2026-1'],
      ['Pinecone Bank', 'Regular Saver', 70, 10, 0, '2026-1'],
      ['Oak Pension', 'Pension', 2050, 50, 0, '2026-1']
    ]
  },
  {
    sheet: 'Credit Debt',
    data: [
      ['Entry Name', 'Remaining Loan Value', 'Min Payment', 'Interest Accrued', 'Actual Payment', 'Month'],
      ['Harbour Loan', 9000, 250, 60, 300, '2025-11'],
      ['Comet Card', 400, 25, 5, 100, '2025-11'],
      ['Harbour Loan', 8760, 250, 58, 300, '2025-12'],
      ['Harbour Loan', 8518, 250, 57, 300, '2026-01']
    ]
  },
  {
    sheet: 'Food Budget',
    data: [
      ['Category', 'Store Name', 'Item Description', 'Payment Method', 'Price', 'Month'],
      ['Food', null, 'Groceries', 'Credit', 30, '2025-11'],
      ['Food', null, 'Groceries', 'Credit', 30, '2025-11'],
      ['Alcohol', null, 'Drinks', 'Debit', 12, excelDate(2025, 12)]
    ]
  }
];

const MONTHS = ['2025-11', '2025-12', '2026-01'];

describe('importing a template-shaped workbook', () => {
  let root: Root;
  let ledger: GlobalLedger;
  let parsed: ReturnType<typeof parseWorkbook>;

  beforeEach(() => {
    root = createRoot(document.createElement('div'));
    jest.spyOn(console, 'log').mockImplementation(() => undefined);
    let n = 0;
    parsed = parseWorkbook(workbook);
    ledger = mergeImportedMonths({}, parsed.months, () => `id-${n++}`).ledger;
  });

  afterEach(() => {
    act(() => root.unmount());
    jest.restoreAllMocks();
  });

  it('imports every data tab, ignores the instructions tab, and fixes the typo', () => {
    expect(parsed.skippedSheets).toEqual([{ sheet: 'Overview & Instructions', reason: 'Not an importable section' }]);
    expect(parsed.rowErrors).toEqual([]);
    expect(parsed.corrections).toEqual([expect.objectContaining({ sheet: 'Savings', row: 6 })]);
    expect(Object.keys(ledger).sort()).toEqual(MONTHS);
  });

  it('has exactly one row per savings and debt account in every month', () => {
    MONTHS.forEach((month) => {
      const savingsKeys = ledger[month].data.savings.map(savingsIdentity);
      const debtKeys = ledger[month].data.debt.map(debtIdentity);
      expect(new Set(savingsKeys).size).toBe(savingsKeys.length);
      expect(new Set(debtKeys).size).toBe(debtKeys.length);
    });
    expect(ledger['2026-01'].data.savings.map((s) => `${s.name}|${s.category}|${s.currentBalance}`)).toEqual([
      'Pinecone Bank|Stocks & Shares ISA|310',
      'Pinecone Bank|Regular Saver|70',
      'Oak Pension|Pension|2050',
      'Acorn Saver|Lifetime ISA|0'
    ]);
    expect(ledger['2025-11'].data.savings.some((s) => s.name === 'Oak Pension')).toBe(false);
    expect(ledger['2026-01'].data.debt.find((d) => d.name === 'Comet Card')?.currentBalance).toBe(0);
  });

  it('keeps incoming, outgoings, and food unique to their own month', () => {
    expect(MONTHS.map((m) => ledger[m].data.inflows.map((e) => e.name))).toEqual([
      ['Lantern Ltd'], ['Lantern Ltd', 'Friend repayment'], ['Lantern Ltd']
    ]);
    expect(MONTHS.map((m) => ledger[m].data.outflows.map((e) => e.name))).toEqual([['Flat'], ['Flat'], ['Power']]);
    expect(MONTHS.map((m) => ledger[m].food.length)).toEqual([2, 1, 0]);
  });

  it('does not create duplicates when each imported month is opened', () => {
    MONTHS.forEach((month) => {
      const setters = [jest.fn(), jest.fn(), jest.fn()];
      function OpenMonth() {
        useSavingsCarryoverEffect(user, ledger, month, setters[0]);
        useDebtCarryoverEffect(user, ledger, Number(month.slice(0, 4)), Number(month.slice(5)), month, setters[1]);
        useRecurringEntriesEffect(user, ledger, month, setters[2]);
        return null;
      }
      act(() => root.render(React.createElement(OpenMonth)));
      setters.forEach((setter) => expect(setter).not.toHaveBeenCalled());
    });
  });

  it('cleans a ledger left messy by an older import, without touching months the sheet does not cover', () => {
    // Shaped like the old bug: a fresh id per row, carry-over copies, and an older spelling.
    const messy: GlobalLedger = JSON.parse(JSON.stringify(ledger));
    const nov = messy['2025-11'];
    nov.data.savings.push({ ...nov.data.savings[0], id: 'carried-copy' }, { id: 'old-spelling', name: 'Pinecone Bank', category: 'Reguler Savr', currentBalance: 5 });
    nov.data.debt.push({ ...nov.data.debt[0], id: 'carried-debt' }, { id: 'old-name', name: 'Comet Crd', currentBalance: 9 });
    messy['2026-02'] = { data: { inflows: [], outflows: [], savings: [{ id: 'future', name: 'Oak Pension', category: 'Pension', currentBalance: 1 }], debt: [] }, goals: [], food: [] };

    let n = 500;
    const { ledger: cleaned, summary } = mergeImportedMonths(messy, parseWorkbook(workbook).months, () => `id-${n++}`);

    MONTHS.forEach((month) => {
      expect(cleaned[month].data.savings).toEqual(ledger[month].data.savings);
      expect(cleaned[month].data.debt).toEqual(ledger[month].data.debt);
    });
    expect(cleaned['2025-11'].removedIds).toEqual(['carried-copy', 'old-spelling', 'carried-debt', 'old-name']);
    expect(cleaned['2026-02']).toEqual(messy['2026-02']);
    expect(summary.removed).toBe(4);

    MONTHS.forEach((month) => {
      const setters = [jest.fn(), jest.fn()];
      function OpenMonth() {
        useSavingsCarryoverEffect(user, cleaned, month, setters[0]);
        useDebtCarryoverEffect(user, cleaned, Number(month.slice(0, 4)), Number(month.slice(5)), month, setters[1]);
        return null;
      }
      act(() => root.render(React.createElement(OpenMonth)));
      setters.forEach((setter) => expect(setter).not.toHaveBeenCalled());
    });
  });

  it('is unchanged by importing the same workbook again', () => {
    let n = 100;
    const again = mergeImportedMonths(ledger, parseWorkbook(workbook).months, () => `id-${n++}`);
    expect(again.ledger).toEqual(ledger);
    expect(again.summary.added).toEqual({ inflows: 0, outflows: 0, savings: 0, debt: 0, food: 0 });
    expect(again.summary.filled).toBe(0);
  });
});
