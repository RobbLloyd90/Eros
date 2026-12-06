import { useState } from 'react';
import { MONTH_NAMES } from '../config';
import { IMPORT_SECTIONS, parseWorkbook, type ImportedMonth, type ImportSection, type ImportSummary, type ParsedWorkbook } from '../utils/spreadsheetImport';

export type ImportStatus = { tone: 'success' | 'warning' | 'error'; message: string; details: string[] };

const formatMonth = (monthKey: string) => {
  const [year, month] = monthKey.split('-');
  return `${MONTH_NAMES[Number(month) - 1]} ${year}`;
};

/** Turns a parse result + merge summary into a short message plus per-sheet/row detail lines. */
export const describeImport = (parsed: ParsedWorkbook, summary: ImportSummary | null): ImportStatus => {
  const details = [
    ...parsed.skippedSheets.map(({ sheet, reason }) => `Skipped sheet "${sheet}": ${reason}`),
    ...parsed.rowErrors.map(({ sheet, row, reason }) => `${sheet} row ${row}: ${reason}`),
    ...parsed.corrections.map(({ sheet, row, reason }) => `${sheet} row ${row}: ${reason}`)
  ];
  const totalAdded = summary ? Object.values(summary.added).reduce((sum, count) => sum + count, 0) : 0;

  if (!summary || (totalAdded === 0 && summary.duplicates === 0 && summary.updated === 0 && summary.filled === 0 && summary.removed === 0)) {
    return { tone: 'error', message: 'Nothing imported. Check the sheet names and column headers.', details };
  }

  const sections = (Object.keys(summary.added) as ImportSection[])
    .filter((section) => summary.added[section] > 0)
    .map((section) => `${summary.added[section]} ${IMPORT_SECTIONS[section].title}`);
  const plural = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;
  const changed = totalAdded + summary.updated + summary.filled + summary.removed;
  const parts = [
    totalAdded > 0 ? `Imported ${sections.join(', ')} into ${summary.months.map(formatMonth).join(', ')}.` : changed === 0 ? 'No new entries to import.' : '',
    summary.updated > 0 ? `Updated ${plural(summary.updated, 'existing savings/debt entry', 'existing savings/debt entries')}.` : '',
    summary.filled > 0 ? `Added ${plural(summary.filled, '0-value row')} for months where an account was missing.` : '',
    summary.removed > 0 ? `Removed ${plural(summary.removed, 'savings/debt entry', 'savings/debt entries')} not in the spreadsheet for those months.` : '',
    summary.duplicates > 0 ? `${plural(summary.duplicates, 'already-existing row')} skipped.` : ''
  ].filter(Boolean);

  const hasProblems = parsed.skippedSheets.length > 0 || parsed.rowErrors.length > 0;
  return { tone: hasProblems || changed === 0 ? 'warning' : 'success', message: parts.join(' '), details };
};

/** Reads an .xlsx workbook and imports its Incoming/Outgoings/Savings/Credit Debt/Food Budget sheets. */
export const useSpreadsheetImport = (importEntries: (months: Record<string, ImportedMonth>) => ImportSummary) => {
  const [status, setStatus] = useState<ImportStatus | null>(null);
  const [isImporting, setIsImporting] = useState(false);

  const importFile = async (file: File) => {
    setIsImporting(true);
    try {
      // Loaded on demand so the parser isn't part of the app's startup bundle.
      const { default: readXlsxFile } = await import('read-excel-file/browser');
      const sheets = await readXlsxFile(file);
      const parsed = parseWorkbook(sheets);
      const summary = Object.keys(parsed.months).length > 0 ? importEntries(parsed.months) : null;
      setStatus(describeImport(parsed, summary));
    } catch {
      setStatus({ tone: 'error', message: 'Could not read that file. Please choose an Excel (.xlsx) spreadsheet.', details: [] });
    } finally {
      setIsImporting(false);
    }
  };

  return { status, isImporting, importFile, clearStatus: () => setStatus(null) };
};
