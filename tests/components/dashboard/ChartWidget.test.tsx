import React, { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { ChartWidget } from '../../../src/components/dashboard/ChartWidget';

const mockGetLineChartData = jest.fn(() => ({ labels: ['JAN'], datasets: [{ label: 'Value', data: [1], color: '#0f0' }] }));
jest.mock('../../../src/utils/chartDataEngine', () => ({ getLineChartData: (...args: any[]) => mockGetLineChartData(...args) }));
jest.mock('../../../src/components/charts/CustomPieChart', () => ({ CustomPieChart: () => <div>PIE CHART</div> }));
jest.mock('../../../src/components/charts/CustomBarChart', () => ({ CustomBarChart: () => <div>BAR CHART</div> }));
jest.mock('../../../src/components/charts/CustomLineChart', () => ({ CustomLineChart: () => <div>LINE CHART</div> }));
jest.mock('framer-motion', () => ({
  motion: { div: ({ children, ...props }: any) => <div {...props}>{children}</div> }
}));

const tStyle = { colors: { primary: '#fff', secondary: '#999' } };
const baseChart = { id: 'c1', title: 'Spending', type: 'pie' as const, source: 'food' as const };

describe('ChartWidget', () => {
  let host: HTMLDivElement;
  let root: Root;
  const onEdit = jest.fn();
  const onDelete = jest.fn();
  const vibrate = jest.fn();
  beforeEach(() => {
    jest.useFakeTimers();
    Object.defineProperty(navigator, 'vibrate', { configurable: true, value: vibrate });
    host = document.createElement('div'); root = createRoot(host);
  });
  afterEach(() => { act(() => root.unmount()); jest.useRealTimers(); });

  const render = (chart: any = baseChart) => act(() => root.render(<ChartWidget chart={chart} pieBarData={[]}
    ledger={{}} theme="cybercore" tStyle={tStyle} isLight={false} containerStyle={{}}
    onEdit={onEdit} onDelete={onDelete} />));

  it.each([['pie', 'PIE CHART'], ['bar', 'BAR CHART'], ['line', 'LINE CHART']])(
    'routes %s chart rendering', (type, text) => {
      render({ ...baseChart, type, source: type === 'line' ? 'netWorth' : 'food' });
      expect(host.textContent).toContain(text);
      if (type === 'line') expect(mockGetLineChartData).toHaveBeenCalled();
    }
  );

  it('long-presses to delete with haptics and suppresses the subsequent edit', () => {
    render();
    const widget = host.firstElementChild as HTMLElement;
    act(() => widget.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true })));
    act(() => jest.advanceTimersByTime(2000));
    expect(onDelete).toHaveBeenCalledWith('c1', 'Spending');
    expect(vibrate).toHaveBeenCalledWith(50);
    act(() => widget.dispatchEvent(new MouseEvent('pointerup', { bubbles: true })));
    act(() => widget.dispatchEvent(new MouseEvent('click', { bubbles: true })));
    expect(onEdit).not.toHaveBeenCalled();
  });

  it('edits after a quick release but never deletes', () => {
    render();
    const widget = host.firstElementChild as HTMLElement;
    act(() => widget.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true })));
    act(() => jest.advanceTimersByTime(100));
    act(() => widget.dispatchEvent(new MouseEvent('pointerup', { bubbles: true })));
    act(() => widget.dispatchEvent(new MouseEvent('click', { bubbles: true })));
    act(() => jest.advanceTimersByTime(2000));
    expect(onEdit).toHaveBeenCalledWith(baseChart);
    expect(onDelete).not.toHaveBeenCalled();
  });

  it('prevents the native context menu and disables text selection', () => {
    render();
    const widget = host.firstElementChild as HTMLElement;
    const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
    widget.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
    expect(widget.style.userSelect).toBe('none');
  });
});
