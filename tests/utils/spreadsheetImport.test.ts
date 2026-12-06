import {
  mergeImportedMonths,
  parseAmount,
  parseMonthKey,
  parsePaymentMethod,
  parseWorkbook,
  type ImportCell,
  type ImportedMonth
} from '../../src/utils/spreadsheetImport';
import type { GlobalLedger, MonthlyLedger } from '../../src/types';

const sheet = (name: string, rows: ImportCell[][]) => ({ sheet: name, data: rows });
const emptyMonth = (): MonthlyLedger => ({ data: { inflows: [], outflows: [], savings: [], debt: [] }, goals: [], food: [] });
const importedMonth = (overrides: Partial<ImportedMonth> = {}): ImportedMonth => ({
  inflows: [], outflows: [], savings: [], debt: [], food: [], ...overrides
});
const ids = () => {
  let n = 0;
  return () => `id-${n++}`;
};

describe('parseMonthKey', () => {
  it.each([
    ['2026-05', '2026-05'],
    ['2026-5-14', '2026-05'],
    ['2026/12', '2026-12'],
    ['05/2026', '2026-05'],
    ['01/05/2026', '2026-05'],
    ['May 2026', '2026-05'],
    ['september 2026', '2026-09'],
    ['May-26', '2026-05'],
    [' Dec 2025 ', '2025-12']
  ])('parses text %p as %p', (input, expected) => {
    expect(parseMonthKey(input)).toBe(expected);
  });

  it('reads Excel date cells by their UTC calendar month', () => {
    expect(parseMonthKey(new Date(Date.UTC(2026, 4, 31, 23, 0)))).toBe('2026-05');
  });

  it('reads unformatted Excel date serials', () => {
    expect(parseMonthKey(46143)).toBe('2026-05');
  });

  it.each([['2026-13'], ['13/2026'], ['Smarch 2026'], ['soon'], [''], [null], [true], [-1], [new Date('invalid')]])(
    'rejects %p', (input) => {
      expect(parseMonthKey(input as ImportCell)).toBeNull();
    }
  );
});

describe('parseAmount', () => {
  it.each([
    [12, 12],
    [0.1 + 0.2, 0.3],
    [10.005, 10.01],
    ['£1,200.50', 1200.5],
    [' 45 ', 45],
    ['-3.20', -3.2],
    ['(12.50)', -12.5],
    ['.5', 0.5]
  ])('parses %p as pounds rounded to pennies', (input, expected) => {
    expect(parseAmount(input)).toBe(expected);
  });

  it('treats blanks as missing and garbage as invalid', () => {
    expect(parseAmount(null)).toBeNull();
    expect(parseAmount('  ')).toBeNull();
    expect(parseAmount('twelve')).toBeNaN();
    expect(parseAmount('1.2.3')).toBeNaN();
    expect(parseAmount(Number.POSITIVE_INFINITY)).toBeNaN();
    expect(parseAmount(true)).toBeNaN();
  });
});

describe('parsePaymentMethod', () => {
  it.each([
    ['Cash', 'Debit/Cash'],
    ['debit card', 'Debit/Cash'],
    ['Debit / Cash', 'Debit/Cash'],
    ['CREDIT', 'Credit'],
    ['Credit Card', 'Credit']
  ])('maps %p to %p', (input, expected) => {
    expect(parsePaymentMethod(input)).toBe(expected);
  });

  it('rejects unknown methods', () => {
    expect(parsePaymentMethod('Voucher')).toBeNull();
    expect(parsePaymentMethod(null)).toBeNull();
  });
});

