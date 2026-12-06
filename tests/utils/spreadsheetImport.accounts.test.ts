import { isSimilarCategory, mergeImportedMonths, parseWorkbook, shiftMonthKey, type ImportCell, type ImportedMonth } from '../../src/utils/spreadsheetImport';
import type { DebtEntry, GlobalLedger, MonthlyLedger, SavingsEntry } from '../../src/types';

// Account rules for Savings and Credit Debt imports. Names and amounts are invented;
// categories mirror the kinds of values found in real import templates.

const SAVINGS_HEADER = ['Entry Name', 'Category', 'Current Balance', 'Contribution', 'Interest Earned', 'Month'];
const DEBT_HEADER = ['Entry Name', 'Remaining Loan Value', 'Min Payment', 'Interest Accrued', 'Actual Payment', 'Month'];

const savingsSheet = (rows: ImportCell[][]) => ({ sheet: 'Savings', data: [SAVINGS_HEADER, ...rows] });
const debtSheet = (rows: ImportCell[][]) => ({ sheet: 'Credit Debt', data: [DEBT_HEADER, ...rows] });
const emptyMonth = (): MonthlyLedger => ({ data: { inflows: [], outflows: [], savings: [], debt: [] }, goals: [], food: [] });
const ids = () => {
  let n = 0;
  return () => `id-${n++}`;
};
const importInto = (ledger: GlobalLedger, sheets: ReturnType<typeof savingsSheet>[]) => {
  const parsed = parseWorkbook(sheets);
  return { parsed, ...mergeImportedMonths(ledger, parsed.months, ids()) };
};
const savingsOf = (ledger: GlobalLedger, month: string) => ledger[month].data.savings;
const debtOf = (ledger: GlobalLedger, month: string) => ledger[month].data.debt;

