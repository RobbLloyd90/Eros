export const INFLOW_CATEGORIES = ['Salary', 'Investment', 'Freelance', 'Gift', 'Other'];
import type { SavingsCategory } from '../../types';

export const SAVINGS_CATEGORIES: SavingsCategory[] = [
  'Pension', 'Stocks & Shares', 'Regular Savings', 'Fixed-Rate Savings', 'Cash Savings',
  'Lifetime ISA', 'Cash ISA', 'Stocks & Shares ISA', 'Junior ISA', 'SIPP', 'Junior SIPP',
  'Bonds', 'Crypto'
];

// Common abbreviations resolve to the full preset instead of creating a duplicate category.
export const SAVINGS_CATEGORY_ALIASES: Record<string, SavingsCategory> = {
  's&s': 'Stocks & Shares',
  'lisa': 'Lifetime ISA',
  's&s isa': 'Stocks & Shares ISA',
  'jisa': 'Junior ISA',
  'self-invested personal pension': 'SIPP',
  'self invested personal pension': 'SIPP',
  'junior self-invested personal pension': 'Junior SIPP',
  'junior self invested personal pension': 'Junior SIPP'
};

export const OUTFLOW_CATEGORIES = ['Housing', 'Utilities', 'Groceries', 'Transport', 'Insurance', 'Entertainment', 'Other'];
