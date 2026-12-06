import { Capacitor } from '@capacitor/core';
import { BiometricAuthError, NativeBiometric } from '@capgo/capacitor-native-biometric';
import { WebAuthnAPI } from '../../src/utils/webauthn';
import { enrollBiometrics, verifyBiometrics } from '../../src/utils/biometrics';
import { getBiometricCredential } from '../../src/utils/biometricCredential';
import type { UserProfile } from '../../src/types';

jest.mock('@capacitor/core', () => {
  const actual = jest.requireActual('@capacitor/core');
  return { ...actual, Capacitor: { ...actual.Capacitor, isNativePlatform: jest.fn() } };
});
jest.mock('@capgo/capacitor-native-biometric', () => ({
  BiometricAuthError: jest.requireActual('@capgo/capacitor-native-biometric/dist/plugin.cjs.js').BiometricAuthError,
  NativeBiometric: { isAvailable: jest.fn(), verifyIdentity: jest.fn() }
}));
jest.mock('../../src/utils/webauthn', () => ({
  WebAuthnAPI: { isSupported: jest.fn(), register: jest.fn(), authenticate: jest.fn() }
}));

const isNative = Capacitor.isNativePlatform as jest.Mock;
const isAvailable = NativeBiometric.isAvailable as jest.Mock;
const verifyIdentity = NativeBiometric.verifyIdentity as jest.Mock;
const user = { id: 'u1', name: 'Ada' } as UserProfile;
const domError = (name: string) => Object.assign(new Error(name), { name });

describe('biometrics on the Android app', () => {
  beforeEach(() => {
    isNative.mockReturnValue(true);
    isAvailable.mockResolvedValue({ isAvailable: true });
    verifyIdentity.mockResolvedValue(undefined);
  });

  it('enrolls by confirming the fingerprint with the native prompt, never using WebAuthn', async () => {
    await expect(enrollBiometrics(user)).resolves.toEqual({ success: true, credential: { method: 'native' } });
    expect(verifyIdentity).toHaveBeenCalledWith(expect.objectContaining({ title: 'Eros Budget', negativeButtonText: 'Cancel' }));
    expect(WebAuthnAPI.register).not.toHaveBeenCalled();
  });

  it.each([
    [BiometricAuthError.BIOMETRICS_NOT_ENROLLED, "No fingerprint is set up on this device. Add one in your phone's Settings, then try again."],
    [BiometricAuthError.PASSCODE_NOT_SET, "Set a screen lock (PIN, pattern, or password) in your phone's Settings first."],
    [BiometricAuthError.BIOMETRICS_UNAVAILABLE, 'This device has no fingerprint sensor available.']
  ])('explains why the device cannot use biometrics (code %s) without prompting', async (errorCode, message) => {
    isAvailable.mockResolvedValue({ isAvailable: false, errorCode });
    await expect(enrollBiometrics(user)).resolves.toEqual({ success: false, message });
    expect(verifyIdentity).not.toHaveBeenCalled();
  });

  it('treats unavailable hardware without an error code as no sensor', async () => {
    isAvailable.mockResolvedValue({ isAvailable: false });
    await expect(enrollBiometrics(user)).resolves.toEqual({ success: false, message: 'This device has no fingerprint sensor available.' });
  });

  it.each([
    [BiometricAuthError.USER_CANCEL, 'Biometrics cancelled.'],
    [BiometricAuthError.AUTHENTICATION_FAILED, 'Fingerprint not recognised.'],
    [BiometricAuthError.USER_TEMPORARY_LOCKOUT, 'Too many failed attempts. Wait 30 seconds and try again.'],
    [BiometricAuthError.USER_LOCKOUT, 'Too many failed attempts. Unlock your phone with its PIN, then try again.'],
    [BiometricAuthError.UNKNOWN_ERROR, 'Biometrics failed. Please try again.']
  ])('maps prompt failure code %s to a clear message', async (code, message) => {
    verifyIdentity.mockRejectedValue({ code: String(code) });
    await expect(verifyBiometrics({ method: 'native' })).resolves.toEqual({ success: false, message });
  });

  it('handles errors without a code', async () => {
    isAvailable.mockRejectedValue(new Error('plugin missing'));
    await expect(verifyBiometrics({ method: 'native' })).resolves.toEqual({ success: false, message: 'Biometrics failed. Please try again.' });
  });

  it('signs in with the native prompt', async () => {
    await expect(verifyBiometrics({ method: 'native' })).resolves.toEqual({ success: true, credential: { method: 'native' } });
  });
});

