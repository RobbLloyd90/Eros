import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import App from '../src/App';
import { useAuth } from '../src/context/AuthContext';
import { useLedgerData } from '../src/hooks/useLedgerData';

jest.mock('../src/context/AuthContext', () => ({
  AuthProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  useAuth: jest.fn()
}));

jest.mock('../src/hooks/useLedgerData', () => ({
  useLedgerData: jest.fn()
}));

jest.mock('../src/theme', () => ({
  getThemeStyles: () => ({
    screen: {},
    header: {},
    row: {},
    value: { neg: '#f00' },
    colors: { primary: '#fff', secondary: '#aaa', pos: '#0f0', neg: '#f00', metricBg: '#111' }
  })
}));

jest.mock('../src/components/GlobalStyles', () => ({ GlobalStyles: () => <style /> }));
jest.mock('../src/components/LiquidBackground', () => ({ LiquidBackground: () => <div>background</div> }));
jest.mock('../src/components/LockScreen', () => ({ LockScreen: () => <div>locked</div> }));
jest.mock('../src/components/ViewRouter', () => ({ ViewRouter: () => <div>router</div> }));
jest.mock('../src/components/Header', () => ({
  Header: (props: any) => (
    <header>
      <span data-testid="margin">{props.currentMargin}</span>
      <span data-testid="view">{props.currentView}</span>
      <button onClick={props.onBackToDashboard}>dashboard</button>
      <button onClick={props.onBackToYear}>year</button>
      <button onClick={props.onNavigateToSettings}>settings</button>
      <button onClick={props.openAddModal}>add</button>
    </header>
  )
}));
jest.mock('../src/context/AppStateContext', () => ({
  AppStateProvider: ({ value, children }: any) => (
    <section>
      <span data-testid="theme">{value.theme}</span>
      <span data-testid="charts">{value.charts.map((chart: any) => chart.id).join(',')}</span>
      <button onClick={() => value.handleThemeChange('bondi')}>change theme</button>
      <button onClick={() => value.setView('food')}>food view</button>
      <button onClick={() => value.openEditEntry('debt', {
        id: 'loan', name: 'Loan', currentBalance: 1000, interestRate: 4, minimumPayment: 25,
        actualPayment: 30, interestAccrued: 3, category: 'Debt', paymentDate: '2026-04-30',
        isRecurringContribution: true, isFixedInterestRate: true
      })}>edit entry</button>
      <button onClick={() => value.openEditEntry('inflows', {
        id: 'pay', name: 'Salary', actual: 2000, isRecurring: true,
        recurringProfile: { frequency: 'fortnightly', fortnightStartWeek: 2 }
      })}>edit income</button>
      <button onClick={() => value.openEditFood({
        id: 'food', category: 'Coffee', store: 'Cafe', item: 'Latte',
        method: 'Credit', price: 4.5, date: '2026-05-01'
      })}>edit food</button>
      <button onClick={() => value.openEditGoal({
        id: 'goal', name: 'House', targetAmount: 10000, targetDate: '2027-01', linkedSavings: ['saving']
      })}>edit goal</button>
      <button onClick={() => value.openDeleteGoal({ id: 'goal', name: 'House' })}>delete goal</button>
      <button onClick={() => value.setChartModal((previous: any) => ({
        ...previous, isOpen: true, mode: 'add', type: 'bar', source: 'outflows', targetIds: []
      }))}>add chart state</button>
      <button onClick={() => value.setChartModal((previous: any) => ({
        ...previous, isOpen: true, mode: 'edit', id: 'saved', type: 'line',
        source: 'savings_trend', targetIds: []
      }))}>edit chart state</button>
      <button onClick={() => value.setDeleteChartModal({
        isOpen: true, chartId: 'saved', chartTitle: 'Saved'
      })}>delete chart state</button>
      {children}
    </section>
  )
}));
jest.mock('../src/components/AppModals', () => ({
  AppModals: (props: any) => (
    <aside>
      <span data-testid="entry-open">{String(props.modal.isOpen)}</span>
      <span data-testid="entry-state">{JSON.stringify(props.modal)}</span>
      <span data-testid="food-open">{String(props.foodModal.isOpen)}</span>
      <span data-testid="food-state">{JSON.stringify(props.foodModal)}</span>
      <span data-testid="chart-state">{JSON.stringify(props.chartModal)}</span>
      <span data-testid="delete-goal-state">{JSON.stringify(props.deleteGoalModal)}</span>
      <button onClick={props.handleModalSave}>save entry</button>
      <button onClick={props.handleFoodSave}>save food</button>
      <button onClick={props.handleChartSave}>save chart</button>
      <button onClick={props.handleConfirmChartDelete}>confirm chart delete</button>
      <button onClick={props.handleRemoveGoalFromHere}>remove goal here</button>
      <button onClick={props.handleRemoveGoalEverywhere}>remove goal everywhere</button>
    </aside>
  )
}));

const mockUseAuth = useAuth as jest.Mock;
const mockUseLedgerData = useLedgerData as jest.Mock;
const updateTheme = jest.fn();
const updateCharts = jest.fn();

