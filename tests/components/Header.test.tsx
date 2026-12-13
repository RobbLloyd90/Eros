import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { Header } from '../../src/components/Header';

const tStyle = {
  header: { background: '#000' },
  value: { color: '#0f0', neg: '#f00' },
  colors: { primary: '#fff', secondary: '#aaa', pos: '#0f0', metricBg: '#222' }
};

const buildProps = (overrides: Record<string, unknown> = {}) => ({
  theme: 'cybercore' as const,
  isLight: false,
  tStyle,
  currentView: 'dashboard' as const,
  currentYear: 2026,
  currentMonth: 5,
  onBackToDashboard: jest.fn(),
  onBackToYear: jest.fn(),
  onViewActiveYears: jest.fn(),
  onNavigateToSettings: jest.fn(),
  openAddModal: jest.fn(),
  currentMargin: 2000,
  ...overrides
});

const renderHeader = (props = buildProps()) => {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => root.render(<Header {...props as any} />));
  return { container, root, props };
};

describe('Header', () => {
  let root: Root | undefined;

  afterEach(() => {
    if (root) act(() => root?.unmount());
    root = undefined;
    document.body.innerHTML = '';
  });

  it.each([
    [2000, '+£2000.00', '#0f0'],
    [-42.5, '-£42.50', '#f00'],
    [undefined, '+£0.00', '#0f0']
  ])('formats margin %s as signed currency', (margin, expected, color) => {
    const rendered = renderHeader(buildProps({ currentMargin: margin }));
    root = rendered.root;
    const value = Array.from(rendered.container.querySelectorAll('div')).find((node) => node.textContent === expected) as HTMLElement;
    expect(value).toBeDefined();
    expect(value.style.color).toBe(color === '#0f0' ? 'rgb(0, 255, 0)' : 'rgb(255, 0, 0)');
  });

  it.each([
    ['dashboard', 'Dashboard'],
    ['years', 'ACTIVE YEARS'],
    ['year', 'CALENDAR YEAR [2026]'],
    ['month', 'MONTH'],
    ['food', 'FOOD BUDGET'],
    ['settings', 'SYSTEM SETTINGS']
  ])('shows the expected title for %s', (currentView, title) => {
    const rendered = renderHeader(buildProps({ currentView }));
    root = rendered.root;
    expect(rendered.container.textContent).toContain(title);
    expect(rendered.container.textContent).toContain('Budget Remaing [MAY]');
  });

  it('routes home, year, settings, and add actions from the month view', () => {
    const rendered = renderHeader(buildProps({ currentView: 'month' }));
    root = rendered.root;
    const buttons = Array.from(rendered.container.querySelectorAll('button'));

    buttons.forEach((button) => act(() => button.dispatchEvent(new MouseEvent('click', { bubbles: true }))));

    expect(rendered.props.onBackToDashboard).toHaveBeenCalledTimes(1);
    expect(rendered.props.onBackToYear).toHaveBeenCalledTimes(1);
    expect(rendered.props.onNavigateToSettings).toHaveBeenCalledTimes(1);
    expect(rendered.props.openAddModal).toHaveBeenCalledTimes(1);
  });

  it('shows the active-years control immediately to the right of home in year view', () => {
    const rendered = renderHeader(buildProps({ currentView: 'year' }));
    root = rendered.root;
    const buttons = Array.from(rendered.container.querySelectorAll('button'));

    expect(buttons[0].getAttribute('aria-label')).toBe('Return to dashboard');
    expect(buttons[1].getAttribute('aria-label')).toBe('View active years');
    act(() => buttons[1].click());
    expect(rendered.props.onViewActiveYears).toHaveBeenCalledTimes(1);
  });

  it('hides navigation and add controls on dashboard and settings as appropriate', () => {
    const dashboard = renderHeader();
    root = dashboard.root;
    expect(dashboard.container.querySelectorAll('button')).toHaveLength(1);
    act(() => root?.unmount());
    root = undefined;
    document.body.innerHTML = '';

    const settings = renderHeader(buildProps({ currentView: 'settings' }));
    root = settings.root;
    expect(settings.container.querySelectorAll('button')).toHaveLength(1);
  });
});
