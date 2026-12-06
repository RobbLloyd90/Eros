import { Capacitor } from '@capacitor/core';
import { BiometricAuthError, NativeBiometric } from '@capgo/capacitor-native-biometric';
import { WebAuthnAPI } from './webauthn';
import type { BiometricCredential, UserProfile } from '../types';

export type BiometricResult =
  | { success: true; credential: BiometricCredential }
  | { success: false; message: string };

const PROMPT = {
  title: 'Eros Budget',
  subtitle: 'Confirm your fingerprint',
  negativeButtonText: 'Cancel',
  maxAttempts: 5
};

const NATIVE_ERROR_MESSAGES: Partial<Record<BiometricAuthError, string>> = {
  [BiometricAuthError.BIOMETRICS_UNAVAILABLE]: 'This device has no fingerprint sensor available.',
  [BiometricAuthError.BIOMETRICS_NOT_ENROLLED]: "No fingerprint is set up on this device. Add one in your phone's Settings, then try again.",
  [BiometricAuthError.PASSCODE_NOT_SET]: "Set a screen lock (PIN, pattern, or password) in your phone's Settings first.",
  [BiometricAuthError.USER_LOCKOUT]: 'Too many failed attempts. Unlock your phone with its PIN, then try again.',
  [BiometricAuthError.USER_TEMPORARY_LOCKOUT]: 'Too many failed attempts. Wait 30 seconds and try again.',
  [BiometricAuthError.AUTHENTICATION_FAILED]: 'Fingerprint not recognised.',
  [BiometricAuthError.USER_CANCEL]: 'Biometrics cancelled.',
  [BiometricAuthError.SYSTEM_CANCEL]: 'Biometrics was interrupted. Please try again.',
  [BiometricAuthError.USER_FALLBACK]: 'Biometrics cancelled.'
};

const GENERIC_FAILURE = 'Biometrics failed. Please try again.';

const nativeErrorMessage = (error: unknown): string => {
  const code = Number((error as { code?: unknown } | null)?.code);
  return NATIVE_ERROR_MESSAGES[code as BiometricAuthError] ?? GENERIC_FAILURE;
};

const webErrorMessage = (error: unknown): string => {
  const name = (error as { name?: string } | null)?.name;
  if (name === 'NotAllowedError') return 'Biometrics cancelled or timed out.';
  if (name === 'NotSupportedError' || name === 'SecurityError') return 'Biometrics is not supported in this browser.';
  return GENERIC_FAILURE;
};

/** Shows the native fingerprint prompt after confirming the device can use it. */
const verifyNative = async (): Promise<BiometricResult> => {
  try {
    const availability = await NativeBiometric.isAvailable();
    if (!availability.isAvailable) {
      return {
        success: false,
        message: availability.errorCode !== undefined ? nativeErrorMessage({ code: availability.errorCode }) : NATIVE_ERROR_MESSAGES[BiometricAuthError.BIOMETRICS_UNAVAILABLE]!
      };
    }
    await NativeBiometric.verifyIdentity(PROMPT);
    return { success: true, credential: { method: 'native' } };
  } catch (error) {
    return { success: false, message: nativeErrorMessage(error) };
  }
};

/** Turns on biometric sign-in for a profile: native prompt on the Android app, WebAuthn in a browser. */
export const enrollBiometrics = async (user: UserProfile): Promise<BiometricResult> => {
  if (Capacitor.isNativePlatform()) return verifyNative();
  if (!WebAuthnAPI.isSupported()) return { success: false, message: 'Biometrics is not supported in this browser.' };
  try {
    const { rawId } = await WebAuthnAPI.register(user.id, user.name);
    return { success: true, credential: { method: 'webauthn', rawId } };
  } catch (error) {
    return { success: false, message: webErrorMessage(error) };
  }
};

/** Verifies the user with the method their profile was enrolled with. */
export const verifyBiometrics = async (credential: BiometricCredential): Promise<BiometricResult> => {
  if (credential.method === 'native') {
    if (!Capacitor.isNativePlatform()) return { success: false, message: 'Biometrics for this profile was set up in the app. Use your PIN here.' };
    return verifyNative();
  }
  if (!WebAuthnAPI.isSupported()) return { success: false, message: 'Biometrics is not supported in this browser.' };
  try {
    await WebAuthnAPI.authenticate(credential.rawId);
    return { success: true, credential };
  } catch (error) {
    return { success: false, message: webErrorMessage(error) };
  }
};
