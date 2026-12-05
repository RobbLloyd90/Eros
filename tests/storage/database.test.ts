import { INITIAL_LEDGER } from '../../src/config';
import { db } from '../../src/storage/database';
import type { GlobalLedger, UserProfile } from '../../src/types';

const user = (id = 'user-1'): UserProfile => ({
  id,
  name: 'Ada',
  pinHash: 'hashed-pin',
  theme: 'cybercore',
  createdAt: '2026-01-01T00:00:00.000Z'
});

const sampleLedger: GlobalLedger = {
  '2026-08': {
    data: {
      inflows: [{ id: 'income', name: 'Salary', actual: 2000 }],
      outflows: [],
      savings: [],
      debt: []
    },
    goals: [],
    food: []
  }
};

describe('database storage', () => {
  const originalNodeEnv = process.env.NODE_ENV;

  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    process.env.NODE_ENV = originalNodeEnv;
    jest.useRealTimers();
  });

  test('returns empty collections when nothing is stored', () => {
    expect(db.getUsers()).toEqual({});
    expect(db.getLedger('missing')).toEqual({});
  });

  test('saves users by id and initializes an empty ledger outside development', () => {
    process.env.NODE_ENV = 'production';
    const profile = user();
    db.saveUser(profile);
    expect(db.getUsers()).toEqual({ [profile.id]: profile });
    expect(db.getLedger(profile.id)).toEqual({});
  });

  test('seeds a new user ledger in development', () => {
    process.env.NODE_ENV = 'development';
    db.saveUser(user());
    expect(db.getLedger('user-1')).toEqual(INITIAL_LEDGER);
  });

  test('updates a user without overwriting their existing ledger', () => {
    const profile = user();
    db.saveLedger(profile.id, sampleLedger);
    db.saveUser(profile);
    db.saveUser({ ...profile, name: 'Ada Lovelace' });
    expect(db.getUsers()[profile.id].name).toBe('Ada Lovelace');
    expect(db.getLedger(profile.id)).toEqual(sampleLedger);
  });

  test('deletes only the selected user and their ledger', () => {
    db.saveUser(user('one'));
    db.saveUser(user('two'));
    db.saveLedger('one', sampleLedger);
    db.saveLedger('two', { ...sampleLedger });
    db.deleteUser('one');
    expect(db.getUsers()).toEqual({ two: user('two') });
    expect(db.getLedger('one')).toEqual({});
    expect(db.getLedger('two')).toEqual(sampleLedger);
    expect(localStorage.getItem('os_finance_ledger_one')).toBeNull();
  });

  test('round-trips ledgers independently by user id', () => {
    const otherLedger: GlobalLedger = { ...sampleLedger, '2026-09': sampleLedger['2026-08'] };
    db.saveLedger('one', sampleLedger);
    db.saveLedger('two', otherLedger);
    expect(db.getLedger('one')).toEqual(sampleLedger);
    expect(db.getLedger('two')).toEqual(otherLedger);
  });

  test('exports a complete user backup at the current time', () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-12-05T21:47:33.465Z'));
    const profile = user();
    db.saveUser(profile);
    db.saveLedger(profile.id, sampleLedger);
    expect(db.exportUser(profile.id)).toEqual({
      version: 1,
      exportedAt: '2026-12-05T21:47:33.465Z',
      profile,
      ledger: sampleLedger
    });
  });

  test('rejects export for an unknown user', () => {
    expect(() => db.exportUser('missing')).toThrow('No user found with id missing');
  });

  test.each([
    null,
    'not an object',
    {},
    { profile: null, ledger: {} },
    { profile: { id: 1, name: 'Ada', pinHash: 'hash' }, ledger: {} },
    { profile: { id: 'id', name: 1, pinHash: 'hash' }, ledger: {} },
    { profile: { id: 'id', name: 'Ada', pinHash: 1 }, ledger: {} },
    { profile: { id: 'id', name: 'Ada', pinHash: 'hash' } },
    { profile: { id: 'id', name: 'Ada', pinHash: 'hash' }, ledger: null },
    { profile: { id: 'id', name: 'Ada', pinHash: 'hash' }, ledger: [] }
  ])('rejects malformed imports: %p', (payload) => {
    expect(() => db.importUser(payload)).toThrow('Invalid or corrupted backup file.');
  });

  test('imports a valid backup, replacing matching profile and ledger data', () => {
    const profile = user('restored');
    const payload = {
      version: 1 as const,
      exportedAt: '2026-01-02T00:00:00.000Z',
      profile,
      ledger: sampleLedger
    };
    expect(db.importUser(payload)).toEqual(profile);
    expect(db.getUsers().restored).toEqual(profile);
    expect(db.getLedger('restored')).toEqual(sampleLedger);
  });
});
