import { useAuth } from '../context/AuthContext';
import type { CategoryScope } from '../types';
import { DEFAULT_FOOD_CATEGORIES, findCategory } from '../utils/categories';
import { INFLOW_CATEGORIES, OUTFLOW_CATEGORIES, SAVINGS_CATEGORIES, SAVINGS_CATEGORY_ALIASES } from '../components/entryModal/constants';

export const PRESET_CATEGORIES: Record<CategoryScope, string[]> = {
  food: DEFAULT_FOOD_CATEGORIES,
  inflows: INFLOW_CATEGORIES,
  outflows: OUTFLOW_CATEGORIES,
  savings: SAVINGS_CATEGORIES
};

const CATEGORY_ALIASES: Partial<Record<CategoryScope, Record<string, string>>> = {
  savings: SAVINGS_CATEGORY_ALIASES
};

export const useCustomCategories = (scope: CategoryScope) => {
  const { currentUser, updateCustomCategories } = useAuth();
  const presets = PRESET_CATEGORIES[scope];
  const categories = currentUser?.customCategories?.[scope] ?? [];
  const aliases = CATEGORY_ALIASES[scope] ?? {};

  const addCategory = (category: string) => {
    const name = category.trim();
    if (!name || findCategory(name, [...presets, ...categories], aliases)) return;
    updateCustomCategories(scope, [...categories, name]);
  };

  const removeCategory = (category: string) => {
    updateCustomCategories(scope, categories.filter((c) => c !== category));
  };

  return { presets, categories, aliases, addCategory, removeCategory };
};
