import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { PRESET_CATEGORIES, useCustomCategories } from '../../src/hooks/useCustomCategories';
import { useAuth } from '../../src/context/AuthContext';
import type { CategoryScope } from '../../src/types';

jest.mock('../../src/context/AuthContext', () => ({ useAuth: jest.fn() }));

const mockUseAuth = useAuth as jest.Mock;

describe('useCustomCategories', () => {
  let root: Root;
  let result: ReturnType<typeof useCustomCategories>;
  const updateCustomCategories = jest.fn();

  const render = (scope: CategoryScope, customCategories?: Record<string, string[]>, hasUser = true) => {
    mockUseAuth.mockReturnValue({
      currentUser: hasUser ? { id: 'u1', customCategories } : null,
      updateCustomCategories
    });
    function Harness() {
      result = useCustomCategories(scope);
      return null;
    }
    act(() => root.render(React.createElement(Harness)));
  };

  beforeEach(() => {
    root = createRoot(document.createElement('div'));
  });

  afterEach(() => act(() => root.unmount()));

  it.each(['food', 'inflows', 'outflows'] as const)('returns the %s presets and only that scope\'s saved categories', (scope) => {
    render(scope, { food: ['Brunch'], inflows: ['Rental'], outflows: ['Vet'] });
    expect(result.presets).toBe(PRESET_CATEGORIES[scope]);
    expect(result.categories).toEqual({ food: ['Brunch'], inflows: ['Rental'], outflows: ['Vet'] }[scope]);
  });

  it('defaults to no custom categories for new or logged-out users', () => {
    render('food', undefined);
    expect(result.categories).toEqual([]);
    render('outflows', undefined, false);
    expect(result.categories).toEqual([]);
  });

  it('saves a trimmed new category to its own scope', () => {
    render('outflows', { outflows: ['Vet'] });
    act(() => result.addCategory('  Gym  '));
    expect(updateCustomCategories).toHaveBeenCalledWith('outflows', ['Vet', 'Gym']);
  });

  it('ignores blank names and case-insensitive duplicates of presets or saved categories', () => {
    render('outflows', { outflows: ['Vet'] });
    act(() => {
      result.addCategory('   ');
      result.addCategory('housing');
      result.addCategory('VET');
    });
    expect(updateCustomCategories).not.toHaveBeenCalled();
  });

  it('removes only the chosen category from its scope', () => {
    render('inflows', { inflows: ['Rental', 'Tips'] });
    act(() => result.removeCategory('Rental'));
    expect(updateCustomCategories).toHaveBeenCalledWith('inflows', ['Tips']);
  });
});
