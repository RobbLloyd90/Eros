import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { ViewRouter } from '../../src/components/ViewRouter';

// Uses the real framer-motion AnimatePresence. The home button switches the view to the dashboard
// and resets the month in the same update; the outgoing page must still finish leaving.

type MockState = Record<string, unknown> & { view: string; activeMonthKey: string };
let mockState: MockState;

jest.mock('../../src/context/AppStateContext', () => ({ useAppState: () => mockState }));
jest.mock('../../src/components/Dashboard', () => ({ Dashboard: () => <div>DASHBOARD VIEW</div> }));
jest.mock('../../src/components/YearView', () => ({ YearView: () => <div>YEAR VIEW</div> }));
jest.mock('../../src/components/SettingsView', () => ({ SettingsView: () => <div>SETTINGS VIEW</div> }));
jest.mock('../../src/components/Blade', () => ({ Blade: ({ config }: { config: { title: string } }) => <div>BLADE {config.title}</div> }));
jest.mock('../../src/components/EntryRow', () => ({ EntryRow: () => null }));
jest.mock('../../src/components/charts/FoodPieChart', () => ({ FoodPieChart: () => null }));

const baseState = (view: string, month: number): MockState => ({
  view,
  currentMonth: month,
  currentYear: 2026,
  activeMonthKey: `2026-${String(month).padStart(2, '0')}`,
  setCurrentMonth: jest.fn(),
  setCurrentYear: jest.fn(),
  activeData: { inflows: [], outflows: [], savings: [], debt: [] },
  activeGoals: [],
  activeFood: [],
  theme: 'cybercore',
  isLight: false,
  tStyle: {
    colors: { primary: '#fff', secondary: '#aaa', pos: '#0f0', neg: '#f00', metricBg: '#111' },
    row: {},
    bladeContainer: () => ({})
  },
  openEditEntry: jest.fn(),
  handleRemoveEntry: jest.fn(),
  openEditGoal: jest.fn(),
  openDeleteGoal: jest.fn(),
  openEditFood: jest.fn(),
  handleRemoveFood: jest.fn()
});

const waitFor = async (check: () => boolean, timeoutMs = 3000) => {
  const start = Date.now();
  while (!check()) {
    if (Date.now() - start > timeoutMs) return false;
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 20)); });
  }
  return true;
};

describe('returning home from a different month', () => {
  let host: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
  });

  afterEach(() => {
    act(() => root.unmount());
    host.remove();
  });

  it.each([
    ['month', 'BLADE'],
    ['food', 'FOOD']
  ])('leaves the %s page and shows the dashboard when the month resets at the same time', async (view, marker) => {
    mockState = baseState(view, 11);
    act(() => root.render(<ViewRouter />));
    expect(host.textContent).toContain(marker);

    mockState = baseState('dashboard', 12);
    act(() => root.render(<ViewRouter />));

    expect(await waitFor(() => host.textContent === 'DASHBOARD VIEW')).toBe(true);
  });
});
