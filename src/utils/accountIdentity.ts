import type { DebtEntry, Entry, SavingsEntry } from '../types';

/** Lowercase and strip everything but letters/digits, so "Acorn Saver " and "acorn saver" are the same name. */
export const normalizeKey = (value: unknown): string => String(value ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');

/** A savings account is identified by name + category, so one bank can hold several accounts. */
export const savingsIdentity = (entry: Pick<SavingsEntry, 'name' | 'category'>): string =>
  `${normalizeKey(entry.name)}|${normalizeKey(entry.category)}`;

/** A debt is identified by its name. */
export const debtIdentity = (entry: Pick<DebtEntry, 'name'>): string => normalizeKey(entry.name);

/** Incoming/outgoing entries are identified by name within their own blade and month. */
export const flowIdentity = (entry: Pick<Entry, 'name'>): string => normalizeKey(entry.name);