describe('savings accounts across months', () => {
  it('keeps one id per name + category in every month, with that month\'s values', () => {
    const { ledger } = importInto({}, [savingsSheet([
      ['Acorn Saver', 'Lifetime ISA', 1000, 50, 2, '2026-01'],
      ['Acorn Saver', 'Lifetime ISA', 1052, 50, 3, '2026-02'],
      ['acorn saver ', 'lifetime isa', 1105, 50, 4, '2026-03']
    ])]);

    const months = ['2026-01', '2026-02', '2026-03'];
    expect(months.map((m) => savingsOf(ledger, m).length)).toEqual([1, 1, 1]);
    expect(new Set(months.map((m) => savingsOf(ledger, m)[0].id)).size).toBe(1);
    expect(months.map((m) => savingsOf(ledger, m)[0].currentBalance)).toEqual([1000, 1052, 1105]);
  });

  it('treats the same bank name with different categories as separate accounts', () => {
    const { ledger } = importInto({}, [savingsSheet([
      ['Pinecone Bank', 'Stocks & Shares ISA', 300, 0, 1, '2026-01'],
      ['Pinecone Bank', 'Regular Saver', 80, 10, 0.5, '2026-01'],
      ['Pinecone Bank', 'Stocks & Shares ISA', 310, 0, 1, '2026-02'],
      ['Pinecone Bank', 'Regular Saver', 90, 10, 0.5, '2026-02']
    ])]);

    const [isa, saver] = savingsOf(ledger, '2026-02');
    expect(savingsOf(ledger, '2026-02')).toHaveLength(2);
    expect(isa.id).not.toBe(saver.id);
    expect(savingsOf(ledger, '2026-01').map((s) => s.id)).toEqual([isa.id, saver.id]);
  });

  it('matches an abbreviated category to the full one', () => {
    const { ledger } = importInto({}, [savingsSheet([
      ['Acorn Saver', 'LISA', 100, 0, 0, '2026-01'],
      ['Acorn Saver', 'Lifetime ISA', 200, 0, 0, '2026-02']
    ])]);
    expect(savingsOf(ledger, '2026-01')[0].id).toBe(savingsOf(ledger, '2026-02')[0].id);
    expect(savingsOf(ledger, '2026-01')[0].category).toBe('Lifetime ISA');
  });

  it('adds a 0-value row with the same id and category for a missing middle month', () => {
    const { ledger, summary } = importInto({}, [savingsSheet([
      ['Oak Pension', 'Pension', 5000, 100, 0, '2026-01'],
      ['Oak Pension', 'Pension', 5300, 100, 0, '2026-03']
    ])]);

    const gap = savingsOf(ledger, '2026-02');
    expect(gap).toEqual([{
      id: savingsOf(ledger, '2026-01')[0].id, name: 'Oak Pension', category: 'Pension',
      currentBalance: 0, contribution: 0, interestEarned: 0, isRecurringContribution: false, isFixedInterestRate: false
    }]);
    expect(summary).toEqual(expect.objectContaining({ filled: 1, added: expect.objectContaining({ savings: 2 }) }));
  });

  it('fills from an account\'s first appearance to the last month on the sheet, never before', () => {
    const { ledger } = importInto({}, [savingsSheet([
      ['Birch Fund', 'Stocks & Shares ISA', 50, 0, 0, '2026-01'],
      ['Elm Saver', 'Regular Saver', 20, 5, 0, '2026-02'],
      ['Birch Fund', 'Stocks & Shares ISA', 60, 0, 0, '2026-04']
    ])]);

    const names = (month: string) => savingsOf(ledger, month).map((s) => `${s.name}:${s.currentBalance}`);
    expect(names('2026-01')).toEqual(['Birch Fund:50']);
    expect(names('2026-02')).toEqual(['Elm Saver:20', 'Birch Fund:0']);
    expect(names('2026-03')).toEqual(['Birch Fund:0', 'Elm Saver:0']);
    expect(names('2026-04')).toEqual(['Birch Fund:60', 'Elm Saver:0']);
  });

  it('updates an existing account on re-import, keeping its id and the user\'s own settings', () => {
    const existing = emptyMonth();
    existing.data.savings.push({
      id: 'linked-to-goal', name: 'Acorn Saver', category: 'Lifetime ISA', currentBalance: 1, contribution: 1,
      interestEarned: 0, interestRate: 4, isFixedInterestRate: true, isRecurringContribution: true
    });

    const { ledger, summary } = importInto({ '2026-01': existing }, [savingsSheet([
      ['Acorn Saver', 'Lifetime ISA', 1500, 75, 6, '2026-01'],
      ['Acorn Saver', 'Lifetime ISA', 1580, 75, 6, '2026-02']
    ])]);

    expect(savingsOf(ledger, '2026-01')).toEqual([{
      id: 'linked-to-goal', name: 'Acorn Saver', category: 'Lifetime ISA', currentBalance: 1500, contribution: 75,
      interestEarned: 6, interestRate: 4, isFixedInterestRate: true, isRecurringContribution: true
    }]);
    expect(savingsOf(ledger, '2026-02')[0].id).toBe('linked-to-goal');
    expect(summary).toEqual(expect.objectContaining({ updated: 1, added: expect.objectContaining({ savings: 1 }) }));
  });

  it('is safe to import the same file twice', () => {
    const sheet = savingsSheet([
      ['Oak Pension', 'Pension', 5000, 100, 0, '2026-01'],
      ['Oak Pension', 'Pension', 5300, 100, 0, '2026-03']
    ]);
    const first = importInto({}, [sheet]).ledger;
    const { ledger: second, summary } = importInto(first, [sheet]);

    ['2026-01', '2026-02', '2026-03'].forEach((m) => expect(savingsOf(second, m)).toHaveLength(1));
    expect(savingsOf(second, '2026-03')[0].currentBalance).toBe(5300);
    expect(summary).toEqual(expect.objectContaining({ updated: 3, filled: 0, removed: 0, added: expect.objectContaining({ savings: 0 }) }));
  });

  it('replaces a month\'s savings with the sheet, collapsing old duplicates and removing stale accounts', () => {
    const month = emptyMonth();
    month.data.savings.push(
      { id: 'old-1', name: 'Acorn Saver', category: 'Lifetime ISA', currentBalance: 10 },
      { id: 'old-2', name: 'Acorn Saver', category: 'Lifetime ISA', currentBalance: 10 },
      { id: 'other', name: 'Oak Pension', category: 'Pension', currentBalance: 99 }
    );
    const { ledger } = importInto({ '2026-01': month }, [savingsSheet([['Acorn Saver', 'Lifetime ISA', 40, 0, 0, '2026-01']])]);
    expect(savingsOf(ledger, '2026-01').map((s) => [s.id, s.currentBalance])).toEqual([['old-1', 40]]);
    expect(ledger['2026-01'].removedIds).toEqual(['old-2', 'other']);
  });

  it('sets an existing account to 0 in a gap month, keeping its id', () => {
    const february = emptyMonth();
    february.data.savings.push({ id: 'manual', name: 'Oak Pension', category: 'Pension', currentBalance: 5150 });
    const { ledger, summary } = importInto({ '2026-02': february }, [savingsSheet([
      ['Oak Pension', 'Pension', 5000, 100, 0, '2026-01'],
      ['Oak Pension', 'Pension', 5300, 100, 0, '2026-03']
    ])]);
    expect(savingsOf(ledger, '2026-02')).toEqual([{ id: 'manual', name: 'Oak Pension', category: 'Pension', currentBalance: 0, contribution: 0, interestEarned: 0 }]);
    expect(savingsOf(ledger, '2026-01')[0].id).toBe('manual');
    expect(summary).toEqual(expect.objectContaining({ updated: 1, filled: 0 }));
  });
});

