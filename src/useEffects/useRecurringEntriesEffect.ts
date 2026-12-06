import { useEffect } from 'react';
import type { Entry, GlobalLedger, MonthlyLedger, UserProfile } from '../types';
import { flowIdentity } from '../utils/accountIdentity';

export type RecurringBlade = 'inflows' | 'outflows';

export const RECURRING_BLADES: RecurringBlade[] = ['inflows', 'outflows'];

const emptyMonth = (): MonthlyLedger => ({
  data: { inflows: [], outflows: [], savings: [], debt: [] },
  goals: [],
  food: []
});

/**
 * Most recent month before `activeMonthKey` that has ledger data. Month keys are zero-padded
 * YYYY-MM, so lexicographic order is chronological; this also bridges skipped months.
 */
export const getPreviousMonthKey = (ledger: GlobalLedger, activeMonthKey: string): string | undefined =>
  Object.keys(ledger).filter((key) => key < activeMonthKey).sort().pop();

/** Copies an entry so later edits in one month can never mutate another month's record. */
export const cloneRecurringEntry = (entry: Entry): Entry => ({
  ...entry,
  ...(entry.recurringProfile && { recurringProfile: { ...entry.recurringProfile } })
});

/**
 * Entries still flagged recurring in the latest earlier month that are absent from the active
 * month (by id or by name) and not tombstoned. Only the source month's flag matters, so unticking "recurring" stops
 * future copies while leaving every earlier month untouched.
 */
export const getMissingRecurringEntries = (
  ledger: GlobalLedger,
  activeMonthKey: string,
  bladeId: RecurringBlade
): Entry[] => {
  const prevMonthKey = getPreviousMonthKey(ledger, activeMonthKey);
  if (!prevMonthKey) return [];

  const prevMonth = ledger[prevMonthKey];
  const currentMonth = ledger[activeMonthKey];
  const currentEntries = currentMonth?.data[bladeId] || [];
  const removedIds = new Set([...(currentMonth?.removedIds || []), ...(prevMonth.removedIds || [])]);

  return (prevMonth.data[bladeId] || []).filter(
    (entry) => entry.isRecurring && !removedIds.has(entry.id) &&
      !currentEntries.some((current) => current.id === entry.id || flowIdentity(current) === flowIdentity(entry))
  );
};

/** Carries recurring incoming and outgoing entries into the active month. */
export function useRecurringEntriesEffect(
  currentUser: UserProfile | null,
  ledger: GlobalLedger,
  activeMonthKey: string,
  setLedger: React.Dispatch<React.SetStateAction<GlobalLedger>>
) {
  useEffect(() => {
    if (!currentUser) return;
    if (!RECURRING_BLADES.some((bladeId) => getMissingRecurringEntries(ledger, activeMonthKey, bladeId).length > 0)) return;

    // Recompute from the latest state so concurrent carryover effects can't drop these entries.
    setLedger((prev) => {
      const prevMonthKey = getPreviousMonthKey(prev, activeMonthKey);
      const monthData = prev[activeMonthKey] || emptyMonth();
      const data = { ...monthData.data };
      let injected = 0;

      RECURRING_BLADES.forEach((bladeId) => {
        const missing = getMissingRecurringEntries(prev, activeMonthKey, bladeId);
        if (missing.length === 0) return;
        injected += missing.length;
        data[bladeId] = [...(data[bladeId] || []), ...missing.map(cloneRecurringEntry)];
      });

      if (injected === 0) return prev;
      console.log(`[RECURRING] Carrying ${injected} recurring entr${injected === 1 ? 'y' : 'ies'} into ${activeMonthKey}...`);

      const removedIds = new Set([...(monthData.removedIds || []), ...((prevMonthKey && prev[prevMonthKey].removedIds) || [])]);
      return { ...prev, [activeMonthKey]: { ...monthData, data, removedIds: Array.from(removedIds) } };
    });
  }, [ledger, activeMonthKey, currentUser, setLedger]);
}
