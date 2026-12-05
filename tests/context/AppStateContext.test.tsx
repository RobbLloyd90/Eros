import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { AppStateProvider, useAppState, type AppStateValue } from '../../src/context/AppStateContext';

const makeValue = (view: AppStateValue['view'] = 'dashboard'): AppStateValue =>
  ({
    view,
    setView: jest.fn(),
    theme: 'bondi',
    tStyle: {},
    isLight: false,
    handleThemeChange: jest.fn(),
    ledger: {},
    currentYear: 2026,
    currentMonth: 5,
    setCurrentYear: jest.fn(),
    setCurrentMonth: jest.fn(),
    charts: [],
    activeMonthKey: '2026-05',
    activeData: { inflows: [], outflows: [], savings: [], debt: [] },
    activeGoals: [],
    activeFood: [],
    setChartModal: jest.fn(),
    setDeleteChartModal: jest.fn(),
    openEditFood: jest.fn(),
    handleRemoveFood: jest.fn(),
    openEditEntry: jest.fn(),
    handleRemoveEntry: jest.fn(),
    openEditGoal: jest.fn(),
    openDeleteGoal: jest.fn(),
    privacySettings: { savings: 'off', credit: 'off' },
    setPrivacySettings: jest.fn()
  }) as AppStateValue;

describe('AppStateContext', () => {
  let container: HTMLDivElement;
  let root: Root;
  let consoleError: jest.SpyInstance;

  beforeEach(() => {
    container = document.createElement('div');
    root = createRoot(container);
    consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    act(() => root.unmount());
    consoleError.mockRestore();
  });

  it('throws when useAppState is called outside its provider', () => {
    function Consumer() {
      useAppState();
      return null;
    }
    expect(() => act(() => root.render(<Consumer />))).toThrow(
      'useAppState must be used within an AppStateProvider'
    );
  });

  it('passes through children and returns the exact provided value', () => {
    const value = makeValue();
    let observed: AppStateValue | undefined;
    function Consumer() {
      observed = useAppState();
      return <span>ledger child</span>;
    }
    act(() => root.render(<AppStateProvider value={value}><Consumer /></AppStateProvider>));
    expect(observed).toBe(value);
    expect(container.textContent).toBe('ledger child');
  });

  it('publishes a replacement value on rerender', () => {
    let observed: AppStateValue | undefined;
    function Consumer() {
      observed = useAppState();
      return null;
    }
    const first = makeValue();
    const second = makeValue('settings');
    act(() => root.render(<AppStateProvider value={first}><Consumer /></AppStateProvider>));
    expect(observed).toBe(first);
    act(() => root.render(<AppStateProvider value={second}><Consumer /></AppStateProvider>));
    expect(observed).toBe(second);
    expect(observed?.view).toBe('settings');
  });
});