describe('parseWorkbook', () => {
  it('imports every supported section into the month named on each row', () => {
    const parsed = parseWorkbook([
      sheet('Incoming', [
        ['Entry Name', 'Category', 'Expected', 'Actual', 'Month'],
        ['Salary', 'Salary', 2000, '£2,000.00', '2026-05'],
        ['Bonus', '', '', 150, 'Jun 2026']
      ]),
      sheet('Outgoings', [
        ['Entry Name', 'Gategory', 'Expected', 'Actual', 'Month'],
        ['Rent', 'Housing', 900, 900, '2026-05']
      ]),
      sheet('Savings', [
        ['Entry Name', 'Current Balance', 'Contribution', 'Interest Earned', 'Month'],
        ['ISA', 1000, 100, 3.25, '2026-05']
      ]),
      sheet('Credit Debt', [
        ['Entry Name', 'Remainig Loan Value', 'Min payment', 'Interest Accrued', 'Actual Payment', 'Month'],
        ['Card', 500, 25, 7.5, 50, '2026-05']
      ]),
      sheet('Food Budget', [
        ['Category', 'Store Name', 'Item Description', 'Payment Method', 'Price', 'Month'],
        ['Coffee','Cafe', 'Latte', 'cash', 3.4, '2026-05'],
        ['Food', 'Market', 'Groceries', 'Credit card', '45.10', '2026-05']
      ])
    ]);

    expect(parsed.skippedSheets).toEqual([]);
    expect(parsed.rowErrors).toEqual([]);
    expect(Object.keys(parsed.months).sort()).toEqual(['2026-05', '2026-06']);

    const may = parsed.months['2026-05'];
    expect(may.inflows).toEqual([{ id: '', name: 'Salary', category: 'Salary', expected: 2000, actual: 2000 }]);
    expect(may.outflows).toEqual([{ id: '', name: 'Rent', category: 'Housing', expected: 900, actual: 900, tag: 'fixed' }]);
    expect(may.savings).toEqual([{
      id: '', name: 'ISA', currentBalance: 1000, contribution: 100, interestEarned: 3.25
    }]);
    expect(may.debt).toEqual([{ id: '', name: 'Card', currentBalance: 500, minimumPayment: 25, interestAccrued: 7.5, actualPayment: 50 }]);
    expect(may.food).toEqual([
      { id: '', category: 'Coffee', store: 'Cafe', item: 'Latte', method: 'Debit/Cash', price: 3.4, date: '2026-05-01' },
      { id: '', category: 'Food', store: 'Market', item: 'Groceries', method: 'Credit', price: 45.1, date: '2026-05-01' }
    ]);
    expect(parsed.months['2026-06'].inflows).toEqual([{ id: '', name: 'Bonus', category: undefined, expected: 0, actual: 150 }]);
  });

  it('reads an optional savings Category, matching presets and abbreviations and keeping custom text', () => {
    const parsed = parseWorkbook([
      sheet('Savings', [
        ['Entry Name', 'Category', 'Current Balance', 'Contribution', 'Interest Earned', 'Month'],
        ['NEST', 'pension', 5000, 100, 0, '2026-05'],
        ['Moneybox', 'LISA', 4000, 200, 12, '2026-05'],
        ['Kids', 'jisa', 900, 25, 1, '2026-05'],
        ['NS&I', 'Premium Bonds', 1000, 0, 4, '2026-05'],
        ['Rainy day', '', 300, 0, 0, '2026-05']
      ])
    ]);
    expect(parsed.skippedSheets).toEqual([]);
    expect(parsed.months['2026-05'].savings.map((s) => [s.name, s.category])).toEqual([
      ['NEST', 'Pension'],
      ['Moneybox', 'Lifetime ISA'],
      ['Kids', 'Junior ISA'],
      ['NS&I', 'Premium Bonds'],
      ['Rainy day', undefined]
    ]);
    expect(parsed.months['2026-05'].savings[4]).not.toHaveProperty('category');
  });

  it('still requires every mandatory column when an optional column is present', () => {
    const parsed = parseWorkbook([
      sheet('Savings', [['Entry Name', 'Category', 'Current Balance', 'Month'], ['ISA', 'Cash ISA', 10, '2026-05']])
    ]);
    expect(parsed.skippedSheets).toEqual([{ sheet: 'Savings', reason: 'Missing columns: Contribution, Interest Earned' }]);
  });

  it('matches sheet names and headers regardless of case, spacing, and column order', () => {
    const parsed = parseWorkbook([
      sheet('  credit / debt ', [
        [],
        ['MONTH', 'actual_payment', 'interest accrued', 'MinimumPayment', 'Remaining Loan Value', 'entry name'],
        ['2026-05', 10, 1, 5, 100, 'Loan']
      ])
    ]);
    expect(parsed.months['2026-05'].debt).toEqual([
      { id: '', name: 'Loan', currentBalance: 100, minimumPayment: 5, interestAccrued: 1, actualPayment: 10 }
    ]);
  });

  it('skips unknown sheets and sheets missing required columns, listing what is missing', () => {
    const parsed = parseWorkbook([
      sheet('Notes', [['anything']]),
      sheet('Goals', [['Entry Name', 'Month']]),
      sheet('Savings', [['Entry Name', 'Current Balance', 'Month'], ['ISA', 10, '2026-05']]),
      sheet('Food', [])
    ]);
    expect(parsed.months).toEqual({});
    expect(parsed.skippedSheets).toEqual([
      { sheet: 'Notes', reason: 'Not an importable section' },
      { sheet: 'Goals', reason: 'Not an importable section' },
      { sheet: 'Savings', reason: 'Missing columns: Contribution, Interest Earned' },
      { sheet: 'Food', reason: 'Missing columns: Store Name, Item Description, Category, Payment Method, Price, Month' }
    ]);
  });

  it('reports invalid rows with spreadsheet row numbers and still imports the valid ones', () => {
    const parsed = parseWorkbook([
      sheet('Outgoings', [
        ['Entry Name', 'Category', 'Expected', 'Actual', 'Month'],
        ['Rent', 'Housing', 900, 900, 'someday'],
        ['', 'Housing', 1, 1, '2026-05'],
        ['Gym', '', 'lots', 30, '2026-05'],
        [null, null, null, null, null],
        ['Phone', '', 20, 20, '2026-05']
      ]),
      sheet('Food Budget', [
        ['Store Name', 'Item Description', 'Category', 'Payment Method', 'Price', 'Month'],
        ['Cafe', '', 'Drink', 'Cash', 3, '2026-05'],
        ['Cafe', 'Tea', 'Drink', 'Cash', '', '2026-05'],
        ['Cafe', 'Tea', 'Drink', 'Voucher', 2, '2026-05'],
        ['Cafe', 'Tea', '  ', 'Cash', 2, '2026-05']
      ])
    ]);

    expect(parsed.months['2026-05'].outflows.map((e) => e.name)).toEqual(['Phone']);
    expect(parsed.months['2026-05'].food).toEqual([]);
    expect(parsed.rowErrors).toEqual([
      { sheet: 'Outgoings', row: 2, reason: 'Month "someday" is not a recognised month' },
      { sheet: 'Outgoings', row: 3, reason: 'Entry Name is required' },
      { sheet: 'Outgoings', row: 4, reason: 'Expected "lots" is not a number' },
      { sheet: 'Food Budget', row: 2, reason: 'Item Description is required' },
      { sheet: 'Food Budget', row: 3, reason: 'Price is required' },
      { sheet: 'Food Budget', row: 4, reason: 'Payment Method "Voucher" must be cash, debit, or credit' },
      { sheet: 'Food Budget', row: 5, reason: 'Category is required' }
    ]);
  });

  it('reports a blank month cell clearly', () => {
    const parsed = parseWorkbook([
      sheet('Incoming', [['Entry Name', 'Category', 'Expected', 'Actual', 'Month'], ['Pay', '', 1, 1, null]])
    ]);
    expect(parsed.rowErrors).toEqual([{ sheet: 'Incoming', row: 2, reason: 'Month "" is not a recognised month' }]);
  });
});

