import { useAuth } from '../context/AuthContext';
import type { CategoryScope } from '../types';
import { DEFAULT_FOOD_CATEGORIES, findCategory } from '../utils/categories';
import { INFLOW_CATEGORIES, OUTFLOW_CATEGORIES } from '../components/entryModal/constants';

export const PRESET_CATEGORIES: Record<CategoryScope, string[]> = {
  food: DEFAULT_FOOD_CATEGORIES,
  inflows: INFLOW_CATEGORIES,
  outflows: OUTFLOW_CATEGORIES
};

/**
 * Preset + user-created categories for one picker (food budget, incoming, or outgoing), saved
 * per user profile. Removing a category only hides it from the picker; entries keep their value.
 */
export const useCustomCategories = (scope: CategoryScope) => {
  const { currentUser, updateCustomCategories } = useAuth();
  const presets = PRESET_CATEGORIES[scope];
  const categories = currentUser?.customCategories?.[scope] ?? [];

  const addCategory = (category: string) => {
    const name = category.trim();
    if (!name || findCategory(name, [...presets, ...categories])) return;
    updateCustomCategories(scope, [...categories, name]);
  };

  const removeCategory = (category: string) => {
    updateCustomCategories(scope, categories.filter((c) => c !== category));
  };

  return { presets, categories, addCategory, removeCategory };
};
