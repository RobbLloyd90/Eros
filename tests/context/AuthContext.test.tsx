import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import type { UserProfile } from '../../src/types';

const db = {
  getUsers: jest.fn(),
  saveUser: jest.fn(),
  deleteUser: jest.fn(),
  getLedger: jest.fn(() => ({})),
  saveLedger: jest.fn(),
  exportUser: jest.fn(),
  importUser: jest.fn()
};
const WebAuthnAPI = { authenticate: jest.fn(), register: jest.fn() };
const loadAuthContext = () => {
  const fs = require('fs') as typeof import('fs');
  const path = require('path') as typeof import('path');
  const babel = require('@babel/core') as typeof import('@babel/core');
  const source = fs.readFileSync(path.resolve(process.cwd(), 'src/context/AuthContext.tsx'), 'utf8');
  const transformed = babel.transformSync(source, {
    filename: 'AuthContext.tsx',
    presets: [
      [require.resolve('@babel/preset-env'), { targets: { node: 'current' } }],
      [require.resolve('@babel/preset-react'), { runtime: 'automatic' }],
      require.resolve('@babel/preset-typescript')
    ],
    plugins: [({ types }: { types: typeof import('@babel/types') }) => ({
      visitor: {
        MetaProperty(metaPath: { replaceWith: (node: unknown) => void }) {
          metaPath.replaceWith(types.objectExpression([
            types.objectProperty(types.identifier('env'), types.objectExpression([
              types.objectProperty(types.identifier('DEV'), types.booleanLiteral(false))
            ]))
          ]));
        }
      }
    })]
  })?.code;
  const module = { exports: {} as Record<string, unknown> };
  const localRequire = (id: string) => {
    if (id === '../storage/database') return { db };
    if (id === '../utils/webauthn') return { WebAuthnAPI };
    if (id === '../useEffects/useAuthEffects') {
      return {
        useLoadUsersEffect(setUsers: (value: unknown) => void, setLoaded: (value: boolean) => void) {
          React.useEffect(() => {
            setUsers(db.getUsers());
            setLoaded(true);
          }, [setUsers, setLoaded]);
        }
      };
    }
    return require(id);
  };
  new Function('require', 'module', 'exports', transformed ?? '')(localRequire, module, module.exports);
  return module.exports as {
    AuthProvider: React.FC<{ children: React.ReactNode }>;
    useAuth: () => any;
  };
};
const { AuthProvider, useAuth } = loadAuthContext();

const storedUser = (overrides: Partial<UserProfile> = {}): UserProfile => ({
  id: 'u1',
  name: 'Ada',
  pinHash: btoa('os_finance_2468'),
  theme: 'bondi',
  createdAt: '2020-01-01T00:00:00.000Z',
  ...overrides
});

