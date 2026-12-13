import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { ActiveYearsView } from '../../src/components/ActiveYearsView';
import { useAppState } from '../../src/context/AppStateContext';

jest.mock('../../src/context/AppStateContext', () => ({
  useAppState: jest.fn()
}));

const mockUseAppState = useAppState as jest.Mock;

const buildState = (ledger: Record<string, unknown> = {}) => ({
  ledger,
  theme: 'cybercore',
  isLight: false,
  tStyle: {
    row: { border: '1px solid #333' },
    colors: { primary: '#fff', secondary: '#aaa', metricBg: '#111' }
  },
  setCurrentYear: jest.fn(),
  setView: jest.fn()
});

describe('ActiveYearsView', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement('div');
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    jest.clearAllMocks();
  });

  it('shows each valid active ledger year once in chronological order', () => {
    mockUseAppState.mockReturnValue(buildState({
      '2024-01': {},
      '2026-03': {},
      '2024-12': {},
      '2025-08': {},
      '2027-01': {},
      invalid: {},
      '2025-13': {}
    }));

    act(() => root.render(<ActiveYearsView />));

    expect(Array.from(container.querySelectorAll('button')).map((button) => button.textContent?.trim()))
      .toEqual(['2024', '2025', '2026', '2027']);
  });

  it('selects an active year and returns to its month grid', () => {
    const state = buildState({ '2025-06': {} });
    mockUseAppState.mockReturnValue(state);
    act(() => root.render(<ActiveYearsView />));

    act(() => container.querySelector('button')?.click());

    expect(state.setCurrentYear).toHaveBeenCalledWith(2025);
    expect(state.setView).toHaveBeenCalledWith('year');
  });

  it('shows an empty state when there are no active years', () => {
    mockUseAppState.mockReturnValue(buildState());
    act(() => root.render(<ActiveYearsView />));
    expect(container.textContent).toContain('NO ACTIVE YEARS YET');
  });
});