describe('the spreadsheet replaces savings and debt for the months it covers', () => {
  it('collapses repeated rows for one account in one month, keeping the later row', () => {
    const { parsed, ledger } = importInto({}, [
      savingsSheet([
        ['Acorn Saver', 'Lifetime ISA', 100, 0, 0, '2026-01'],
        ['Oak Pension', 'Pension', 500, 0, 0, '2026-01'],
        ['acorn saver', 'LISA', 120, 0, 0, '2026-01']
      ]),
      debtSheet([
        ['Harbour Loan', 900, 25, 5, 50, '2026-01'],
        ['Harbour Loan', 880, 25, 5, 50, '2026-01']
      ])
    ]);
    expect(savingsOf(ledger, '2026-01').map((s) => `${s.name}:${s.currentBalance}`)).toEqual(['Oak Pension:500', 'acorn saver:120']);
    expect(debtOf(ledger, '2026-01').map((d) => d.currentBalance)).toEqual([880]);
    expect(parsed.corrections).toEqual([
      { sheet: 'Savings', row: 2, reason: 'Same account and month as row 4; row 4 was used instead' },
      { sheet: 'Credit Debt', row: 2, reason: 'Same account and month as row 3; row 3 was used instead' }
    ]);
  });

  it('removes and tombstones savings and debt not in that month of the sheet, including hand-entered ones', () => {
    const month = emptyMonth();
    month.data.savings.push({ id: 'typo', name: 'Pinecone Bank', category: 'Reguler Saver', currentBalance: 5 });
    month.data.debt.push({ id: 'stale-debt', name: 'Old Card', currentBalance: 70 });
    month.data.inflows.push({ id: 'pay', name: 'Lantern Ltd', actual: 1500 });

    const { ledger, summary } = importInto({ '2026-01': month }, [
      savingsSheet([['Pinecone Bank', 'Regular Saver', 10, 0, 0, '2026-01']]),
      debtSheet([['Harbour Loan', 900, 25, 5, 50, '2026-01']])
    ]);

    expect(savingsOf(ledger, '2026-01').map((s) => s.category)).toEqual(['Regular Saver']);
    expect(debtOf(ledger, '2026-01').map((d) => d.name)).toEqual(['Harbour Loan']);
    expect(ledger['2026-01'].removedIds).toEqual(['typo', 'stale-debt']);
    expect(ledger['2026-01'].data.inflows).toEqual(month.data.inflows);
    expect(summary.removed).toBe(2);
  });

  it('blocks accounts from the month before the sheet starts, but never blocks accounts it keeps', () => {
    const december = emptyMonth();
    december.data.savings.push(
      { id: 'kept', name: 'Oak Pension', category: 'Pension', currentBalance: 400 },
      { id: 'closed', name: 'Elm Saver', category: 'Cash ISA', currentBalance: 30 }
    );
    const { ledger } = importInto({ '2025-12': december }, [savingsSheet([['Oak Pension', 'Pension', 450, 0, 0, '2026-01']])]);

    expect(ledger['2025-12']).toBe(december);
    expect(savingsOf(ledger, '2026-01').map((s) => s.id)).toEqual(['kept']);
    expect(ledger['2026-01'].removedIds).toEqual(['closed']);
  });

  it('leaves savings and debt alone in months outside the sheet and in sections the sheet lacks', () => {
    const later = emptyMonth();
    later.data.savings.push({ id: 'x', name: 'Oak Pension', category: 'Pension', currentBalance: 1 });
    const january = emptyMonth();
    january.data.debt.push({ id: 'keep-debt', name: 'Old Card', currentBalance: 70 });
    const { ledger } = importInto({ '2026-01': january, '2026-06': later }, [savingsSheet([['Oak Pension', 'Pension', 450, 0, 0, '2026-01']])]);

    expect(ledger['2026-06']).toBe(later);
    expect(debtOf(ledger, '2026-01')).toEqual(january.data.debt);
  });

  it('un-tombstones an account that the sheet brings back', () => {
    const month = { ...emptyMonth(), removedIds: ['acorn', 'unrelated'] };
    const earlier = emptyMonth();
    earlier.data.savings.push({ id: 'acorn', name: 'Acorn Saver', category: 'Lifetime ISA', currentBalance: 1 });
    const { ledger } = importInto({ '2025-12': earlier, '2026-01': month }, [savingsSheet([['Acorn Saver', 'Lifetime ISA', 10, 0, 0, '2026-01']])]);
    expect(savingsOf(ledger, '2026-01')[0].id).toBe('acorn');
    expect(ledger['2026-01'].removedIds).toEqual(['unrelated']);
  });
});