describe('AuthContext', () => {
  let root: Root;
  let container: HTMLDivElement;
  let auth: ReturnType<typeof useAuth>;
  let users: Record<string, UserProfile>;
  let consoleError: jest.SpyInstance;

  const mount = () => {
    function Consumer() {
      auth = useAuth();
      return null;
    }
    act(() => root.render(<AuthProvider><Consumer /></AuthProvider>));
  };

  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-05-15T12:00:00.000Z'));
    users = { u1: storedUser() };
    (db.getUsers as jest.Mock).mockImplementation(() => ({ ...users }));
    (db.saveUser as jest.Mock).mockImplementation((profile: UserProfile) => { users[profile.id] = profile; });
    (db.deleteUser as jest.Mock).mockImplementation((id: string) => { delete users[id]; });
    container = document.createElement('div');
    root = createRoot(container);
    consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    act(() => root.unmount());
    consoleError.mockRestore();
    jest.useRealTimers();
  });

  it('throws when useAuth is called outside its provider', () => {
    function Consumer() {
      useAuth();
      return null;
    }
    expect(() => act(() => root.render(<Consumer />))).toThrow(
      'useAuth must be used within an AuthProvider'
    );
  });

  it('loads users and authenticates only a valid PIN', () => {
    mount();
    expect(auth.usersLoaded).toBe(true);
    act(() => auth.logout());
    expect(auth.loginWithPin('missing', '2468')).toBe(false);
    expect(auth.loginWithPin('u1', 'wrong')).toBe(false);
    expect(auth.currentUser).toBeNull();
    let success = false;
    act(() => { success = auth.loginWithPin('u1', '2468'); });
    expect(success).toBe(true);
    expect(auth.currentUser).toEqual(users.u1);
    expect(auth.isAuthenticated).toBe(true);
  });

  it('handles every biometric login outcome', async () => {
    mount();
    act(() => auth.logout());
    await expect(auth.loginWithBiometrics('missing')).resolves.toBe(false);
    await expect(auth.loginWithBiometrics('u1')).resolves.toBe(false);

    users.u1 = storedUser({ fidoCredential: { rawId: 'raw' } });
    act(() => root.unmount());
    root = createRoot(container);
    mount();
    act(() => auth.logout());
    (WebAuthnAPI.authenticate as jest.Mock).mockResolvedValueOnce(false);
    await expect(auth.loginWithBiometrics('u1')).resolves.toBe(false);
    (WebAuthnAPI.authenticate as jest.Mock).mockRejectedValueOnce(new Error('denied'));
    await expect(auth.loginWithBiometrics('u1')).resolves.toBe(false);
    (WebAuthnAPI.authenticate as jest.Mock).mockResolvedValueOnce(true);
    let success = false;
    await act(async () => { success = await auth.loginWithBiometrics('u1'); });
    expect(success).toBe(true);
    expect(WebAuthnAPI.authenticate).toHaveBeenLastCalledWith('raw');
    expect(auth.currentUser?.id).toBe('u1');
  });

  it('registers a timestamped, hashed user and refreshes users', () => {
    mount();
    let profile!: UserProfile;
    act(() => { profile = auth.registerUser('Grace', '1234', 'cybercore'); });
    expect(profile).toEqual({
      id: 'usr_1778846400000',
      name: 'Grace',
      pinHash: btoa('os_finance_1234'),
      theme: 'cybercore',
      createdAt: '2026-05-15T12:00:00.000Z'
    });
    expect(db.saveUser).toHaveBeenCalledWith(profile);
    expect(auth.users[profile.id]).toEqual(profile);
  });

  it('deletes an account, refreshes users, and logs out', () => {
    mount();
    act(() => auth.deleteAccount('u1'));
    expect(db.deleteUser).toHaveBeenCalledWith('u1');
    expect(auth.users.u1).toBeUndefined();
    expect(auth.currentUser).toBeNull();
    expect(auth.isAuthenticated).toBe(false);
  });

  it('enrolls and removes biometrics, persisting each update', async () => {
    mount();
    act(() => { auth.loginWithPin('u1', '2468'); });
    const credential = { rawId: 'new-credential' };
    (WebAuthnAPI.register as jest.Mock).mockResolvedValue(credential);
    let enrolled = false;
    await act(async () => { enrolled = await auth.enrollBiometrics(); });
    expect(enrolled).toBe(true);
    expect(WebAuthnAPI.register).toHaveBeenCalledWith('u1', 'Ada');
    expect(auth.currentUser?.fidoCredential).toBe(credential);
    expect(db.saveUser).toHaveBeenLastCalledWith(expect.objectContaining({ fidoCredential: credential }));
    act(() => auth.removeBiometrics());
    expect(auth.currentUser?.fidoCredential).toBeNull();
    expect(db.saveUser).toHaveBeenLastCalledWith(expect.objectContaining({ fidoCredential: null }));
  });

  it('returns false when enrollment fails or no user is logged in', async () => {
    mount();
    act(() => { auth.loginWithPin('u1', '2468'); });
    (WebAuthnAPI.register as jest.Mock).mockRejectedValue(new Error('denied'));
    await expect(auth.enrollBiometrics()).resolves.toBe(false);
    act(() => auth.logout());
    await expect(auth.enrollBiometrics()).resolves.toBe(false);
    act(() => auth.removeBiometrics());
    expect(auth.currentUser).toBeNull();
  });

  it('updates theme, charts, and custom categories when logged in and no-ops when logged out', () => {
    mount();
    act(() => { auth.loginWithPin('u1', '2468'); });
    const charts = [{ id: 'c', title: 'Food', type: 'pie' as const, source: 'food' as const }];
    act(() => auth.updateTheme('softtech'));
    expect(auth.currentUser?.theme).toBe('softtech');
    act(() => auth.updateCharts(charts));
    expect(auth.currentUser?.charts).toBe(charts);
    act(() => auth.updateCustomCategories('food', ['Brunch']));
    act(() => auth.updateCustomCategories('outflows', ['Vet']));
    expect(auth.currentUser?.customCategories).toEqual({ food: ['Brunch'], outflows: ['Vet'] });
    expect(auth.currentUser?.charts).toBe(charts);
    expect(db.saveUser).toHaveBeenLastCalledWith(expect.objectContaining({
      customCategories: { food: ['Brunch'], outflows: ['Vet'] }, theme: 'softtech'
    }));
    const calls = (db.saveUser as jest.Mock).mock.calls.length;
    act(() => auth.logout());
    act(() => {
      auth.updateTheme('bondi');
      auth.updateCharts([]);
      auth.updateCustomCategories('food', ['Ignored']);
      auth.removeBiometrics();
    });
    expect(db.saveUser).toHaveBeenCalledTimes(calls);
  });

  it('delegates export and import and refreshes users', () => {
    mount();
    const exported = { version: 1, profile: users.u1, ledger: {}, exportedAt: 'now' };
    (db.exportUser as jest.Mock).mockReturnValue(exported);
    expect(auth.exportUserData('u1')).toBe(exported);
    expect(db.exportUser).toHaveBeenCalledWith('u1');

    const imported = storedUser({ id: 'u2', name: 'Imported' });
    (db.importUser as jest.Mock).mockImplementation(() => {
      users.u2 = imported;
      return imported;
    });
    let result!: UserProfile;
    act(() => { result = auth.importUserData({ backup: true }); });
    expect(result).toBe(imported);
    expect(auth.users.u2).toBe(imported);
  });
});
