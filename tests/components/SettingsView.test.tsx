import React, { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { SettingsView } from '../../src/components/SettingsView';

let mockAppState: any;
let mockAuth: any;
let mockNative = false;
const mockWriteFile = jest.fn();
const mockShare = jest.fn();
jest.mock('../../src/context/AppStateContext', () => ({ useAppState: () => mockAppState }));
const mockReadXlsx = jest.fn();
jest.mock('read-excel-file/browser', () => ({ __esModule: true, default: (...args: any[]) => mockReadXlsx(...args) }));
jest.mock('../../src/context/AuthContext', () => ({ useAuth: () => mockAuth }));
jest.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => mockNative } }));
jest.mock('@capacitor/filesystem', () => ({
  Filesystem: { writeFile: (...args: any[]) => mockWriteFile(...args) },
  Directory: { Cache: 'CACHE' }, Encoding: { UTF8: 'utf8' }
}));
jest.mock('@capacitor/share', () => ({ Share: { share: (...args: any[]) => mockShare(...args) } }));
jest.mock('framer-motion', () => ({
  motion: { div: ({ children, initial, animate, exit, ...props }: any) => <div {...props}>{children}</div> }
}));

const tStyle = {
  colors: { primary: '#fff', secondary: '#999', pos: '#0f0', neg: '#f00', metricBg: '#222' },
  bladeContainer: () => ({})
};
const clickText = (host: HTMLElement, text: string) => {
  const button = Array.from(host.querySelectorAll('button')).find((b) => b.textContent?.includes(text))!;
  act(() => button.dispatchEvent(new MouseEvent('click', { bubbles: true })));
};