describe('savings category typo correction', () => {
  it('corrects a misspelt category when the neighbouring months use the correct spelling', () => {
    const { parsed, ledger } = importInto({}, [savingsSheet([
      ['Pinecone Bank', 'Regular Saver', 10, 1, 0, '2026-01'],
      ['Pinecone Bank', 'Reguler Saver', 11, 1, 0, '2026-02'],
      ['Pinecone Bank', 'Regular Saver', 12, 1, 0, '2026-03']
    ])]);
    expect(parsed.corrections).toEqual([
      { sheet: 'Savings', row: 3, reason: 'Category "Reguler Saver" corrected to "Regular Saver" to match neighbouring months' }
    ]);
    expect(['2026-01', '2026-02', '2026-03'].map((m) => savingsOf(ledger, m).length)).toEqual([1, 1, 1]);
    expect(savingsOf(ledger, '2026-02')[0]).toEqual(expect.objectContaining({ category: 'Regular Saver', currentBalance: 11 }));
  });

  it('corrects an extra-word variant and a typo in the first month using only the next month', () => {
    const { parsed } = importInto({}, [savingsSheet([
      ['Pinecone Bank', 'Reguler Saver', 9, 1, 0, '2026-01'],
      ['Pinecone Bank', 'Regular Saver', 10, 1, 0, '2026-02'],
      ['Pinecone Bank', 'Digital Reguler Saver', 11, 1, 0, '2026-03'],
      ['Pinecone Bank', 'Regular Saver', 12, 1, 0, '2026-04']
    ])]);
    expect(parsed.corrections.map((c) => c.row)).toEqual([2, 4]);
    expect(parsed.months['2026-01'].savings[0].category).toBe('Regular Saver');
    expect(parsed.months['2026-03'].savings[0].category).toBe('Regular Saver');
  });

  it('never merges two real accounts at the same bank in the same month', () => {
    const { parsed } = importInto({}, [savingsSheet([
      ['Pinecone Bank', 'Regular Saver', 10, 1, 0, '2026-01'],
      ['Pinecone Bank', 'Regular Saver', 10, 1, 0, '2026-02'],
      ['Pinecone Bank', 'Regular Savers', 99, 0, 0, '2026-02']
    ])]);
    expect(parsed.corrections).toEqual([]);
    expect(parsed.months['2026-02'].savings.map((s) => s.category)).toEqual(['Regular Saver', 'Regular Savers']);
  });

  it('leaves unrelated categories, and spellings used equally often, alone', () => {
    const { parsed } = importInto({}, [savingsSheet([
      ['Oak Fund', 'Pension', 1, 0, 0, '2026-01'],
      ['Oak Fund', 'Stocks & Shares ISA', 1, 0, 0, '2026-02'],
      ['Oak Fund', 'Pension', 1, 0, 0, '2026-03'],
      ['Maple', 'Cash Savings', 1, 0, 0, '2026-01'],
      ['Maple', 'Cash Savings', 1, 0, 0, '2026-02'],
      ['Maple', 'Cash Saving', 1, 0, 0, '2026-03'],
      ['Maple', 'Cash Saving', 1, 0, 0, '2026-04']
    ])]);
    expect(parsed.corrections).toEqual([]);
  });

  it('compares category spellings word by word', () => {
    expect(isSimilarCategory('Reguler Saver', 'Regular Saver')).toBe(true);
    expect(isSimilarCategory('Digital Reguler Saver', 'Regular Saver')).toBe(true);
    expect(isSimilarCategory('Cash ISA', 'Stocks & Shares ISA')).toBe(false);
    expect(isSimilarCategory('Pension', 'Regular Saver')).toBe(false);
    expect(isSimilarCategory('', 'Pension')).toBe(false);
  });
});

