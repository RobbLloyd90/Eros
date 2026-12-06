// Browser-only biometrics via WebAuthn (Windows Hello, Touch ID, Android Chrome, etc.).
// Android's in-app WebView doesn't implement WebAuthn, so the app uses the native prompt there instead.
const bufferEncode = (value: string) => new TextEncoder().encode(value);

const bufferToBase64 = (buffer: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(buffer)));

const base64ToBuffer = (value: string) => Uint8Array.from(atob(value), (c) => c.charCodeAt(0));

export const WebAuthnAPI = {
  isSupported: (): boolean =>
    typeof window !== 'undefined' && !!window.PublicKeyCredential && !!navigator.credentials && window.isSecureContext,

  /** Creates a device-bound credential that requires the user's fingerprint/face. Throws on failure or cancel. */
  register: async (userId: string, userName: string) => {
    const credential = (await navigator.credentials.create({
      publicKey: {
        challenge: crypto.getRandomValues(new Uint8Array(32)),
        // rp.id is omitted so the browser uses the current site's domain.
        rp: { name: 'Eros Budget' },
        user: { id: bufferEncode(userId), name: userName, displayName: userName },
        pubKeyCredParams: [
          { alg: -7, type: 'public-key' }, // ES256
          { alg: -257, type: 'public-key' } // RS256
        ],
        authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required' },
        timeout: 60000
      }
    })) as PublicKeyCredential | null;

    if (!credential) throw new Error('No credential was created.');
    return { rawId: bufferToBase64(credential.rawId) };
  },

  /** Asks the device to verify the user against a saved credential. Throws on failure or cancel. */
  authenticate: async (rawId: string): Promise<void> => {
    const assertion = await navigator.credentials.get({
      publicKey: {
        challenge: crypto.getRandomValues(new Uint8Array(32)),
        allowCredentials: [{ id: base64ToBuffer(rawId), type: 'public-key' }],
        userVerification: 'required',
        timeout: 60000
      }
    });
    if (!assertion) throw new Error('No assertion was returned.');
  }
};
