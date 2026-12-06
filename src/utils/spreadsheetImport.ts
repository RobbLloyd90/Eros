import type { DebtEntry, Entry, FoodEntry, GlobalLedger, MonthlyLedger, PaymentMethod, SavingsEntry } from '../types';
import { MONTH_NAMES } from '../config';
import { findCategory } from './categories';
import { SAVINGS_CATEGORIES, SAVINGS_CATEGORY_ALIASES } from '../components/entryModal/constants';

export type ImportSection = 'inflows' | 'outflows' | 'savings' | 'debt' | 'food';
export type ImportCell = string | number | boolean | Date | null | undefined;
export type WorkbookSheet = { sheet: string; data: ImportCell[][] };

export type ImportedMonth = {
  inflows: Entry[];
  outflows: Entry[];
  savings: SavingsEntry[];
  debt: DebtEntry[];
  food: FoodEntry[];
};

export type SkippedSheet = { sheet: string; reason: string };
export type RowError = { sheet: string; row: number; reason: string };

export type ParsedWorkbook = {
  months: Record<string, ImportedMonth>;
  skippedSheets: SkippedSheet[];
  rowErrors: RowError[];
};

export type ImportSummary = {
  added: Record<ImportSection, number>;
  duplicates: number;
  months: string[];
};

// Optional columns are read when present; a sheet is only skipped for missing required ones.
type ColumnSpec = { key: string; title: string; aliases: string[]; optional?: boolean };
type SectionSpec = { title: string; sheetNames: string[]; columns: ColumnSpec[] };

const MONTH_COLUMN: ColumnSpec = { key: 'month', title: 'Month', aliases: ['month'] };
const NAME_COLUMN: ColumnSpec = { key: 'name', title: 'Entry Name', aliases: ['entryname', 'name'] };
const FLOW_COLUMNS: ColumnSpec[] = [
  NAME_COLUMN,
  { key: 'category', title: 'Category', aliases: ['category', 'gategory'] },
  { key: 'expected', title: 'Expected', aliases: ['expected'] },
  { key: 'actual', title: 'Actual', aliases: ['actual'] }
];

export const IMPORT_SECTIONS: Record<ImportSection, SectionSpec> = {
  inflows: { title: 'Incoming', sheetNames: ['incoming', 'income', 'inflows'], columns: FLOW_COLUMNS },
  outflows: { title: 'Outgoings', sheetNames: ['outgoings', 'outgoing', 'outflows'], columns: FLOW_COLUMNS },
  savings: {
    title: 'Savings',
    sheetNames: ['savings'],
    columns: [
      NAME_COLUMN,
      { key: 'currentBalance', title: 'Current Balance', aliases: ['currentbalance'] },
      { key: 'contribution', title: 'Contribution', aliases: ['contribution'] },
      { key: 'interestEarned', title: 'Interest Earned', aliases: ['interestearned'] },
      { key: 'category', title: 'Category', aliases: ['category', 'gategory'], optional: true }
    ]
  },
  debt: {
    title: 'Credit Debt',
    sheetNames: ['creditdebt', 'credit', 'debt'],
    columns: [
      NAME_COLUMN,
      { key: 'currentBalance', title: 'Remaining Loan Value', aliases: ['remainingloanvalue', 'remainigloanvalue'] },
      { key: 'minimumPayment', title: 'Min Payment', aliases: ['minpayment', 'minimumpayment'] },
      { key: 'interestAccrued', title: 'Interest Accrued', aliases: ['interestaccrued'] },
      { key: 'actualPayment', title: 'Actual Payment', aliases: ['actualpayment'] }
    ]
  },
  food: {
    title: 'Food Budget',
    sheetNames: ['foodbudget', 'food'],
    columns: [
      { key: 'store', title: 'Store Name', aliases: ['storename', 'store'] },
      { key: 'item', title: 'Item Description', aliases: ['itemdescription', 'item'] },
      { key: 'category', title: 'Category', aliases: ['category', 'gategory'] },
      { key: 'method', title: 'Payment Method', aliases: ['paymentmethod', 'method'] },
      { key: 'price', title: 'Price', aliases: ['price'] }
    ]
  }
};

const SECTIONS = Object.keys(IMPORT_SECTIONS) as ImportSection[];

