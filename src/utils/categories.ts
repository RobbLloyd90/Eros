export const DEFAULT_FOOD_CATEGORIES = ['Food', 'Drink', 'Alcohol', 'Coffee', 'Snack'];

export const findCategory = (name: string, categories: string[], aliases: Record<string, string> = {}): string | undefined => {
  const target = name.trim().toLowerCase();
  return aliases[target] ?? categories.find((category) => category.toLowerCase() === target);
};
