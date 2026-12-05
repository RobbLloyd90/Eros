import { WebAuthnAPI } from '../../src/utils/webauthn';
import { TextEncoder } from 'util';

const originalPublicKeyCredential = window.PublicKeyCredential;
const originalCredentials = navigator.credentials;

const setSupported = () => {
  Object.defineProperty(window, 'PublicKeyCredential', { configurable: true, value: class {} });
};

const setCredentials = (credentials: Partial<CredentialsContainer>) => {
  Object.defineProperty(navigator, 'credentials', { configurable: true, value: credentials });
};

describe('WebAuthnAPI', () => {
  beforeEach(() => {
    Object.defineProperty(globalThis, 'TextEncoder', { configurable: true, value: TextEncoder });
    setSupported();
    Object.defineProperty(globalThis.crypto, 'getRandomValues', {
      configurable: true,
      value: jest.fn((array: Uint8Array) => {
        array.fill(7);
        return array;
      })
    });
  });

  afterEach(() => {
    Object.defineProperty(window, 'PublicKeyCredential', {
      configurable: true,
      value: originalPublicKeyCredential
    });
    Object.defineProperty(navigator, 'credentials', { configurable: true, value: originalCredentials });
    jest.restoreAllMocks();
  });

  test('register rejects unsupported devices', async () => {
    Object.defineProperty(window, 'PublicKeyCredential', { configurable: true, value: undefined });
    await expect(WebAuthnAPI.register('id', 'Name')).rejects.toThrow(
      'Biometrics not supported on this device/browser.'
    );
  });

  test('register creates a platform credential and serializes its raw id', async () => {
    const create = jest.fn().mockResolvedValue({
      id: 'credential-id',
      rawId: Uint8Array.from([0, 1, 254, 255]).buffer
    });
    setCredentials({ create } as Partial<CredentialsContainer>);

    await expect(WebAuthnAPI.register('user-123', 'Ada')).resolves.toEqual({
      id: 'credential-id',
      rawId: 'AAH+/w==',
      publicKey: 'simulated-local-key'
    });

    const options = create.mock.calls[0][0].publicKey;
    expect(options).toMatchObject({
      rp: { name: 'OS Finance Core', id: 'localhost' },
      user: { name: 'Ada', displayName: 'Ada' },
      pubKeyCredParams: [{ alg: -7, type: 'public-key' }, { alg: -257, type: 'public-key' }],
      authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required' },
      timeout: 60000
    });
    expect(Array.from(options.user.id)).toEqual(Array.from(new TextEncoder().encode('user-123')));
    expect(Array.from(options.challenge)).toEqual(new Array(32).fill(7));
  });

  test('register logs and propagates credential creation errors', async () => {
    const error = new Error('cancelled');
    setCredentials({ create: jest.fn().mockRejectedValue(error) } as Partial<CredentialsContainer>);
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    await expect(WebAuthnAPI.register('id', 'Name')).rejects.toBe(error);
    expect(consoleError).toHaveBeenCalledWith('FIDO Registration failed:', error);
  });

  test('authenticate rejects unsupported devices', async () => {
    Object.defineProperty(window, 'PublicKeyCredential', { configurable: true, value: undefined });
    await expect(WebAuthnAPI.authenticate('AAE=')).rejects.toThrow('Biometrics not supported.');
  });

  test('authenticate decodes the credential id and returns assertion truthiness', async () => {
    const get = jest.fn().mockResolvedValue({ id: 'assertion' });
    setCredentials({ get } as Partial<CredentialsContainer>);
    await expect(WebAuthnAPI.authenticate('AAH+/w==')).resolves.toBe(true);
    const options = get.mock.calls[0][0].publicKey;
    expect(Array.from(options.allowCredentials[0].id)).toEqual([0, 1, 254, 255]);
    expect(options).toMatchObject({ userVerification: 'required', timeout: 60000 });
    expect(Array.from(options.challenge)).toEqual(new Array(32).fill(7));
  });

  test('authenticate returns false for an empty assertion', async () => {
    setCredentials({ get: jest.fn().mockResolvedValue(null) } as Partial<CredentialsContainer>);
    await expect(WebAuthnAPI.authenticate('AAE=')).resolves.toBe(false);
  });

  test('authenticate returns false and logs when the browser rejects', async () => {
    const error = new Error('not verified');
    setCredentials({ get: jest.fn().mockRejectedValue(error) } as Partial<CredentialsContainer>);
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    await expect(WebAuthnAPI.authenticate('AAE=')).resolves.toBe(false);
    expect(consoleError).toHaveBeenCalledWith('FIDO Auth failed:', error);
  });
});
