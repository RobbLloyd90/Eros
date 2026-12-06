import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import readXlsxFile from 'read-excel-file/browser';
import { describeImport, useSpreadsheetImport } from '../../src/hooks/useSpreadsheetImport';
import type { ParsedWorkbook } from '../../src/utils/spreadsheetImport';

jest.mock('read-excel-file/browser', () => ({ __esModule: true, default: jest.fn() }));

const mockRead = readXlsxFile as unknown as jest.Mock;
const noAdds = { inflows: 0, outflows: 0, savings: 0, debt: 0, food: 0 };
const emptyParse: ParsedWorkbook = { months: {}, skippedSheets: [], rowErrors: [], corrections: [] };

describe('describeImport', () => {
  it('summarises added sections and months as a success', () => {
    expect(describeImport(emptyParse, {
      added: { ...noAdds, inflows: 2, food: 3 }, updated: 0, filled: 0, removed: 0, duplicates: 0, months: ['2026-05', '2026-06']
    })).toEqual({ tone: 'success', message: 'Imported 2 Incoming, 3 Food Budget into MAY 2026, JUN 2026.', details: [] });
  });

  it('warns about skipped duplicates, sheets, and rows', () => {
    const parsed: ParsedWorkbook = {
      months: {},
      skippedSheets: [{ sheet: 'Notes', reason: 'Not an importable section' }],
      rowErrors: [{ sheet: 'Savings', row: 4, reason: 'Entry Name is required' }],
      corrections: []
    };
    expect(describeImport(parsed, { added: { ...noAdds, savings: 1 }, updated: 0, filled: 0, removed: 0, duplicates: 1, months: ['2026-05'] })).toEqual({
      tone: 'warning',
      message: 'Imported 1 Savings into MAY 2026. 1 already-existing row skipped.',
      details: ['Skipped sheet "Notes": Not an importable section', 'Savings row 4: Entry Name is required']
    });
  });

  it('reports updated accounts, 0-value rows, and corrected typos', () => {
    const parsed: ParsedWorkbook = {
      ...emptyParse,
      corrections: [{ sheet: 'Savings', row: 3, reason: 'Category "Reguler Saver" corrected to "Regular Saver" to match neighbouring months' }]
    };
    expect(describeImport(parsed, { added: noAdds, updated: 1, filled: 2, removed: 0, duplicates: 0, months: ['2026-05'] })).toEqual({
      tone: 'success',
      message: 'Updated 1 existing savings/debt entry. Added 2 0-value rows for months where an account was missing.',
      details: ['Savings row 3: Category "Reguler Saver" corrected to "Regular Saver" to match neighbouring months']
    });
    expect(describeImport(emptyParse, { added: noAdds, updated: 3, filled: 1, removed: 0, duplicates: 0, months: ['2026-05'] }).message)
      .toBe('Updated 3 existing savings/debt entries. Added 1 0-value row for months where an account was missing.');
  });

  it('reports entries removed because the sheet replaced them', () => {
    expect(describeImport(emptyParse, { added: noAdds, updated: 0, filled: 0, removed: 1, duplicates: 0, months: ['2026-05'] }).message)
      .toBe('Removed 1 savings/debt entry not in the spreadsheet for those months.');
    expect(describeImport(emptyParse, { added: noAdds, updated: 0, filled: 0, removed: 2, duplicates: 0, months: ['2026-05'] }).tone).toBe('success');
  });

  it('warns when every row already existed', () => {
    expect(describeImport(emptyParse, { added: noAdds, updated: 0, filled: 0, removed: 0, duplicates: 3, months: ['2026-05'] })).toEqual({
      tone: 'warning', message: 'No new entries to import. 3 already-existing rows skipped.', details: []
    });
  });

  it('errors when nothing could be imported', () => {
    expect(describeImport(emptyParse, null).tone).toBe('error');
    expect(describeImport(emptyParse, { added: noAdds, updated: 0, filled: 0, removed: 0, duplicates: 0, months: [] }).message)
      .toBe('Nothing imported. Check the sheet names and column headers.');
  });
});

describe('useSpreadsheetImport', () => {
  let root: Root;
  let result: ReturnType<typeof useSpreadsheetImport>;
  const importEntries = jest.fn();
  const file = new File(['x'], 'budget.xlsx');

  beforeEach(() => {
    root = createRoot(document.createElement('div'));
    function Harness() {
      result = useSpreadsheetImport(importEntries);
      return null;
    }
    act(() => root.render(React.createElement(Harness)));
  });

  afterEach(() => act(() => root.unmount()));

  it('reads the workbook, imports parsed months, and reports the result', async () => {
    mockRead.mockResolvedValue([{
      sheet: 'Incoming',
      data: [['Entry Name', 'Category', 'Expected', 'Actual', 'Month'], ['Salary', '', 2000, 2000, '2026-05']]
    }]);
    importEntries.mockReturnValue({ added: { ...noAdds, inflows: 1 }, updated: 0, filled: 0, removed: 0, duplicates: 0, months: ['2026-05'] });

    await act(async () => { await result.importFile(file); });

    expect(mockRead).toHaveBeenCalledWith(file);
    expect(importEntries).toHaveBeenCalledWith({ '2026-05': expect.objectContaining({ inflows: [expect.objectContaining({ name: 'Salary' })] }) });
    expect(result.status).toEqual(expect.objectContaining({ tone: 'success' }));
    expect(result.isImporting).toBe(false);

    act(() => result.clearStatus());
    expect(result.status).toBeNull();
  });

  it('does not touch the ledger when no sheet is importable', async () => {
    mockRead.mockResolvedValue([{ sheet: 'Notes', data: [['hello']] }]);
    await act(async () => { await result.importFile(file); });
    expect(importEntries).not.toHaveBeenCalled();
    expect(result.status).toEqual(expect.objectContaining({ tone: 'error', details: ['Skipped sheet "Notes": Not an importable section'] }));
  });

  it('reports unreadable files and shows progress while reading', async () => {
    let reject!: (error: Error) => void;
    mockRead.mockReturnValue(new Promise((_, r) => { reject = r; }));
    let pending!: Promise<void>;
    act(() => { pending = result.importFile(file); });
    expect(result.isImporting).toBe(true);

    await act(async () => { reject(new Error('not a zip')); await pending; });
    expect(result.isImporting).toBe(false);
    expect(result.status).toEqual({ tone: 'error', message: 'Could not read that file. Please choose an Excel (.xlsx) spreadsheet.', details: [] });
  });
});