const ledgerState = {
  ledger: {},
  currentYear: 2026,
  setCurrentYear: jest.fn(),
  currentMonth: 5,
  setCurrentMonth: jest.fn(),
  goToCurrentMonth: jest.fn(),
  activeMonthKey: '2026-05',
  activeGoals: [],
  activeFood: [],
  activeData: {
    inflows: [{ id: 'income', name: 'Income', actual: 3000 }],
    outflows: [{ id: 'rent', name: 'Rent', actual: 1000 }],
    savings: [{ id: 'saving', name: 'Saving', contribution: 400 }],
    debt: [{ id: 'debt', name: 'Debt', actualPayment: 100 }]
  },
  handleModalSave: jest.fn(() => true),
  handleFoodSave: jest.fn(() => true),
  handleRemoveEntry: jest.fn(),
  handleRemoveFood: jest.fn(),
  handleRemoveGoal: jest.fn(),
  handleRemoveGoalEverywhere: jest.fn()
};

const renderApp = () => {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => root.render(<App />));
  return { container, root };
};

const clickByText = (container: HTMLElement, text: string) => {
  const button = Array.from(container.querySelectorAll('button')).find((node) => node.textContent === text);
  act(() => button?.dispatchEvent(new MouseEvent('click', { bubbles: true })));
};

