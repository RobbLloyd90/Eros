import React, { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { ViewRouter } from '../../src/components/ViewRouter';

let mockView = 'dashboard';
jest.mock('../../src/context/AppStateContext', () => ({ useAppState: () => ({ view: mockView }) }));
jest.mock('../../src/components/Dashboard', () => ({ Dashboard: () => <div>DASHBOARD VIEW</div> }));
jest.mock('../../src/components/YearView', () => ({ YearView: () => <div>YEAR VIEW</div> }));
jest.mock('../../src/components/ActiveYearsView', () => ({ ActiveYearsView: () => <div>ACTIVE YEARS VIEW</div> }));
jest.mock('../../src/components/MonthLedger', () => ({ MonthLedger: () => <div>MONTH VIEW</div> }));
jest.mock('../../src/components/FoodView', () => ({ FoodView: () => <div>FOOD VIEW</div> }));
jest.mock('../../src/components/SettingsView', () => ({ SettingsView: () => <div>SETTINGS VIEW</div> }));
jest.mock('framer-motion', () => ({ AnimatePresence: ({ children }: any) => <>{children}</> }));

describe('ViewRouter', () => {
  let host: HTMLDivElement;
  let root: Root;
  beforeEach(() => { host = document.createElement('div'); root = createRoot(host); mockView = 'dashboard'; });
  afterEach(() => act(() => root.unmount()));

  it.each([
    ['dashboard', 'DASHBOARD VIEW'],
    ['years', 'ACTIVE YEARS VIEW'],
    ['year', 'YEAR VIEW'],
    ['month', 'MONTH VIEW'],
    ['food', 'FOOD VIEW'],
    ['settings', 'SETTINGS VIEW']
  ])('routes %s to its view only', (view, expected) => {
    mockView = view;
    act(() => root.render(<ViewRouter />));
    expect(host.textContent).toBe(expected);
  });

  it('replaces rather than retaining the previous view', () => {
    act(() => root.render(<ViewRouter />));
    expect(host.textContent).toBe('DASHBOARD VIEW');
    mockView = 'food';
    act(() => root.render(<ViewRouter />));
    expect(host.textContent).toBe('FOOD VIEW');
    expect(host.textContent).not.toContain('DASHBOARD');
  });
});
