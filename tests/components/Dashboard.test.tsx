import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { Dashboard } from '../../src/components/Dashboard';
import { useAppState } from '../../src/context/AppStateContext';

jest.mock('../../src/context/AppStateContext', () => ({
  useAppState: jest.fn()
}));

jest.mock('../../src/components/dashboard/ChartWidget', () => ({
  ChartWidget: ({ chart, onEdit, onDelete }: any) => (
    <div data-testid={`chart-${chart.id}`}>
      <span>{chart.title}</span>
      <button onClick={() => onEdit(chart)}>edit {chart.id}</button>
      <button onClick={() => onDelete(chart.id, chart.title)}>delete {chart.id}</button>
    </div>
  )
}));

const mockUseAppState = useAppState as jest.Mock;
const tStyle = {
  colors: {
    pos: '#0f0',
    neg: '#f00',
    primary: '#fff',
    secondary: '#aaa',
    metricBg: '#111'
  },
  row: { border: '1px solid #333' },
  bladeContainer: () => ({ border: '1px solid #555' })
};

const buildState = (overrides: Record<string, unknown> = {}) => ({
  theme: 'cybercore',
  tStyle,
  isLight: false,
  ledger: {
    '2026-05': {
      data: {
        inflows: [{ id: 'salary', name: 'Salary', actual: 2500 }],
        outflows: [{ id: 'rent', name: 'Rent', actual: 900 }],
        savings: [{ id: 'isa', name: 'ISA', contribution: 250 }],
        debt: [{ id: 'card', name: 'Card', actualPayment: 75 }]
      },
      goals: [],
      food: [
        { id: 'food-1', item: 'Lunch', store: 'Cafe', category: 'Food', method: 'Debit/Cash', price: 12.5, date: '2026-05-10' },
        { id: 'food-2', item: 'Coffee', store: 'Cafe', category: 'Coffee', method: 'Debit/Cash', price: 'bad', date: '2026-05-11' }
      ]
    }
  },
  currentYear: 2026,
  currentMonth: 5,
  charts: [],
  privacySettings: { savings: 'blurred', credit: 'on' },
  setView: jest.fn(),
  setChartModal: jest.fn(),
  setDeleteChartModal: jest.fn(),
  ...overrides
});

const renderDashboard = (state = buildState()) => {
  mockUseAppState.mockReturnValue(state);
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => root.render(<Dashboard />));
  return { container, root, state };
};

const click = (element: Element) => {
  act(() => element.dispatchEvent(new MouseEvent('click', { bubbles: true })));
};

describe('Dashboard', () => {
  let root: Root | undefined;

  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-05-15T12:00:00Z'));
  });

  afterEach(() => {
    if (root) act(() => root?.unmount());
    root = undefined;
    document.body.innerHTML = '';
    jest.useRealTimers();
  });

  it('aggregates the active month and includes food in total outgoings', () => {
    const rendered = renderDashboard();
    root = rendered.root;

    expect(rendered.container.textContent).toContain("MAY '26");
    expect(rendered.container.textContent).toContain('£2500.00');
    expect(rendered.container.textContent).toContain('£912.50');
    expect(rendered.container.textContent).toContain('£12.50');
    expect(rendered.container.textContent).toContain('£250.00');
    expect(rendered.container.textContent).toContain('£75.00');
  });

  it('labels the card with the same month its totals come from, not the wall clock', () => {
    const rendered = renderDashboard(buildState({ currentMonth: 6 }));
    root = rendered.root;
    expect(rendered.container.textContent).toContain("JUN '26");
    expect(rendered.container.textContent).not.toContain("MAY '26");
  });

  it('renders safe zero totals when the selected month is absent', () => {
    const rendered = renderDashboard(buildState({ ledger: {} }));
    root = rendered.root;

    expect(rendered.container.textContent?.match(/£0\.00/g)).toHaveLength(5);
  });

  it('honours off privacy mode and reveals blurred values only while held', () => {
    const rendered = renderDashboard(buildState({
      privacySettings: { savings: 'blurred', credit: 'off' }
    }));
    root = rendered.root;

    expect(rendered.container.textContent).not.toContain('Credit:');
    const savingsValue = Array.from(rendered.container.querySelectorAll('span'))
      .find((node) => node.textContent === '£250.00') as HTMLElement;
    const revealButton = savingsValue.parentElement?.querySelector('button');

    expect(savingsValue.style.filter).toBe('blur(4px)');
    act(() => revealButton?.dispatchEvent(new Event('pointerdown', { bubbles: true })));
    expect(savingsValue.style.filter).toBe('none');
    act(() => revealButton?.dispatchEvent(new Event('pointerout', { bubbles: true })));
    expect(savingsValue.style.filter).toBe('blur(4px)');
    act(() => revealButton?.dispatchEvent(new Event('pointerdown', { bubbles: true })));
    act(() => revealButton?.dispatchEvent(new Event('pointerup', { bubbles: true })));
    expect(savingsValue.style.filter).toBe('blur(4px)');
  });

  it.each([
    ['VIEW YEAR [2026] →', 'year'],
    ['VIEW LEDGER →', 'month'],
    ['FOOD BUDGET', 'food']
  ])('navigates from %s to %s', (label, destination) => {
    const rendered = renderDashboard();
    root = rendered.root;
    const labelNode = Array.from(rendered.container.querySelectorAll('*'))
      .find((node) => node.textContent === label);
    const target = label === 'FOOD BUDGET'
      ? labelNode?.parentElement?.parentElement
      : label === 'VIEW LEDGER →'
        ? labelNode
        : labelNode?.parentElement;

    click(target!);
    expect(rendered.state.setView).toHaveBeenCalledWith(destination);
  });

  it('opens add, edit, and delete chart state with complete payloads', () => {
    const chart = { id: 'chart-1', title: 'Food', type: 'pie', source: 'food', targetIds: ['goal-1'] };
    const rendered = renderDashboard(buildState({ charts: [chart] }));
    root = rendered.root;

    click(Array.from(rendered.container.querySelectorAll('button')).find((button) => button.textContent?.includes('ADD CHART'))!);
    expect(rendered.state.setChartModal).toHaveBeenCalledWith(expect.objectContaining({ isOpen: true, mode: 'add', source: 'outflows' }));

    click(Array.from(rendered.container.querySelectorAll('button')).find((button) => button.textContent === 'edit chart-1')!);
    expect(rendered.state.setChartModal).toHaveBeenLastCalledWith({
      isOpen: true,
      mode: 'edit',
      id: 'chart-1',
      title: 'Food',
      type: 'pie',
      source: 'food',
      targetIds: ['goal-1']
    });

    click(Array.from(rendered.container.querySelectorAll('button')).find((button) => button.textContent === 'delete chart-1')!);
    expect(rendered.state.setDeleteChartModal).toHaveBeenCalledWith({
      isOpen: true,
      chartId: 'chart-1',
      chartTitle: 'Food'
    });
  });
});
