import type { DebtEntry, Entry, FoodEntry, GlobalLedger, MonthlyLedger, PaymentMethod, SavingsEntry } from '../types';
import { MONTH_NAMES } from '../config';
import { findCategory } from './categories';
import { SAVINGS_CATEGORIES, SAVINGS_CATEGORY_ALIASES } from '../components/entryModal/constants';
import { debtIdentity, savingsIdentity } from './accountIdentity';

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
  /** Rows whose value was changed during import (e.g. a category typo fixed), for the summary. */
  corrections: RowError[];
};

export type ImportSummary = {
  added: Record<ImportSection, number>;
  /** Savings/debt rows that replaced an existing entry for the same account in that month. */
  updated: number;
  /** 0-value savings/debt rows added for months where an account was missing. */
  filled: number;
  /** Existing savings/debt entries removed because the spreadsheet's month didn't include them. */
  removed: number;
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
      interestEarned: amount('interestEarned')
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

type ParsedRow<T> = { monthKey: string; row: number; entry: T };

/** Shifts a YYYY-MM key by whole months. */
export const shiftMonthKey = (monthKey: string, delta: number): string => {
  const [year, month] = monthKey.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1 + delta, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
};

const levenshtein = (a: string, b: string): number => {
  const previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let diagonal = previous[0];
    previous[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const above = previous[j];
      previous[j] = Math.min(previous[j] + 1, previous[j - 1] + 1, diagonal + (a[i - 1] === b[j - 1] ? 0 : 1));
      diagonal = above;
    }
  }
  return previous[b.length];
};

const words = (value: string) => value.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);

/** True when every word of the shorter category closely matches a word of the longer one ("Reagular Saver" ~ "Regular Saver"). */
export const isSimilarCategory = (a: string, b: string): boolean => {
  const [shorter, longer] = [words(a), words(b)].sort((x, y) => x.length - y.length);
  if (shorter.length === 0) return false;
  const wordsMatch = (x: string, y: string) => levenshtein(x, y) <= (Math.max(x.length, y.length) >= 6 ? 2 : 1);
  return shorter.every((word) => longer.some((other) => wordsMatch(word, other)));
};

/**
 * Fixes savings category typos: a row's category is replaced when the same account name appears
 * in the month before or after with a similar, more common spelling that is absent from this
 * month. Two genuinely different accounts at the same bank in the same month are never merged.
 */
const fixSavingsCategoryTypos = (rows: Array<ParsedRow<SavingsEntry>>) => {
  const fixes: Array<{ row: number; from: string; to: string }> = [];
  const byName = new Map<string, Map<string, { label: string; months: Set<string> }>>();
  rows.forEach(({ monthKey, entry }) => {
    const categories = byName.get(normalize(entry.name)) ?? new Map();
    byName.set(normalize(entry.name), categories);
    const key = normalize(entry.category);
    const info = categories.get(key) ?? { label: entry.category ?? '', months: new Set<string>() };
    info.months.add(monthKey);
    categories.set(key, info);
  });

  rows.forEach(({ monthKey, row, entry }) => {
    if (!entry.category) return;
    const categories = byName.get(normalize(entry.name))!;
    const own = categories.get(normalize(entry.category))!;
    const neighbours = [shiftMonthKey(monthKey, -1), shiftMonthKey(monthKey, 1)];
    if (neighbours.some((month) => own.months.has(month))) return;

    const candidates = [...categories.entries()].filter(([key, info]) =>
      key !== normalize(entry.category) &&
      info.label &&
      !info.months.has(monthKey) &&
      info.months.size > own.months.size &&
      neighbours.some((month) => info.months.has(month)) &&
      isSimilarCategory(entry.category!, info.label)
    );
    if (candidates.length !== 1) return;
    const correct = candidates[0][1].label;
    fixes.push({ row, from: entry.category, to: correct });
    entry.category = correct;
  });
  return fixes;
};

/**
 * Keeps one row per account per month (savings = name + category, debt = name): the later row
 * wins. Mutates `rows` in place and returns the dropped rows for the summary.
 */
