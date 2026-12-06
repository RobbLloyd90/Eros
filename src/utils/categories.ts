export const DEFAULT_FOOD_CATEGORIES = ['Food', 'Drink', 'Alcohol', 'Coffee', 'Snack'];

/** Case-insensitive lookup so "coffee" resolves to the existing "Coffee" instead of duplicating it. */
export const findCategory = (name: string, categories: string[], aliases: Record<string, string> = {}): string | undefined => {
  const target = name.trim().toLowerCase();
  return aliases[target] ?? categories.find((category) => category.toLowerCase() === target);
};