describe('SettingsView', () => {
  let host: HTMLDivElement;
  let root: Root;
  let anchorClick: jest.SpyInstance;

  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-12-05T12:00:00Z'));
    host = document.createElement('div'); root = createRoot(host);
    mockNative = false;
    mockAppState = {
      theme: 'cybercore', tStyle, isLight: false, handleThemeChange: jest.fn(),
      privacySettings: { savings: 'on', credit: 'on' }, setPrivacySettings: jest.fn(),
      importEntries: jest.fn(() => ({ added: { inflows: 1, outflows: 0, savings: 0, debt: 0, food: 0 }, updated: 0, filled: 0, removed: 0, duplicates: 0, months: ['2026-05'] }))
    };
    mockAuth = {
      currentUser: { id: 'u1', name: 'Alice Smith' }, logout: jest.fn(), deleteAccount: jest.fn(),
      enrollBiometrics: jest.fn().mockResolvedValue({ success: true }), removeBiometrics: jest.fn(),
      exportUserData: jest.fn(() => ({ version: 1, profile: { id: 'u1' }, ledger: {} })),
      importUserData: jest.fn(() => ({ name: 'Restored User' }))
    };
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: jest.fn(() => 'blob:backup') });
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: jest.fn() });
    anchorClick = jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    mockWriteFile.mockResolvedValue({ uri: 'file://backup.json' });
    mockShare.mockResolvedValue(undefined);
  });
  afterEach(() => {
    act(() => root.unmount());
    anchorClick.mockRestore();
    jest.useRealTimers();
  });

  const render = () => act(() => root.render(<SettingsView />));

  it('updates themes and each privacy setting', () => {
    render();
    clickText(host, 'NOTHING GLOW');
    expect(mockAppState.handleThemeChange).toHaveBeenCalledWith('nothing_glow');
    const selects = host.querySelectorAll('select');
    act(() => {
      selects[0].value = 'blurred';
      selects[0].dispatchEvent(new Event('change', { bubbles: true }));
      selects[1].value = 'off';
      selects[1].dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(mockAppState.setPrivacySettings).toHaveBeenNthCalledWith(1, { savings: 'blurred', credit: 'on' });
    expect(mockAppState.setPrivacySettings).toHaveBeenNthCalledWith(2, { savings: 'on', credit: 'off' });
  });

  it('sets up biometrics, showing progress, and never mentions FIDO', async () => {
    let resolve!: (value: unknown) => void;
    mockAuth.enrollBiometrics.mockReturnValue(new Promise((r) => { resolve = r; }));
    render();
    expect(host.textContent).not.toMatch(/fido/i);
    expect(host.textContent).toContain('OFF: SIGN IN WITH YOUR PIN');
    clickText(host, 'SET UP BIOMETRICS');
    expect(host.textContent).toContain('Follow the prompt on your device...');
    const button = Array.from(host.querySelectorAll('button')).find((b) => b.textContent?.includes('WAITING FOR FINGERPRINT'))!;
    expect(button.disabled).toBe(true);
    await act(async () => { resolve({ success: true }); });
    expect(host.textContent).toContain('Biometrics is on. You can now sign in with your fingerprint.');
  });

  it('shows the reason when biometric setup fails', async () => {
    mockAuth.enrollBiometrics.mockResolvedValue({ success: false, message: 'No fingerprint is set up on this device.' });
    render();
    await act(async () => { clickText(host, 'SET UP BIOMETRICS'); });
    expect(host.querySelector('[role="status"]')?.textContent).toBe('No fingerprint is set up on this device.');
  });

  it('shows biometrics as on and lets the user turn it off', () => {
    mockAuth.currentUser = { ...mockAuth.currentUser, biometricCredential: { method: 'native' } };
    render();
    expect(host.textContent).toContain('ON: SIGN IN WITH YOUR FINGERPRINT');
    clickText(host, 'REMOVE BIOMETRICS');
    expect(mockAuth.removeBiometrics).toHaveBeenCalled();
    expect(host.textContent).toContain('Biometrics turned off. Sign in with your PIN.');
  });

  it('requires explicit deletion confirmation and supports logout', () => {
    render();
    clickText(host, 'PURGE ACCOUNT');
    expect(mockAuth.deleteAccount).not.toHaveBeenCalled();
    expect(host.textContent).toContain('WARNING:');
    clickText(host, 'CONFIRM DELETION');
    expect(mockAuth.deleteAccount).toHaveBeenCalledWith('u1');
    clickText(host, 'LOGOUT');
    expect(mockAuth.logout).toHaveBeenCalled();
  });

  it('downloads a dated backup in web environments', () => {
    render();
    clickText(host, 'EXPORT MY DATA');
    expect(mockAuth.exportUserData).toHaveBeenCalledWith('u1');
    expect(URL.createObjectURL).toHaveBeenCalled();
    expect(anchorClick).toHaveBeenCalled();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:backup');
  });

  it('writes and shares a backup on native platforms', async () => {
    mockNative = true;
    render();
    await act(async () => clickText(host, 'EXPORT MY DATA'));
    expect(mockWriteFile).toHaveBeenCalledWith(expect.objectContaining({
      path: 'eros-backup-alice-smith-2026-12-05.json', directory: 'CACHE', encoding: 'utf8'
    }));
    expect(mockShare).toHaveBeenCalledWith(expect.objectContaining({ url: 'file://backup.json' }));
  });

  it('reports native export failures and clears the message later', async () => {
    mockNative = true;
    mockWriteFile.mockRejectedValueOnce(new Error('disk unavailable'));
    render();
    await act(async () => clickText(host, 'EXPORT MY DATA'));
    expect(host.textContent).toContain('Export failed');
    act(() => jest.advanceTimersByTime(6000));
    expect(host.textContent).not.toContain('Export failed');
  });

  it('places Import above export and imports a chosen spreadsheet', async () => {
    render();
    const buttons = Array.from(host.querySelectorAll('button')).map((b) => b.textContent?.trim());
    expect(buttons.indexOf('Import')).toBeGreaterThanOrEqual(0);
    expect(buttons.indexOf('Import')).toBe(buttons.indexOf('EXPORT MY DATA') - 1);

    const input = host.querySelector('input[aria-label="Import spreadsheet"]') as HTMLInputElement;
    expect(input.accept).toContain('.xlsx');
    const pickerClick = jest.spyOn(input, 'click').mockImplementation(() => {});
    clickText(host, 'Import');
    expect(pickerClick).toHaveBeenCalled();

    mockReadXlsx.mockResolvedValue([{
      sheet: 'Incoming',
      data: [['Entry Name', 'Category', 'Expected', 'Actual', 'Month'], ['Salary', '', 2000, 2000, '2026-05'], ['', '', 1, 1, '2026-05']]
    }]);
    const file = new File(['x'], 'budget.xlsx');
    Object.defineProperty(input, 'files', { configurable: true, value: [file] });
    await act(async () => { input.dispatchEvent(new Event('change', { bubbles: true })); await Promise.resolve(); });

    expect(mockReadXlsx).toHaveBeenCalledWith(file);
    expect(mockAppState.importEntries).toHaveBeenCalledWith({ '2026-05': expect.objectContaining({ inflows: [expect.objectContaining({ name: 'Salary' })] }) });
    const status = host.querySelector('[role="status"]')!;
    expect(status.textContent).toContain('Imported 1 Incoming into MAY 2026.');
    expect(status.textContent).toContain('Incoming row 3: Entry Name is required');
  });

  it('ignores a cancelled spreadsheet picker', () => {
    render();
    const input = host.querySelector('input[aria-label="Import spreadsheet"]') as HTMLInputElement;
    Object.defineProperty(input, 'files', { configurable: true, value: [] });
    act(() => { input.dispatchEvent(new Event('change', { bubbles: true })); });
    expect(mockReadXlsx).not.toHaveBeenCalled();
    expect(host.querySelector('[role="status"]')).toBeNull();
  });

  it('imports valid backups and reports corrupted files', async () => {
    render();
    const input = host.querySelector('input[accept*="json"]') as HTMLInputElement;
    const dispatchFile = async (file: any) => {
      Object.defineProperty(input, 'files', { configurable: true, value: [file] });
      await act(async () => { input.dispatchEvent(new Event('change', { bubbles: true })); await Promise.resolve(); });
    };
    await dispatchFile({ text: () => Promise.resolve('{"version":1}') });
    expect(mockAuth.importUserData).toHaveBeenCalledWith({ version: 1 });
    expect(host.textContent).toContain('Restored "Restored User"');

    await dispatchFile({ text: () => Promise.resolve('not json') });
    expect(host.textContent).toContain('Import failed: invalid or corrupted backup file.');
  });
});