const collapseDuplicateAccounts = (section: 'savings' | 'debt', rows: Array<ParsedRow<SavingsEntry | DebtEntry>>) => {
  const identity = (entry: SavingsEntry | DebtEntry) =>
    section === 'savings' ? savingsIdentity(entry as SavingsEntry) : debtIdentity(entry as DebtEntry);
  const lastRow = new Map<string, ParsedRow<SavingsEntry | DebtEntry>>();
  rows.forEach((row) => lastRow.set(`${row.monthKey}|${identity(row.entry)}`, row));
  const dropped: Array<{ row: number; keptRow: number }> = [];
  for (let i = rows.length - 1; i >= 0; i--) {
    const kept = lastRow.get(`${rows[i].monthKey}|${identity(rows[i].entry)}`)!;
    if (kept !== rows[i]) {
      dropped.unshift({ row: rows[i].row, keptRow: kept.row });
      rows.splice(i, 1);
    }
  }
  return dropped;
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
  const corrections: RowError[] = [];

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

    const sheetRows: ParsedRow<Entry | SavingsEntry | DebtEntry | FoodEntry>[] = [];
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
      sheetRows.push({ monthKey, row: rowNumber, entry });
    });

    if (section === 'savings' || section === 'debt') {
      collapseDuplicateAccounts(section, sheetRows as Array<ParsedRow<SavingsEntry | DebtEntry>>).forEach(({ row, keptRow }) => {
        corrections.push({ sheet, row, reason: `Same account and month as row ${keptRow}; row ${keptRow} was used instead` });
      });
    }
    if (section === 'savings') {
      fixSavingsCategoryTypos(sheetRows as Array<ParsedRow<SavingsEntry>>).forEach(({ row, from, to }) => {
        corrections.push({ sheet, row, reason: `Category "${from}" corrected to "${to}" to match neighbouring months` });
      });
    }
    sheetRows.forEach(({ monthKey, entry }) => {
      months[monthKey] = months[monthKey] || emptyImportedMonth();
      (months[monthKey][section] as unknown[]).push(entry);
    });
  }

  return { months, skippedSheets, rowErrors, corrections };
};

const emptyMonthlyLedger = (): MonthlyLedger => ({ data: { inflows: [], outflows: [], savings: [], debt: [] }, goals: [], food: [] });

const duplicateKey = (section: ImportSection, entry: Entry | SavingsEntry | DebtEntry | FoodEntry): string => {
  if (section === 'food') {
    const food = entry as FoodEntry;
    return `${normalize(food.store)}|${normalize(food.item)}|${Number(food.price).toFixed(2)}`;
  }
  return normalize((entry as Entry).name);
};

type AccountSection = 'savings' | 'debt';
const ACCOUNT_SECTIONS: AccountSection[] = ['savings', 'debt'];
type AccountEntry = SavingsEntry | DebtEntry;

const accountIdentity = (section: AccountSection, entry: AccountEntry) =>
  section === 'savings' ? savingsIdentity(entry as SavingsEntry) : debtIdentity(entry as DebtEntry);

const zeroAccount = (section: AccountSection, template: AccountEntry): AccountEntry => {
  if (section === 'savings') {
    const { name, category } = template as SavingsEntry;
    return { id: '', name, ...(category && { category }), currentBalance: 0, contribution: 0, interestEarned: 0 };
  }
  return { id: '', name: template.name, currentBalance: 0, minimumPayment: 0, interestAccrued: 0, actualPayment: 0 };
};

/** Adds 0-value rows for every month from an account's first appearance to the last month of its sheet where it has no row. */
const fillAccountGaps = (
  months: Record<string, ImportedMonth>,
  section: AccountSection,
  zeroRows: Set<AccountEntry>
) => {
  const sectionMonths = Object.keys(months).filter((key) => months[key][section].length > 0).sort();
  if (sectionMonths.length === 0) return;
  const lastMonth = sectionMonths[sectionMonths.length - 1];

  const accounts = new Map<string, { first: string; template: AccountEntry }>();
  sectionMonths.forEach((monthKey) => {
    (months[monthKey][section] as AccountEntry[]).forEach((entry) => {
      const key = accountIdentity(section, entry);
      if (!accounts.has(key)) accounts.set(key, { first: monthKey, template: entry });
    });
  });

  accounts.forEach(({ first, template }, key) => {
    for (let monthKey = first; monthKey <= lastMonth; monthKey = shiftMonthKey(monthKey, 1)) {
      const inImport = (months[monthKey]?.[section] as AccountEntry[] | undefined)?.some((e) => accountIdentity(section, e) === key);
      if (inImport) continue;
      months[monthKey] = months[monthKey] || emptyImportedMonth();
      const zero = zeroAccount(section, template);
      zeroRows.add(zero);
      (months[monthKey][section] as AccountEntry[]).push(zero);
    }
  });
};

/**
 * Adds imported entries to the ledger.
 * - Incoming, Outgoings, Food: each row belongs only to its own month. Rows that already exist in
 *   that month are skipped (count-based), so re-importing a file is a no-op.
 * - Savings and Credit Debt: the spreadsheet is authoritative for every month it covers. That
 *   month's savings/debt become exactly the sheet's accounts (plus 0-value rows for accounts missing
 *   that month). An account already in the month (savings = name + category, debt = name) keeps its
 *   id and the user's settings; anything else is removed and tombstoned so carry-over from the
 *   previous month can't bring it back. One account keeps a single id across months.
 */