/** Lowercase and strip everything but letters/digits so "Entry Name", "entry_name" and "ENTRYNAME" match. */
const normalize = (value: ImportCell): string => String(value ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');

const isBlank = (cell: ImportCell) => cell === null || cell === undefined || String(cell).trim() === '';

const toMonthKey = (year: number, month: number): string | null =>
  year >= 1900 && year <= 9999 && month >= 1 && month <= 12 ? `${year}-${String(month).padStart(2, '0')}` : null;

const fromDate = (date: Date) => (Number.isNaN(date.getTime()) ? null : toMonthKey(date.getUTCFullYear(), date.getUTCMonth() + 1));

const MONTH_LOOKUP = MONTH_NAMES.map((name) => name.slice(0, 3).toLowerCase());

/** Accepts Excel dates/serials, "2026-05", "2026-05-14", "05/2026", "01/05/2026", "May 2026", "May-26". */
export const parseMonthKey = (cell: ImportCell): string | null => {
  if (cell instanceof Date) return fromDate(cell);
  if (typeof cell === 'number') {
    // Excel date serial (days since 1899-12-30) when the cell isn't formatted as a date.
    return Number.isFinite(cell) && cell > 0 ? fromDate(new Date(Date.UTC(1899, 11, 30) + Math.floor(cell) * 86_400_000)) : null;
  }
  if (typeof cell !== 'string') return null;
  const text = cell.trim();

  const iso = text.match(/^(\d{4})[-/.](\d{1,2})(?:[-/.]\d{1,2})?$/);
  if (iso) return toMonthKey(Number(iso[1]), Number(iso[2]));

  const monthYear = text.match(/^(\d{1,2})[-/.](\d{4})$/);
  if (monthYear) return toMonthKey(Number(monthYear[2]), Number(monthYear[1]));

  // UK day-first dates typed as text, e.g. "01/05/2026" -> May 2026.
  const dayMonthYear = text.match(/^\d{1,2}[-/.](\d{1,2})[-/.](\d{4})$/);
  if (dayMonthYear) return toMonthKey(Number(dayMonthYear[2]), Number(dayMonthYear[1]));

  const named = text.match(/^([a-z]+)[\s\-/.,']*(\d{2}|\d{4})$/i);
  if (named) {
    const month = MONTH_LOOKUP.indexOf(named[1].slice(0, 3).toLowerCase()) + 1;
    const year = named[2].length === 2 ? 2000 + Number(named[2]) : Number(named[2]);
    return month > 0 ? toMonthKey(year, month) : null;
  }
  return null;
};

/** Money cell -> pounds rounded to pennies. Blank -> null; unparseable -> NaN. Supports "£1,200.50" and "(12.50)". */
export const parseAmount = (cell: ImportCell): number | null => {
  if (isBlank(cell)) return null;
  if (typeof cell === 'number') return Number.isFinite(cell) ? Math.round(cell * 100) / 100 : Number.NaN;
  if (typeof cell !== 'string') return Number.NaN;
  let text = cell.trim().replace(/[£$€,\s]/g, '');
  const negative = /^\(.*\)$/.test(text);
  if (negative) text = text.slice(1, -1);
  if (!/^-?\d*\.?\d+$/.test(text)) return Number.NaN;
  const value = Number(text) * (negative ? -1 : 1);
  return Math.round(value * 100) / 100;
};

export const parsePaymentMethod = (cell: ImportCell): PaymentMethod | null => {
  const text = normalize(cell);
  if (text.includes('credit')) return 'Credit';
  if (text.includes('cash') || text.includes('debit')) return 'Debit/Cash';
  return null;
};

const emptyImportedMonth = (): ImportedMonth => ({ inflows: [], outflows: [], savings: [], debt: [], food: [] });

const resolveSection = (sheetName: string): ImportSection | undefined => {
  const name = normalize(sheetName);
  return SECTIONS.find((section) => IMPORT_SECTIONS[section].sheetNames.includes(name));
};

type RowValues = Record<string, ImportCell>;

/** Builds the entry for one row, or returns an error message. Ids are assigned when merging. */
const buildEntry = (section: ImportSection, row: RowValues, monthKey: string): Entry | SavingsEntry | DebtEntry | FoodEntry | string => {
  const text = (key: string) => String(row[key] ?? '').trim();
  const amounts: Record<string, number> = {};
  for (const column of IMPORT_SECTIONS[section].columns) {
    if (['name', 'category', 'store', 'item', 'method'].includes(column.key)) continue;
    const value = parseAmount(row[column.key]);
    if (Number.isNaN(value)) return `${column.title} "${String(row[column.key])}" is not a number`;
    if (value !== null) amounts[column.key] = value;
  }

  if (section === 'food') {
    if (!text('item')) return 'Item Description is required';
    if (!text('category')) return 'Category is required';
    if (amounts.price === undefined) return 'Price is required';
    const method = parsePaymentMethod(row.method);
    if (!method) return `Payment Method "${text('method')}" must be cash, debit, or credit`;
    return { id: '', category: text('category'), store: text('store'), item: text('item'), method, price: amounts.price, date: `${monthKey}-01` };
  }

  if (!text('name')) return 'Entry Name is required';
  const amount = (key: string) => amounts[key] ?? 0;

  if (section === 'savings') {
    const category = text('category') ? (findCategory(text('category'), SAVINGS_CATEGORIES, SAVINGS_CATEGORY_ALIASES) ?? text('category')) : undefined;
    return {
      id: '', name: text('name'), ...(category && { category }),
      currentBalance: amount('currentBalance'), contribution: amount('contribution'),
      interestEarned: amount('interestEarned'), isRecurringContribution: false, isFixedInterestRate: false
    };
  }
  if (section === 'debt') {
    return {
      id: '', name: text('name'), currentBalance: amount('currentBalance'), minimumPayment: amount('minimumPayment'),
      interestAccrued: amount('interestAccrued'), actualPayment: amount('actualPayment')
    };
  }
  return {
    id: '', name: text('name'), category: text('category') || undefined,
    expected: amount('expected'), actual: amount('actual'),
    ...(section === 'outflows' && { tag: 'fixed' as const })
  };
};

/**
 * Converts workbook sheets into entries grouped by month. A sheet is only imported when its name
 * matches a section and its header row has every required column (plus Month); otherwise it's
 * reported in `skippedSheets`. Invalid rows are reported in `rowErrors` without blocking the rest.
 */
export const parseWorkbook = (sheets: WorkbookSheet[]): ParsedWorkbook => {
  const months: Record<string, ImportedMonth> = {};
  const skippedSheets: SkippedSheet[] = [];
  const rowErrors: RowError[] = [];

  for (const { sheet, data } of sheets) {
    const section = resolveSection(sheet);
    if (!section) {
      skippedSheets.push({ sheet, reason: 'Not an importable section' });
      continue;
    }

    const headerIndex = data.findIndex((row) => row.some((cell) => !isBlank(cell)));
    const headers = (data[headerIndex] || []).map(normalize);
    const required = [...IMPORT_SECTIONS[section].columns, MONTH_COLUMN];
    const columnIndex: Record<string, number> = {};
    const missing: string[] = [];
    for (const column of required) {
      const index = headers.findIndex((header) => column.aliases.includes(header));
      if (index < 0) {
        if (!column.optional) missing.push(column.title);
      }
      else columnIndex[column.key] = index;
    }
    if (missing.length > 0) {
      skippedSheets.push({ sheet, reason: `Missing columns: ${missing.join(', ')}` });
      continue;
    }

    data.slice(headerIndex + 1).forEach((cells, offset) => {
      if (cells.every(isBlank)) return;
      const rowNumber = headerIndex + offset + 2;
      const values: RowValues = {};
      Object.entries(columnIndex).forEach(([key, index]) => { values[key] = cells[index]; });

      const monthKey = parseMonthKey(values.month);
      if (!monthKey) {
        rowErrors.push({ sheet, row: rowNumber, reason: `Month "${String(values.month ?? '')}" is not a recognised month` });
        return;
      }
      const entry = buildEntry(section, values, monthKey);
      if (typeof entry === 'string') {
        rowErrors.push({ sheet, row: rowNumber, reason: entry });
        return;
      }
      months[monthKey] = months[monthKey] || emptyImportedMonth();
      (months[monthKey][section] as unknown[]).push(entry);
    });
  }

  return { months, skippedSheets, rowErrors };
};

const emptyMonthlyLedger = (): MonthlyLedger => ({ data: { inflows: [], outflows: [], savings: [], debt: [] }, goals: [], food: [] });

const duplicateKey = (section: ImportSection, entry: Entry | SavingsEntry | DebtEntry | FoodEntry): string => {
  if (section === 'food') {
    const food = entry as FoodEntry;
    return `${normalize(food.store)}|${normalize(food.item)}|${Number(food.price).toFixed(2)}`;
  }
  return normalize((entry as Entry).name);
};

/**
 * Adds imported entries to the ledger, skipping rows that already exist in that month. Matching is
 * count-based, so re-importing a file is a no-op while two genuine identical purchases both import.
 */
export const mergeImportedMonths = (
  ledger: GlobalLedger,
  months: Record<string, ImportedMonth>,
  makeId: () => string
): { ledger: GlobalLedger; summary: ImportSummary } => {
  const next: GlobalLedger = { ...ledger };
  const added: Record<ImportSection, number> = { inflows: 0, outflows: 0, savings: 0, debt: 0, food: 0 };
  let duplicates = 0;

  Object.keys(months).sort().forEach((monthKey) => {
    const existing = next[monthKey] || emptyMonthlyLedger();
    const month: MonthlyLedger = { ...existing, data: { ...existing.data }, food: [...(existing.food || [])] };

    SECTIONS.forEach((section) => {
      const current = (section === 'food' ? month.food : month.data[section] || []) as Array<Entry | SavingsEntry | DebtEntry | FoodEntry>;
      const available = new Map<string, number>();
      current.forEach((entry) => {
        const key = duplicateKey(section, entry);
        available.set(key, (available.get(key) || 0) + 1);
      });

      const additions = months[monthKey][section].filter((entry) => {
        const key = duplicateKey(section, entry);
        const remaining = available.get(key) || 0;
        if (remaining > 0) {
          available.set(key, remaining - 1);
          duplicates += 1;
          return false;
        }
        return true;
      }).map((entry) => ({ ...entry, id: makeId() }));

      added[section] += additions.length;
      if (section === 'food') month.food = [...current, ...additions] as FoodEntry[];
      else month.data = { ...month.data, [section]: [...current, ...additions] };
    });

    next[monthKey] = month;
  });

  return { ledger: next, summary: { added, duplicates, months: Object.keys(months).sort() } };
};