describe('credit debt across months', () => {
  it('keeps one id per debt name and never duplicates it month to month', () => {
    const { ledger } = importInto({}, [debtSheet([
      ['Harbour Loan', 9000, 250, 60, 300, '2026-01'],
      ['harbour loan', 8760, 250, 58, 300, '2026-02'],
      ['Harbour Loan', 8518, 250, 57, 300, '2026-03']
    ])]);
    const months = ['2026-01', '2026-02', '2026-03'];
    expect(months.map((m) => debtOf(ledger, m).length)).toEqual([1, 1, 1]);
    expect(new Set(months.map((m) => debtOf(ledger, m)[0].id)).size).toBe(1);
    expect(months.map((m) => debtOf(ledger, m)[0].currentBalance)).toEqual([9000, 8760, 8518]);
  });

  it('zero-fills a debt from when it stops until the last month on the sheet', () => {
    const { ledger, summary } = importInto({}, [debtSheet([
      ['Comet Card', 400, 25, 5, 100, '2026-01'],
      ['Harbour Loan', 9000, 250, 60, 300, '2026-01'],
      ['Harbour Loan', 8760, 250, 58, 300, '2026-02'],
      ['Harbour Loan', 8518, 250, 57, 300, '2026-03']
    ])]);
    const card = (month: string) => debtOf(ledger, month).find((d) => d.name === 'Comet Card');
    expect(card('2026-02')).toEqual({ id: card('2026-01')!.id, name: 'Comet Card', currentBalance: 0, minimumPayment: 0, interestAccrued: 0, actualPayment: 0 });
    expect(card('2026-03')).toEqual(expect.objectContaining({ currentBalance: 0 }));
    expect(summary.filled).toBe(2);
  });

  it('updates an existing debt on re-import, keeping its id and payment date', () => {
    const month = emptyMonth();
    month.data.debt.push({ id: 'debt-1', name: 'Harbour Loan', currentBalance: 1, interestRate: 7, paymentDate: '2026-01-28' } as DebtEntry);
    const { ledger, summary } = importInto({ '2026-01': month }, [debtSheet([['Harbour Loan', 9000, 250, 60, 300, '2026-01']])]);
    expect(debtOf(ledger, '2026-01')).toEqual([{
      id: 'debt-1', name: 'Harbour Loan', currentBalance: 9000, minimumPayment: 250, interestAccrued: 60,
      actualPayment: 300, interestRate: 7, paymentDate: '2026-01-28'
    }]);
    expect(summary.updated).toBe(1);
  });

  it('keeps savings and debt accounts with the same name independent', () => {
    const { ledger } = importInto({}, [
      savingsSheet([['Comet', 'Regular Saver', 10, 0, 0, '2026-01']]),
      debtSheet([['Comet', 400, 25, 5, 100, '2026-01']])
    ]);
    expect(savingsOf(ledger, '2026-01')).toHaveLength(1);
    expect(debtOf(ledger, '2026-01')).toHaveLength(1);
    expect(savingsOf(ledger, '2026-01')[0].id).not.toBe(debtOf(ledger, '2026-01')[0].id);
  });
});

