import type { BiometricCredential, UserProfile } from '../types';

export const getBiometricCredential = (user: UserProfile | null | undefined): BiometricCredential | null => {
  if (!user) return null;
  if (user.biometricCredential) return user.biometricCredential;
  const legacy = (user as UserProfile & { fidoCredential?: { rawId?: unknown } | null }).fidoCredential;
  return typeof legacy?.rawId === 'string' ? { method: 'webauthn', rawId: legacy.rawId } : null;
};
