import { useCallback, useState } from 'react';
import type { GlobalLedger, UserProfile, ModalState, FoodModalState, Goal, Entry, SavingsEntry, DebtEntry, FoodEntry, RecurringFrequency } from '../types';
import { calculateMonthlySavingsInterest, calculateDailyDebtInterest, getDaysBetweenDates, FALLBACK_DEBT_ACCRUAL_DAYS } from '../utils/dataEngine';
import { 
  useCurrentUserEffect, 
  useTrackingEngineEffect, 
  useSaveLedgerEffect, 
  useSavingsCarryoverEffect,
  useGoalCarryoverEffect,
  useDebtCarryoverEffect
} from '../useEffects/useLedgerDataEffects';
import { mergeImportedMonths, type ImportedMonth, type ImportSummary } from '../utils/spreadsheetImport';
import { useRecurringEntriesEffect } from '../useEffects/useRecurringEntriesEffect';

export const useLedgerData = (currentUser: UserProfile | null) => {
  const [ledger, setLedger] = useState<GlobalLedger>({});
  const [currentYear, setCurrentYear] = useState(() => new Date().getFullYear());
  const [currentMonth, setCurrentMonth] = useState(() => new Date().getMonth() + 1);
  // The budget cycle resolved at login (including the post-payday rollover). currentYear/Month
  // follow whatever month the user browses to; this is where the dashboard returns to.
  const [homePeriod, setHomePeriod] = useState(() => ({ year: new Date().getFullYear(), month: new Date().getMonth() + 1 }));

  // Stable identities matter: useCurrentUserEffect lists these setters as dependencies.
  const setHomeYear = useCallback((year: number) => {
    setCurrentYear(year);
    setHomePeriod((prev) => (prev.year === year ? prev : { ...prev, year }));
  }, []);
  const setHomeMonth = useCallback((month: number) => {
    setCurrentMonth(month);
    setHomePeriod((prev) => (prev.month === month ? prev : { ...prev, month }));
  }, []);
  const goToCurrentMonth = useCallback(() => {
    setCurrentYear(homePeriod.year);
    setCurrentMonth(homePeriod.month);
  }, [homePeriod]);

  const activeMonthKey = `${currentYear}-${String(currentMonth).padStart(2, '0')}`;

  // Custom Named Effects
  useCurrentUserEffect(currentUser, setLedger, setHomeYear, setHomeMonth);
  useTrackingEngineEffect(ledger);
  useSaveLedgerEffect(ledger, currentUser);
  useRecurringEntriesEffect(currentUser, ledger, activeMonthKey, setLedger);
  useSavingsCarryoverEffect(currentUser, ledger, activeMonthKey, setLedger);
  useGoalCarryoverEffect(currentUser, ledger, currentYear, currentMonth, activeMonthKey, setLedger);
  useDebtCarryoverEffect(currentUser, ledger, currentYear, currentMonth, activeMonthKey, setLedger);

  const rawMonthData = ledger[activeMonthKey]?.data || { inflows: [], outflows: [], savings: [], debt: [] };
  const activeGoals = ledger[activeMonthKey]?.goals || [];
  const activeFood = ledger[activeMonthKey]?.food || [];
  const totalFoodActual = activeFood.reduce((sum, f) => sum + f.price, 0);

  const processedOutflows = [...(rawMonthData.outflows || [])];
  const foodEntryIndex = processedOutflows.findIndex((e) => e.id === 'fluid-food');
  if (foodEntryIndex >= 0) {
    processedOutflows[foodEntryIndex] = { ...processedOutflows[foodEntryIndex], actual: totalFoodActual };
  } else if (activeFood.length > 0) {
    processedOutflows.push({ id: 'fluid-food', name: 'Food Budget', expected: 200, actual: totalFoodActual, tag: 'fluid', category: 'Food' });
  }
  const activeData = { ...rawMonthData, outflows: processedOutflows };

  // Returns whether anything was saved, so callers can keep the form open on rejected input.
  const handleModalSave = (modal: ModalState): boolean => {
    if (!modal.name) return false;
    if (modal.isGoal || modal.bladeId === 'goals') {
      const goalToSave: Goal = { id: modal.mode === 'add' ? Date.now().toString() : modal.id!, name: modal.name, targetAmount: parseFloat(modal.targetAmount) || 0, targetDate: modal.targetDate || new Date().toISOString().slice(0, 7), linkedSavings: modal.linkedSavings };
      setLedger((prev) => {
        const monthData = prev[activeMonthKey] || { data: { inflows: [], outflows: [], savings: [], debt: [] }, goals: [], food: [] };
        return { ...prev, [activeMonthKey]: { ...monthData, goals: modal.mode === 'add' ? [...monthData.goals, goalToSave] : monthData.goals.map((g) => (g.id === modal.id ? goalToSave : g)) } };
      });
    } else if (modal.bladeId === 'savings') {
      const isFixedInterestRate = !!modal.isFixedInterestRate;
      const currentBalance = parseFloat(modal.currentBalance) || 0;
      const interestRate = parseFloat(modal.interestRate) || 0;
      const entryToSave: SavingsEntry = {
        id: modal.mode === 'add' ? Date.now().toString() : modal.id!, name: modal.name,
        category: modal.category || undefined,
        currentBalance, contribution: parseFloat(modal.contribution) || 0,
        interestRate, interestEarned: isFixedInterestRate ? calculateMonthlySavingsInterest(currentBalance, interestRate) : (parseFloat(modal.interestEarned) || 0),
        isRecurringContribution: !!modal.isRecurringContribution,
        isFixedInterestRate
      };
      setLedger((prev) => {
        const monthData = prev[activeMonthKey] || { data: { inflows: [], outflows: [], savings: [], debt: [] }, goals: [], food: [] };
        const updated = modal.mode === 'add' ? [...monthData.data.savings, entryToSave] : monthData.data.savings.map((e) => (e.id === modal.id ? entryToSave : e));
        return { ...prev, [activeMonthKey]: { ...monthData, data: { ...monthData.data, savings: updated } } };
      });
    } else if (modal.bladeId === 'debt') {
      const currentBalance = parseFloat(modal.currentBalance) || 0;
      const interestRate = parseFloat(modal.interestRate) || 0;
      const days = modal.previousPaymentDate ? getDaysBetweenDates(modal.previousPaymentDate, modal.paymentDate || '') : FALLBACK_DEBT_ACCRUAL_DAYS;
      const entryToSave: DebtEntry = {
        id: modal.mode === 'add' ? Date.now().toString() : modal.id!, name: modal.name,
        currentBalance, interestRate,
        minimumPayment: parseFloat(modal.minimumPayment) || 0, actualPayment: parseFloat(modal.actualPayment) || 0,
        interestAccrued: calculateDailyDebtInterest(currentBalance, interestRate, days),
        paymentDate: modal.paymentDate || undefined
      };
      setLedger((prev) => {
        const monthData = prev[activeMonthKey] || { data: { inflows: [], outflows: [], savings: [], debt: [] }, goals: [], food: [] };
        const updated = modal.mode === 'add' ? [...monthData.data.debt, entryToSave] : monthData.data.debt.map((e) => (e.id === modal.id ? entryToSave : e));
        return { ...prev, [activeMonthKey]: { ...monthData, data: { ...monthData.data, debt: updated } } };
      });
    } else {
      const bladeId = modal.bladeId as 'inflows' | 'outflows';
      const entryToSave: Entry = {
        id: modal.mode === 'add' ? Date.now().toString() : modal.id!, name: modal.name, expected: parseFloat(modal.expected) || 0, actual: parseFloat(modal.actual) || 0,
        category: modal.category || undefined, ...(bladeId === 'outflows' && { tag: modal.tag }),
        isRecurring: !!modal.isRecurring,
        ...(bladeId === 'inflows' && modal.isRecurring && {
          recurringProfile: {
            frequency: (modal.recurringFreq || 'monthly_last_day') as RecurringFrequency,
            ...(modal.recurringFreq === 'fortnightly' && { fortnightStartWeek: (modal.fortnightStartWeek === 2 ? 2 : 1) as 1 | 2 })
          }
        })
      };
      setLedger((prev) => {
        const monthData = prev[activeMonthKey] || { data: { inflows: [], outflows: [], savings: [], debt: [] }, goals: [], food: [] };
        const updated = modal.mode === 'add' ? [...monthData.data[bladeId], entryToSave] : monthData.data[bladeId].map((e) => (e.id === modal.id ? entryToSave : e));
        return { ...prev, [activeMonthKey]: { ...monthData, data: { ...monthData.data, [bladeId]: updated } } };
      });
    }
    return true;
  };

  const handleFoodSave = (foodModal: FoodModalState): boolean => {
    if (!foodModal.item || !foodModal.price) return false;
    const entryToSave: FoodEntry = { id: foodModal.mode === 'add' ? Date.now().toString() : foodModal.id!, category: foodModal.category || 'General', store: foodModal.store, item: foodModal.item, method: foodModal.method, price: parseFloat(foodModal.price) || 0, date: foodModal.date };
    setLedger((prev) => {
      const monthData = prev[activeMonthKey] || { data: { inflows: [], outflows: [], savings: [], debt: [] }, goals: [], food: [] };
      return { ...prev, [activeMonthKey]: { ...monthData, food: foodModal.mode === 'add' ? [...(monthData.food || []), entryToSave] : (monthData.food || []).map((f) => (f.id === foodModal.id ? entryToSave : f)) } };
    });
    return true;
  };

  // Removes the entry from this month onward (month keys sort lexicographically, so string
  // comparison works); past months keep their historical record. Also tombstones the id so
  // carryover effects don't immediately re-inject it back from the still-intact prior month.
  const handleRemoveEntry = (bladeId: 'inflows' | 'outflows' | 'savings' | 'debt', id: string) => {
    setLedger((prev) => {
      const updated: GlobalLedger = {};
      Object.keys(prev).forEach((key) => {
        if (key < activeMonthKey) {
          updated[key] = prev[key];
          return;
        }
        const blade = (prev[key].data[bladeId] as Array<{ id: string }>).filter((e) => e.id !== id);
        const removedIds = Array.from(new Set([...(prev[key].removedIds || []), id]));
        updated[key] = { ...prev[key], data: { ...prev[key].data, [bladeId]: blade }, removedIds };
      });
      return updated;
    });
  };

  const handleRemoveFood = (id: string) => {
    setLedger((prev) => {
      if (!prev[activeMonthKey]) return prev;
      return { ...prev, [activeMonthKey]: { ...prev[activeMonthKey], food: prev[activeMonthKey].food.filter((f) => f.id !== id) } };
    });
  };

  // Removes the goal from this month onward only, and tombstones the id so it isn't re-carried
  // forward from the still-intact prior month; past months keep their historical record.
  const handleRemoveGoal = (id: string) => {
    setLedger((prev) => {
      const updated: GlobalLedger = {};
      Object.keys(prev).forEach((key) => {
        if (key < activeMonthKey) {
          updated[key] = prev[key];
          return;
        }
        const removedIds = Array.from(new Set([...(prev[key].removedIds || []), id]));
        updated[key] = { ...prev[key], goals: prev[key].goals.filter((g) => g.id !== id), removedIds };
      });
      return updated;
    });
  };

  // Merges spreadsheet rows into their months (skipping rows that already exist) and reports what changed.
  const importEntries = (months: Record<string, ImportedMonth>): ImportSummary => {
    const stamp = Date.now();
    let sequence = 0;
    const { ledger: merged, summary } = mergeImportedMonths(ledger, months, () => `imp_${stamp}_${sequence++}`);
    setLedger(merged);
    return summary;
  };

  // Strips the goal from every month in the ledger, past and future.
  const handleRemoveGoalEverywhere = (id: string) => {
    setLedger((prev) => {
      const updated: GlobalLedger = {};
      Object.keys(prev).forEach((key) => {
        updated[key] = { ...prev[key], goals: prev[key].goals.filter((g) => g.id !== id) };
      });
      return updated;
    });
  };

  return { ledger, currentYear, setCurrentYear, currentMonth, setCurrentMonth, goToCurrentMonth, activeMonthKey, activeGoals, activeFood, activeData, handleModalSave, handleFoodSave, handleRemoveEntry, handleRemoveFood, handleRemoveGoal, handleRemoveGoalEverywhere, importEntries };
};