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

  it('offers biometrics only for profiles that set it up', () => {
    mockAuth.users = { u1: { id: 'u1', name: 'Alice' } };
    act(() => root.render(<LockScreen />));
    clickText(host, 'ALICE');
    expect(biometricButton()).toBeNull();
  });

  it('signs in with biometrics, including profiles saved with the old field', async () => {
    mockAuth.users = { u1: { id: 'u1', name: 'Alice', fidoCredential: { rawId: 'key' } } };
    mockAuth.loginWithBiometrics.mockResolvedValue({ success: true });
    act(() => root.render(<LockScreen />));
    clickText(host, 'ALICE');
    await act(async () => { biometricButton()!.click(); });
    expect(mockAuth.loginWithBiometrics).toHaveBeenCalledWith('u1');
    expect(host.textContent).not.toContain('Biometrics');
  });

  it('shows why biometric sign-in failed and disables the button while waiting', async () => {
    mockAuth.users = { u1: { id: 'u1', name: 'Alice', biometricCredential: { method: 'native' } } };
    let resolve!: (value: unknown) => void;
    mockAuth.loginWithBiometrics.mockReturnValue(new Promise((r) => { resolve = r; }));
    act(() => root.render(<LockScreen />));
    clickText(host, 'ALICE');
    act(() => { biometricButton()!.click(); });
    expect(biometricButton()!.disabled).toBe(true);
    await act(async () => { resolve({ success: false, message: 'Fingerprint not recognised.' }); });
    expect(host.textContent).toContain('Fingerprint not recognised.');
    expect(biometricButton()!.disabled).toBe(false);
  });
});