describe('incoming, outgoings, and food stay in their own month', () => {
  const flows = (month: string, rows: Record<string, unknown>) => ({ [month]: { inflows: [], outflows: [], savings: [], debt: [], food: [], ...rows } as ImportedMonth });

  it('gives each month its own non-recurring entries and never fills gaps', () => {
    const parsed = parseWorkbook([
      { sheet: 'Incoming', data: [['Entry Name', 'Category', 'Expected', 'Actual', 'Month'], ['Lantern Ltd', 'Salary', 1500, 1500, '2026-01'], ['Lantern Ltd', 'Salary', 1500, 1520, '2026-03']] },
      { sheet: 'Outgoings', data: [['Entry Name', 'Category', 'Expected', 'Actual', 'Month'], ['Flat', 'Housing', 600, 600, '2026-01']] }
    ]);
    const { ledger, summary } = mergeImportedMonths({}, parsed.months, ids());

    expect(Object.keys(ledger).sort()).toEqual(['2026-01', '2026-03']);
    const [jan, mar] = [ledger['2026-01'].data.inflows[0], ledger['2026-03'].data.inflows[0]];
    expect(jan.id).not.toBe(mar.id);
    expect(jan.isRecurring).toBeUndefined();
    expect(ledger['2026-03'].data.outflows).toEqual([]);
    expect(summary.filled).toBe(0);
  });

  it('keeps identical food purchases within a month but not across months', () => {
    const tea = { id: '', category: 'Food', store: 'Corner Shop', item: 'Tea', method: 'Debit/Cash' as const, price: 2, date: '2026-01-01' };
    const { ledger } = mergeImportedMonths({}, { ...flows('2026-01', { food: [tea, tea] }), ...flows('2026-02', { food: [{ ...tea, date: '2026-02-01' }] }) }, ids());
    expect(ledger['2026-01'].food).toHaveLength(2);
    expect(ledger['2026-02'].food).toHaveLength(1);
  });
});

describe('shiftMonthKey', () => {
  it('moves across year boundaries', () => {
    expect(shiftMonthKey('2026-01', -1)).toBe('2025-12');
    expect(shiftMonthKey('2025-12', 1)).toBe('2026-01');
    expect(shiftMonthKey('2026-05', 0)).toBe('2026-05');
  });
});

describe('summary types', () => {
  it('fills savings entries with defaults only when they are new', () => {
    const { ledger } = importInto({}, [savingsSheet([['Elm Saver', 'Cash ISA', 1, 0, 0, '2026-01']])]);
    const entry: SavingsEntry = savingsOf(ledger, '2026-01')[0];
    expect(entry).toEqual(expect.objectContaining({ isRecurringContribution: false, isFixedInterestRate: false }));
  });
});
