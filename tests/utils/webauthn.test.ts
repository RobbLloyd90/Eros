import { WebAuthnAPI } from '../../src/utils/webauthn';
import { TextEncoder } from 'util';

const originalPublicKeyCredential = window.PublicKeyCredential;
const originalCredentials = navigator.credentials;
const originalSecure = window.isSecureContext;

const setSupported = (supported = true) => {
  Object.defineProperty(window, 'PublicKeyCredential', { configurable: true, value: supported ? class {} : undefined });
};
const setCredentials = (credentials: Partial<CredentialsContainer> | undefined) => {
  Object.defineProperty(navigator, 'credentials', { configurable: true, value: credentials });
};
const setSecure = (secure: boolean) => Object.defineProperty(window, 'isSecureContext', { configurable: true, value: secure });

describe('WebAuthnAPI', () => {
  beforeEach(() => {
    Object.defineProperty(globalThis, 'TextEncoder', { configurable: true, value: TextEncoder });
    setSupported();
    setSecure(true);
    setCredentials({});
    Object.defineProperty(globalThis.crypto, 'getRandomValues', {
      configurable: true,
      value: jest.fn((array: Uint8Array) => array.fill(7))
    });
  });

  afterEach(() => {
    Object.defineProperty(window, 'PublicKeyCredential', { configurable: true, value: originalPublicKeyCredential });
    setCredentials(originalCredentials);
    setSecure(originalSecure);
  });

  it('is supported only with WebAuthn, a credentials API, and a secure page', () => {
    expect(WebAuthnAPI.isSupported()).toBe(true);
    setSecure(false);
    expect(WebAuthnAPI.isSupported()).toBe(false);
    setSecure(true);
    setCredentials(undefined);
    expect(WebAuthnAPI.isSupported()).toBe(false);
    setCredentials({});
    setSupported(false);
    expect(WebAuthnAPI.isSupported()).toBe(false);
  });

  it('registers a platform credential that requires user verification and returns its id', async () => {
    const create = jest.fn().mockResolvedValue({ rawId: Uint8Array.from([0, 1, 254, 255]).buffer });
    setCredentials({ create });

    await expect(WebAuthnAPI.register('user-123', 'Ada')).resolves.toEqual({ rawId: 'AAH+/w==' });

    const options = create.mock.calls[0][0].publicKey;
    expect(options).toMatchObject({
      rp: { name: 'Eros Budget' },
      user: { name: 'Ada', displayName: 'Ada' },
      pubKeyCredParams: [{ alg: -7, type: 'public-key' }, { alg: -257, type: 'public-key' }],
      authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required' },
      timeout: 60000
    });
    expect(options.rp).not.toHaveProperty('id');
    expect(Array.from(options.user.id)).toEqual(Array.from(new TextEncoder().encode('user-123')));
    expect(Array.from(options.challenge)).toEqual(new Array(32).fill(7));
  });

  it('propagates registration errors and rejects an empty result', async () => {
    const error = Object.assign(new Error('cancelled'), { name: 'NotAllowedError' });
    setCredentials({ create: jest.fn().mockRejectedValue(error) });
    await expect(WebAuthnAPI.register('id', 'Name')).rejects.toBe(error);
    setCredentials({ create: jest.fn().mockResolvedValue(null) });
    await expect(WebAuthnAPI.register('id', 'Name')).rejects.toThrow('No credential was created.');
  });

  it('authenticates against the saved credential with user verification', async () => {
    const get = jest.fn().mockResolvedValue({ id: 'assertion' });
    setCredentials({ get });
    await expect(WebAuthnAPI.authenticate('AAH+/w==')).resolves.toBeUndefined();
    const options = get.mock.calls[0][0].publicKey;
    expect(Array.from(options.allowCredentials[0].id)).toEqual([0, 1, 254, 255]);
    expect(options).toMatchObject({ userVerification: 'required', timeout: 60000 });
  });

  it('propagates authentication errors and rejects an empty assertion', async () => {
    const error = Object.assign(new Error('denied'), { name: 'NotAllowedError' });
    setCredentials({ get: jest.fn().mockRejectedValue(error) });
    await expect(WebAuthnAPI.authenticate('AAE=')).rejects.toBe(error);
    setCredentials({ get: jest.fn().mockResolvedValue(null) });
    await expect(WebAuthnAPI.authenticate('AAE=')).rejects.toThrow('No assertion was returned.');
  });
});