export const mergeImportedMonths = (
  ledger: GlobalLedger,
  importedMonths: Record<string, ImportedMonth>,
  makeId: () => string
): { ledger: GlobalLedger; summary: ImportSummary } => {
  const months: Record<string, ImportedMonth> = {};
  Object.entries(importedMonths).forEach(([key, month]) => {
    months[key] = { inflows: [...month.inflows], outflows: [...month.outflows], savings: [...month.savings], debt: [...month.debt], food: [...month.food] };
  });

  const zeroRows = new Set<AccountEntry>();
  ACCOUNT_SECTIONS.forEach((section) => fillAccountGaps(months, section, zeroRows));

  // Reuse the id an account already has in the ledger (latest month wins), else one new id per account.
  const accountIds: Record<AccountSection, Map<string, string>> = { savings: new Map(), debt: new Map() };
  Object.keys(ledger).sort().forEach((monthKey) => {
    ACCOUNT_SECTIONS.forEach((section) => {
      ((ledger[monthKey].data?.[section] || []) as AccountEntry[]).forEach((entry) => accountIds[section].set(accountIdentity(section, entry), entry.id));
    });
  });
  const idFor = (section: AccountSection, entry: AccountEntry) => {
    const key = accountIdentity(section, entry);
    if (!accountIds[section].has(key)) accountIds[section].set(key, makeId());
    return accountIds[section].get(key)!;
  };

  const next: GlobalLedger = { ...ledger };
  const added: Record<ImportSection, number> = { inflows: 0, outflows: 0, savings: 0, debt: 0, food: 0 };
  let duplicates = 0;
  let updated = 0;
  let filled = 0;
  let removed = 0;

  Object.keys(months).sort().forEach((monthKey) => {
    const existing = next[monthKey] || emptyMonthlyLedger();
    const month: MonthlyLedger = { ...existing, data: { ...existing.data }, food: [...(existing.food || [])] };

    const tombstones = new Set(month.removedIds || []);
    const keptAccountIds = new Set<string>();
    ACCOUNT_SECTIONS.forEach((section) => {
      const rows = months[monthKey][section] as AccountEntry[];
      if (rows.length === 0) return;
      const existingEntries = (month.data[section] || []) as AccountEntry[];
      const replacement: AccountEntry[] = [];

      rows.forEach((entry) => {
        const key = accountIdentity(section, entry);
        const match = existingEntries.find((e) => accountIdentity(section, e) === key);
        if (match) {
          replacement.push({ ...match, ...entry, id: match.id });
          updated += 1;
          return;
        }
        const defaults = section === 'savings' ? { isRecurringContribution: false, isFixedInterestRate: false } : {};
        replacement.push({ ...defaults, ...entry, id: idFor(section, entry) } as AccountEntry);
        if (zeroRows.has(entry)) filled += 1;
        else added[section] += 1;
      });

      const keptIds = new Set(replacement.map((e) => e.id));
      keptIds.forEach((id) => keptAccountIds.add(id));
      existingEntries.forEach((e) => {
        if (keptIds.has(e.id)) return;
        tombstones.add(e.id);
        removed += 1;
      });
      // Block anything in the previous month that isn't in this month's sheet from being carried in.
      const previousKey = Object.keys(next).filter((key) => key < monthKey).sort().pop();
      ((previousKey && next[previousKey].data?.[section]) || []).forEach((e) => {
        if (!keptIds.has(e.id)) tombstones.add(e.id);
      });

      month.data = { ...month.data, [section]: replacement };
    });
    keptAccountIds.forEach((id) => tombstones.delete(id));
    if (tombstones.size > 0 || month.removedIds) month.removedIds = Array.from(tombstones);

    (['inflows', 'outflows', 'food'] as const).forEach((section) => {
      const current = (section === 'food' ? month.food : month.data[section] || []) as Array<Entry | FoodEntry>;
      const available = new Map<string, number>();
      current.forEach((entry) => {
        const key = duplicateKey(section, entry);
        available.set(key, (available.get(key) || 0) + 1);
      });

      const additions = (months[monthKey][section] as Array<Entry | FoodEntry>).filter((entry) => {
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
      else month.data = { ...month.data, [section]: [...current, ...additions] as Entry[] };
    });

    next[monthKey] = month;
  });

  return { ledger: next, summary: { added, updated, filled, removed, duplicates, months: Object.keys(months).sort() } };
};