describe('mergeImportedMonths', () => {
  it('adds entries to existing and new months with fresh ids, leaving other months untouched', () => {
    const april = emptyMonth();
    const may = emptyMonth();
    may.data.inflows.push({ id: 'pay', name: 'Salary', actual: 2000 });
    may.goals.push({ id: 'g', name: 'Goal', targetAmount: 1, targetDate: '2027-01', linkedSavings: [] });
    const ledger: GlobalLedger = { '2026-04': april, '2026-05': may };

    const { ledger: next, summary } = mergeImportedMonths(ledger, {
      '2026-06': importedMonth({ savings: [{ id: '', name: 'ISA', currentBalance: 10 }] }),
      '2026-05': importedMonth({
        outflows: [{ id: '', name: 'Rent', actual: 900 }],
        food: [{ id: '', category: 'General', store: 'Cafe', item: 'Tea', method: 'Credit', price: 2, date: '2026-05-01' }]
      })
    }, ids());

    expect(next['2026-04']).toBe(april);
    expect(next['2026-05'].data.inflows).toEqual(may.data.inflows);
    expect(next['2026-05'].goals).toBe(may.goals);
    expect(next['2026-05'].data.outflows).toEqual([{ id: 'id-0', name: 'Rent', actual: 900 }]);
    expect(next['2026-05'].food).toEqual([expect.objectContaining({ id: 'id-1', item: 'Tea' })]);
    expect(next['2026-06']).toEqual(expect.objectContaining({ goals: [], food: [] }));
    expect(next['2026-06'].data.savings).toEqual([{ id: 'id-2', name: 'ISA', currentBalance: 10, isRecurringContribution: false, isFixedInterestRate: false }]);
    expect(summary).toEqual({ added: { inflows: 0, outflows: 1, savings: 1, debt: 0, food: 1 }, updated: 0, filled: 0, removed: 0, duplicates: 0, months: ['2026-05', '2026-06'] });
    expect(may.data.outflows).toEqual([]);
  });

  it('skips rows that already exist, matching names case-insensitively and food by store, item, and price', () => {
    const may = emptyMonth();
    may.data.outflows.push({ id: 'rent', name: 'Rent', actual: 850 });
    may.food.push({ id: 'f', category: 'Coffee', store: 'Cafe', item: 'Latte', method: 'Credit', price: 3.4, date: '2026-05-09' });

    const { ledger: next, summary } = mergeImportedMonths({ '2026-05': may }, {
      '2026-05': importedMonth({
        outflows: [{ id: '', name: ' rent ', actual: 900 }, { id: '', name: 'Gym', actual: 30 }],
        food: [
          { id: '', category: 'General', store: 'CAFE', item: 'latte', method: 'Debit/Cash', price: 3.4, date: '2026-05-01' },
          { id: '', category: 'General', store: 'Cafe', item: 'Latte', method: 'Debit/Cash', price: 3.5, date: '2026-05-01' }
        ]
      })
    }, ids());

    expect(next['2026-05'].data.outflows.map((e) => [e.name, e.actual])).toEqual([['Rent', 850], ['Gym', 30]]);
    expect(next['2026-05'].food.map((f) => f.price)).toEqual([3.4, 3.5]);
    expect(summary.duplicates).toBe(2);
    expect(summary.added).toEqual({ inflows: 0, outflows: 1, savings: 0, debt: 0, food: 1 });
  });

  it('keeps genuine repeat purchases but makes re-importing the same file a no-op', () => {
    const coffee = { id: '', category: 'General', store: 'Cafe', item: 'Latte', method: 'Credit' as const, price: 3, date: '2026-05-01' };
    const file = { '2026-05': importedMonth({ food: [coffee, coffee] }) };

    const first = mergeImportedMonths({}, file, ids());
    expect(first.ledger['2026-05'].food).toHaveLength(2);
    expect(first.summary.added.food).toBe(2);

    const second = mergeImportedMonths(first.ledger, file, ids());
    expect(second.ledger['2026-05'].food).toHaveLength(2);
    expect(second.summary).toEqual(expect.objectContaining({ duplicates: 2, added: { inflows: 0, outflows: 0, savings: 0, debt: 0, food: 0 } }));
  });

  it('tolerates months stored without a food list', () => {
    const legacy = { data: { inflows: [], outflows: [], savings: [], debt: [] }, goals: [] } as unknown as MonthlyLedger;
    const { ledger: next } = mergeImportedMonths({ '2026-05': legacy }, {
      '2026-05': importedMonth({ food: [{ id: '', category: 'General', store: 'A', item: 'B', method: 'Credit', price: 1, date: '2026-05-01' }] })
    }, ids());
    expect(next['2026-05'].food).toHaveLength(1);
  });
});
