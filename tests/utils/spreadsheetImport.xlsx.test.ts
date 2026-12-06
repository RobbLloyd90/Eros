/**
 * @jest-environment node
 */
import writeXlsxFile from 'write-excel-file/universal';
import readXlsxFile from 'read-excel-file/node';
import { parseWorkbook } from '../../src/utils/spreadsheetImport';

// Round-trips a real .xlsx through the same reader the app uses, so date cells, numeric cells,
// and sheet naming are verified against the actual file format rather than hand-built arrays.
describe('spreadsheet import with a real .xlsx file', () => {
  it('parses a generated workbook including Excel date cells', async () => {
    const may = { value: new Date(Date.UTC(2026, 4, 1)), type: Date, format: 'mmm yyyy' };
    const workbook = await writeXlsxFile([
      {
        sheet: 'Incoming',
        data: [
          ['Entry Name', 'Category', 'Expected', 'Actual', 'Month'].map((value) => ({ value })),
          [{ value: 'Salary' }, { value: 'Salary' }, { value: 2000 }, { value: 1999.99 }, may]
        ]
      },
      {
        sheet: 'Food Budget',
        data: [
          ['Store Name', 'Item Description', 'Category', 'Payment Method', 'Price', 'Month'].map((value) => ({ value })),
          [{ value: 'Cafe' }, { value: 'Latte' }, { value: 'Coffee' }, { value: 'Cash' }, { value: 3.4 }, { value: '2026-06' }]
        ]
      },
      { sheet: 'Notes', data: [[{ value: 'ignore me' }]] }
    ]).toArrayBuffer();

    const parsed = parseWorkbook(await readXlsxFile(Buffer.from(workbook)));

    expect(parsed.skippedSheets).toEqual([{ sheet: 'Notes', reason: 'Not an importable section' }]);
    expect(parsed.rowErrors).toEqual([]);
    expect(parsed.months['2026-05'].inflows).toEqual([
      { id: '', name: 'Salary', category: 'Salary', expected: 2000, actual: 1999.99 }
    ]);
    expect(parsed.months['2026-06'].food).toEqual([
      { id: '', category: 'Coffee', store: 'Cafe', item: 'Latte', method: 'Debit/Cash', price: 3.4, date: '2026-06-01' }
    ]);
  });
});
