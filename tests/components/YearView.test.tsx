import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { YearView } from '../../src/components/YearView';
import { MONTH_NAMES } from '../../src/config';
import { useAppState } from '../../src/context/AppStateContext';
import { getYearAfterSwipe } from '../../src/utils/yearNavigation';

jest.mock('../../src/context/AppStateContext', () => ({
  useAppState: jest.fn()
}));

const mockUseAppState = useAppState as jest.Mock;

const buildState = (overrides = {}) => ({
  currentYear: 2026,
  currentMonth: 1,
  ledger: {},
  theme: 'cybercore',
  tStyle: {
    row: { border: '1px solid rgba(255,255,255,0.12)' },
    colors: { pos: '#10b981', primary: '#ffffff' }
  },
  setCurrentMonth: jest.fn(),
  setCurrentYear: jest.fn(),
  setView: jest.fn(),
  ...overrides
});
const renderYearView = (state = buildState()) => {
  mockUseAppState.mockReturnValue(state);

  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);

  act(() => {
    root.render(<YearView />);
  });
  return {
    container,
    root,
    state
  };
};

describe('YearView', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('renders twelve month tiles in a three-column grid', () => {
    const { container } = renderYearView();

    const monthLabels = Array.from(container.querySelectorAll('span')).filter((node) =>
      MONTH_NAMES.includes(node.textContent?.trim() ?? '')
    );

    expect(monthLabels).toHaveLength(12);
    expect(container.firstElementChild).not.toBeNull();
    expect((container.firstElementChild as HTMLElement).style.gridTemplateColumns).toBe('1fr 1fr 1fr');
  });

  it('marks months with ledger data as active and leaves empty months inactive', () => {
    const ledger = {
      '2026-05': {
        data: { inflows: [], outflows: [], savings: [], debt: [] },
        goals: [],
        food: []
      }
    };

    const { container } = renderYearView(buildState({ ledger }));

    const activeTile = Array.from(container.querySelectorAll('div')).find((node) =>
      node.textContent?.includes('MAY') && node.textContent?.includes('ACTIVE')
    );
    const inactiveTile = Array.from(container.querySelectorAll('div')).find((node) =>
      node.textContent?.includes('JAN') && !node.textContent?.includes('ACTIVE')
    );

    expect(activeTile).not.toBeNull();
    expect(inactiveTile).not.toBeNull();
  });

  it('navigates to the selected month when a tile is clicked', () => {
    const state = buildState();
    const { container } = renderYearView(state);

    const marchLabel = Array.from(container.querySelectorAll('span')).find((node) =>
      node.textContent === 'MAR'
    );
    const marchTile = marchLabel?.parentElement;

    expect(marchTile).not.toBeNull();

    act(() => {
      marchTile!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });

    expect(state.setCurrentMonth).toHaveBeenCalledWith(3);
    expect(state.setView).toHaveBeenCalledWith('month');
  });

  it.each([
    [80, 2025],
    [-80, 2027],
    [49, 2026],
    [-49, 2026]
  ])('maps a horizontal swipe of %ipx to year %i', (offsetX, expectedYear) => {
    expect(getYearAfterSwipe(2026, offsetX)).toBe(expectedYear);
  });
});