describe('biometrics in a browser', () => {
  beforeEach(() => {
    isNative.mockReturnValue(false);
    (WebAuthnAPI.isSupported as jest.Mock).mockReturnValue(true);
  });

  it('enrolls with a WebAuthn credential and never uses the always-succeeding native web stub', async () => {
    (WebAuthnAPI.register as jest.Mock).mockResolvedValue({ rawId: 'raw' });
    await expect(enrollBiometrics(user)).resolves.toEqual({ success: true, credential: { method: 'webauthn', rawId: 'raw' } });
    expect(WebAuthnAPI.register).toHaveBeenCalledWith('u1', 'Ada');
    expect(isAvailable).not.toHaveBeenCalled();
  });

  it('reports unsupported browsers for enroll and sign-in', async () => {
    (WebAuthnAPI.isSupported as jest.Mock).mockReturnValue(false);
    const message = 'Biometrics is not supported in this browser.';
    await expect(enrollBiometrics(user)).resolves.toEqual({ success: false, message });
    await expect(verifyBiometrics({ method: 'webauthn', rawId: 'raw' })).resolves.toEqual({ success: false, message });
  });

  it.each([
    ['NotAllowedError', 'Biometrics cancelled or timed out.'],
    ['NotSupportedError', 'Biometrics is not supported in this browser.'],
    ['SecurityError', 'Biometrics is not supported in this browser.'],
    ['AbortError', 'Biometrics failed. Please try again.']
  ])('maps %s to a clear message', async (name, message) => {
    (WebAuthnAPI.register as jest.Mock).mockRejectedValue(domError(name));
    (WebAuthnAPI.authenticate as jest.Mock).mockRejectedValue(domError(name));
    await expect(enrollBiometrics(user)).resolves.toEqual({ success: false, message });
    await expect(verifyBiometrics({ method: 'webauthn', rawId: 'raw' })).resolves.toEqual({ success: false, message });
  });

  it('signs in with the saved WebAuthn credential', async () => {
    (WebAuthnAPI.authenticate as jest.Mock).mockResolvedValue(undefined);
    await expect(verifyBiometrics({ method: 'webauthn', rawId: 'raw' })).resolves.toEqual({ success: true, credential: { method: 'webauthn', rawId: 'raw' } });
    expect(WebAuthnAPI.authenticate).toHaveBeenCalledWith('raw');
  });

  it('refuses app-only biometrics in a browser rather than auto-approving', async () => {
    await expect(verifyBiometrics({ method: 'native' })).resolves.toEqual({
      success: false, message: 'Biometrics for this profile was set up in the app. Use your PIN here.'
    });
    expect(verifyIdentity).not.toHaveBeenCalled();
  });
});

describe('getBiometricCredential', () => {
  it('reads the current field, migrates the old one, and ignores unusable data', () => {
    expect(getBiometricCredential(null)).toBeNull();
    expect(getBiometricCredential(user)).toBeNull();
    expect(getBiometricCredential({ ...user, biometricCredential: { method: 'native' } })).toEqual({ method: 'native' });
    expect(getBiometricCredential({ ...user, biometricCredential: null })).toBeNull();
    expect(getBiometricCredential({ ...user, fidoCredential: { id: 'x', rawId: 'old' } } as UserProfile)).toEqual({ method: 'webauthn', rawId: 'old' });
    expect(getBiometricCredential({ ...user, fidoCredential: { rawId: 42 } } as unknown as UserProfile)).toBeNull();
  });
});
