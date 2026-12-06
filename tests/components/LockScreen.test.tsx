import React, { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { LockScreen } from '../../src/components/LockScreen';

let mockAuth: any;
jest.mock('../../src/context/AuthContext', () => ({ useAuth: () => mockAuth }));
jest.mock('../../src/components/GlobalStyles', () => ({ GlobalStyles: () => null }));

const setInput = (input: HTMLInputElement, value: string) => {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
  setter.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
};
const clickText = (host: HTMLElement, text: string) => {
  const button = Array.from(host.querySelectorAll('button')).find((b) => b.textContent?.includes(text))!;
  act(() => button.dispatchEvent(new MouseEvent('click', { bubbles: true })));
};

describe('LockScreen', () => {
  let host: HTMLDivElement;
  let root: Root;
  beforeEach(() => {
    host = document.createElement('div'); root = createRoot(host);
    mockAuth = {
      users: {}, usersLoaded: true, loginWithPin: jest.fn(), loginWithBiometrics: jest.fn(),
      registerUser: jest.fn()
    };
  });
  afterEach(() => act(() => root.unmount()));

  it('shows no content until users load and defaults new installations to registration', () => {
    mockAuth.usersLoaded = false;
    act(() => root.render(<LockScreen />));
    expect(host.textContent).toBe('');
    mockAuth.usersLoaded = true;
    act(() => root.render(<LockScreen />));
    expect(host.textContent).toContain('INITIALIZE NEW USER');
  });

  it('validates registration and creates an aero profile from valid input', () => {
    act(() => root.render(<LockScreen />));
    const inputs = host.querySelectorAll('input');
    act(() => { setInput(inputs[0], 'A'); setInput(inputs[1], '123'); });
    clickText(host, 'CREATE & ENTER');
    expect(host.textContent).toContain('Name > 2 chars, PIN >= 4 digits.');
    expect(mockAuth.registerUser).not.toHaveBeenCalled();

    act(() => { setInput(inputs[0], 'Alice'); setInput(inputs[1], '1234'); });
    clickText(host, 'CREATE & ENTER');
    expect(mockAuth.registerUser).toHaveBeenCalledWith('Alice', '1234', 'aero_g3');
    expect(host.textContent).toContain('SELECT PROFILE');
  });

  it('supports manual create mode for existing users', () => {
    mockAuth.users = { u1: { id: 'u1', name: 'Alice' } };
    act(() => root.render(<LockScreen />));
    expect(host.textContent).toContain('ALICE');
    clickText(host, 'ADD SECURE USER');
    expect(host.textContent).toContain('INITIALIZE NEW USER');
    clickText(host, 'CANCEL');
    expect(host.textContent).toContain('SELECT PROFILE');
  });

  it('submits a selected user PIN and surfaces a failed login', () => {
    mockAuth.users = { u1: { id: 'u1', name: 'Alice' } };
    mockAuth.loginWithPin.mockReturnValue(false);
    act(() => root.render(<LockScreen />));
    clickText(host, 'ALICE');
    act(() => setInput(host.querySelector('input')!, '9999'));
    clickText(host, 'UNLOCK');
    expect(mockAuth.loginWithPin).toHaveBeenCalledWith('u1', '9999');
    expect(host.textContent).toContain('Invalid PIN');
  });

  it('submits on Enter and clears login state when switching users', () => {
    mockAuth.users = { u1: { id: 'u1', name: 'Alice' } };
    mockAuth.loginWithPin.mockReturnValue(false);
    act(() => root.render(<LockScreen />));
    clickText(host, 'ALICE');
    const input = host.querySelector('input')!;
    act(() => {
      setInput(input, '1234');
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    });
    expect(mockAuth.loginWithPin).toHaveBeenCalledWith('u1', '1234');
    expect(host.textContent).toContain('Invalid PIN');
    clickText(host, 'SWITCH USER');
    expect(host.textContent).toContain('SELECT PROFILE');
    clickText(host, 'ALICE');
    expect((host.querySelector('input') as HTMLInputElement).value).toBe('');
    expect(host.textContent).not.toContain('Invalid PIN');
  });

  const biometricButton = () => host.querySelector('[aria-label="Sign in with biometrics"]') as HTMLButtonElement | null;
  const profileButton = () => Array.from(host.querySelectorAll('button')).find((b) => b.textContent?.includes('ALICE'))!;

  it('shows a biometrics icon only on profiles that set it up, and goes straight to the PIN otherwise', () => {
    mockAuth.users = { u1: { id: 'u1', name: 'Alice' }, u2: { id: 'u2', name: 'Bob', biometricCredential: { method: 'native' } } };
    act(() => root.render(<LockScreen />));
    const rows = Array.from(host.querySelectorAll('button')).filter((b) => /ALICE|BOB/.test(b.textContent || ''));
    expect(rows.map((b) => !!b.querySelector('[aria-label="Biometrics set up"]'))).toEqual([false, true]);

    clickText(host, 'ALICE');
    expect(mockAuth.loginWithBiometrics).not.toHaveBeenCalled();
    expect(host.querySelector('input[placeholder="ENTER PIN"]')).not.toBeNull();
    expect(biometricButton()).toBeNull();
  });

  it('opens the biometric prompt as soon as an enrolled profile is tapped', async () => {
    mockAuth.users = { u1: { id: 'u1', name: 'Alice', biometricCredential: { method: 'native' } } };
    let resolve!: (value: unknown) => void;
    mockAuth.loginWithBiometrics.mockReturnValue(new Promise((r) => { resolve = r; }));
    act(() => root.render(<LockScreen />));
    act(() => profileButton().click());

    expect(mockAuth.loginWithBiometrics).toHaveBeenCalledWith('u1');
    expect(host.textContent).toContain('Waiting for biometrics...');
    expect(host.querySelector('input[placeholder="ENTER PIN"]')).toBeNull();
    await act(async () => { resolve({ success: true }); });
    expect(mockAuth.loginWithBiometrics).toHaveBeenCalledTimes(1);
  });

  it('signs in profiles saved with the old biometrics field', async () => {
    mockAuth.users = { u1: { id: 'u1', name: 'Alice', fidoCredential: { rawId: 'key' } } };
    mockAuth.loginWithBiometrics.mockResolvedValue({ success: true });
    act(() => root.render(<LockScreen />));
    await act(async () => { profileButton().click(); });
    expect(mockAuth.loginWithBiometrics).toHaveBeenCalledWith('u1');
  });

  it('offers to retry or use the PIN when biometrics is cancelled or fails', async () => {
    mockAuth.users = { u1: { id: 'u1', name: 'Alice', biometricCredential: { method: 'native' } } };
    mockAuth.loginWithBiometrics.mockResolvedValue({ success: false, message: 'Biometrics cancelled.' });
    act(() => root.render(<LockScreen />));
    await act(async () => { profileButton().click(); });

    const dialog = host.querySelector('[role="alertdialog"]')!;
    expect(dialog.textContent).toContain("BIOMETRICS DIDN'T WORK");
    expect(dialog.textContent).toContain('Biometrics cancelled.');
    expect(host.querySelector('input[placeholder="ENTER PIN"]')).toBeNull();

    mockAuth.loginWithBiometrics.mockResolvedValueOnce({ success: false, message: 'Fingerprint not recognised.' });
    await act(async () => { clickText(host, 'TRY BIOMETRICS AGAIN'); });
    expect(mockAuth.loginWithBiometrics).toHaveBeenCalledTimes(2);
    expect(host.querySelector('[role="alertdialog"]')!.textContent).toContain('Fingerprint not recognised.');

    clickText(host, 'USE PIN INSTEAD');
    expect(host.querySelector('[role="alertdialog"]')).toBeNull();
    expect(host.querySelector('input[placeholder="ENTER PIN"]')).not.toBeNull();

    mockAuth.loginWithBiometrics.mockResolvedValueOnce({ success: true });
    await act(async () => { biometricButton()!.click(); });
    expect(mockAuth.loginWithBiometrics).toHaveBeenCalledTimes(3);
  });

  it('can switch user from the failure screen', async () => {
    mockAuth.users = { u1: { id: 'u1', name: 'Alice', biometricCredential: { method: 'native' } } };
    mockAuth.loginWithBiometrics.mockResolvedValue({ success: false, message: 'Biometrics cancelled.' });
    act(() => root.render(<LockScreen />));
    await act(async () => { profileButton().click(); });
    clickText(host, 'SWITCH USER');
    expect(host.textContent).toContain('SELECT PROFILE');
    await act(async () => { profileButton().click(); });
    expect(mockAuth.loginWithBiometrics).toHaveBeenCalledTimes(2);
  });
});