describe('App', () => {
  let root: Root | undefined;

  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-05-15T12:00:00Z'));
    mockUseLedgerData.mockReturnValue(ledgerState);
    mockUseAuth.mockReturnValue({
      isAuthenticated: true,
      currentUser: { id: 'user', theme: 'aero_g3', charts: [] },
      updateTheme,
      updateCharts
    });
  });

  afterEach(() => {
    if (root) act(() => root?.unmount());
    root = undefined;
    document.body.innerHTML = '';
    jest.useRealTimers();
  });

  it('shows the lock screen until authentication succeeds', () => {
    mockUseAuth.mockReturnValue({ isAuthenticated: false });
    const rendered = renderApp();
    root = rendered.root;
    expect(rendered.container.textContent).toBe('locked');
  });

  it('calculates remaining budget from outflows, savings, and debt payments', () => {
    const rendered = renderApp();
    root = rendered.root;
    expect(rendered.container.querySelector('[data-testid="margin"]')?.textContent).toBe('1500');
    expect(rendered.container.textContent).toContain('router');
  });

  it('loads persisted charts exactly and forwards theme updates', () => {
    mockUseAuth.mockReturnValue({
      isAuthenticated: true,
      currentUser: {
        id: 'user',
        theme: 'nothing_glow',
        charts: [{ id: 'saved', title: 'Saved', type: 'bar', source: 'outflows' }]
      },
      updateTheme,
      updateCharts
    });
    const rendered = renderApp();
    root = rendered.root;

    expect(rendered.container.querySelector('[data-testid="theme"]')?.textContent).toBe('nothing_glow');
    expect(rendered.container.querySelector('[data-testid="charts"]')?.textContent).toBe('saved');
    clickByText(rendered.container, 'change theme');
    expect(updateTheme).toHaveBeenCalledWith('bondi');
  });

  it('routes settings and opens the entry add modal from the header', () => {
    const rendered = renderApp();
    root = rendered.root;

    clickByText(rendered.container, 'settings');
    expect(rendered.container.querySelector('[data-testid="view"]')?.textContent).toBe('settings');
    clickByText(rendered.container, 'year');
    expect(rendered.container.querySelector('[data-testid="view"]')?.textContent).toBe('year');
    clickByText(rendered.container, 'dashboard');
    expect(rendered.container.querySelector('[data-testid="view"]')?.textContent).toBe('dashboard');
    expect(ledgerState.goToCurrentMonth).toHaveBeenCalledTimes(1);
    clickByText(rendered.container, 'add');
    expect(rendered.container.querySelector('[data-testid="entry-open"]')?.textContent).toBe('true');
  });

  it('seeds the default chart when a user has no saved chart configuration', () => {
    mockUseAuth.mockReturnValue({
      isAuthenticated: true,
      currentUser: { id: 'user', theme: 'aero_g3' },
      updateTheme,
      updateCharts
    });
    const rendered = renderApp();
    root = rendered.root;
    expect(rendered.container.querySelector('[data-testid="charts"]')?.textContent).toBe('c1');
  });

  it('opens food add mode with a frozen current date', () => {
    const rendered = renderApp();
    root = rendered.root;
    clickByText(rendered.container, 'food view');
    clickByText(rendered.container, 'add');
    expect(rendered.container.querySelector('[data-testid="food-state"]')?.textContent).toContain('"isOpen":true');
    expect(rendered.container.querySelector('[data-testid="food-state"]')?.textContent).toContain('"date":"2026-05-15"');
  });

  it('prefills and saves edited entries, food, and goals', () => {
    const rendered = renderApp();
    root = rendered.root;

    clickByText(rendered.container, 'edit entry');
    expect(rendered.container.querySelector('[data-testid="entry-state"]')?.textContent).toContain('"id":"loan"');
    clickByText(rendered.container, 'save entry');
    expect(ledgerState.handleModalSave).toHaveBeenCalledWith(expect.objectContaining({ id: 'loan', mode: 'edit' }));
    expect(rendered.container.querySelector('[data-testid="entry-open"]')?.textContent).toBe('false');

    clickByText(rendered.container, 'edit food');
    expect(rendered.container.querySelector('[data-testid="food-state"]')?.textContent).toContain('"price":"4.5"');
    clickByText(rendered.container, 'save food');
    expect(ledgerState.handleFoodSave).toHaveBeenCalledWith(expect.objectContaining({ id: 'food', mode: 'edit' }));
    expect(rendered.container.querySelector('[data-testid="food-open"]')?.textContent).toBe('false');

    clickByText(rendered.container, 'edit goal');
    expect(rendered.container.querySelector('[data-testid="entry-state"]')?.textContent).toContain('"targetAmount":"10000"');
  });

  it('reloads the recurring income settings when editing an inflow', () => {
    const rendered = renderApp();
    root = rendered.root;
    clickByText(rendered.container, 'edit income');
    const state = JSON.parse(rendered.container.querySelector('[data-testid="entry-state"]')!.textContent!);
    expect(state).toEqual(expect.objectContaining({
      isRecurring: true, recurringFreq: 'fortnightly', fortnightStartWeek: 2
    }));
  });

  it('closes the entry and food popups after a new entry is saved', () => {
    const rendered = renderApp();
    root = rendered.root;

    clickByText(rendered.container, 'add');
    expect(rendered.container.querySelector('[data-testid="entry-open"]')?.textContent).toBe('true');
    clickByText(rendered.container, 'save entry');
    expect(ledgerState.handleModalSave).toHaveBeenCalledWith(expect.objectContaining({ mode: 'add' }));
    expect(rendered.container.querySelector('[data-testid="entry-open"]')?.textContent).toBe('false');

    clickByText(rendered.container, 'food view');
    clickByText(rendered.container, 'add');
    expect(rendered.container.querySelector('[data-testid="food-open"]')?.textContent).toBe('true');
    clickByText(rendered.container, 'save food');
    expect(rendered.container.querySelector('[data-testid="food-open"]')?.textContent).toBe('false');
  });

  it('keeps the popups open with the typed input when a save is rejected', () => {
    ledgerState.handleModalSave.mockReturnValueOnce(false);
    ledgerState.handleFoodSave.mockReturnValueOnce(false);
    const rendered = renderApp();
    root = rendered.root;

    clickByText(rendered.container, 'edit entry');
    clickByText(rendered.container, 'save entry');
    expect(rendered.container.querySelector('[data-testid="entry-open"]')?.textContent).toBe('true');
    expect(rendered.container.querySelector('[data-testid="entry-state"]')?.textContent).toContain('"name":"Loan"');

    clickByText(rendered.container, 'edit food');
    clickByText(rendered.container, 'save food');
    expect(rendered.container.querySelector('[data-testid="food-open"]')?.textContent).toBe('true');
    expect(rendered.container.querySelector('[data-testid="food-state"]')?.textContent).toContain('"item":"Latte"');
  });

  it('routes both goal deletion scopes using the selected goal id', () => {
    const rendered = renderApp();
    root = rendered.root;
    clickByText(rendered.container, 'delete goal');
    expect(rendered.container.querySelector('[data-testid="delete-goal-state"]')?.textContent).toContain('"goalId":"goal"');
    clickByText(rendered.container, 'remove goal here');
    clickByText(rendered.container, 'remove goal everywhere');
    expect(ledgerState.handleRemoveGoal).toHaveBeenCalledWith('goal');
    expect(ledgerState.handleRemoveGoalEverywhere).toHaveBeenCalledWith('goal');
  });

  it('adds, edits, and deletes chart configurations', () => {
    mockUseAuth.mockReturnValue({
      isAuthenticated: true,
      currentUser: {
        id: 'user',
        theme: 'aero_g3',
        charts: [{ id: 'saved', title: 'Saved', type: 'bar', source: 'outflows' }]
      },
      updateTheme,
      updateCharts
    });
    const rendered = renderApp();
    root = rendered.root;
    clickByText(rendered.container, 'add chart state');
    clickByText(rendered.container, 'save chart');
    expect(updateCharts).toHaveBeenLastCalledWith(expect.arrayContaining([
      expect.objectContaining({ id: 'saved' }),
      expect.objectContaining({ type: 'bar', source: 'outflows', title: 'Outgoings (By Item)' })
    ]));

    clickByText(rendered.container, 'edit chart state');
    clickByText(rendered.container, 'save chart');
    expect(updateCharts).toHaveBeenLastCalledWith(expect.arrayContaining([
      expect.objectContaining({ id: 'saved', type: 'line', source: 'savings_trend' })
    ]));

    clickByText(rendered.container, 'delete chart state');
    clickByText(rendered.container, 'confirm chart delete');
    expect(updateCharts).toHaveBeenLastCalledWith([
      expect.not.objectContaining({ id: 'saved' })
    ]);
  });
});
