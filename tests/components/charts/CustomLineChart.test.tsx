import React, { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { CustomLineChart } from '../../../src/components/charts/CustomLineChart';

const tStyle = { colors: { primary: '#fff', secondary: '#999', pos: '#0f0', modalBg: '#111' } };

describe('CustomLineChart', () => {
  let host: HTMLDivElement;
  let root: Root;
  beforeEach(() => { host = document.createElement('div'); root = createRoot(host); });
  afterEach(() => act(() => root.unmount()));

  const render = (data: any, theme: any = 'cybercore') =>
    act(() => root.render(<CustomLineChart data={data} theme={theme} tStyle={tStyle} isLight={false} />));

  it.each([
    [null, 'INSUFFICIENT HISTORICAL DATA'],
    [{ labels: [], datasets: [] }, 'INSUFFICIENT HISTORICAL DATA'],
    [{ labels: ['JAN'], datasets: [] }, 'INSUFFICIENT HISTORICAL DATA'],
    [{ labels: ['JAN'], datasets: [{ label: 'Empty', color: '#f00', data: [] }] }, 'NO DATA AVAILABLE']
  ])('renders a safe fallback for unusable data', (data, message) => {
    render(data);
    expect(host.textContent).toBe(message);
  });

  it('renders each dataset, markers and legend with dynamic finite coordinates', () => {
    render({
      labels: ['JAN', 'FEB'],
      datasets: [
        { label: 'Savings', color: '#0f0', data: [-10, 30] },
        { label: 'Debt', color: '#f00', data: [20, 10] }
      ],
      targetValue: Number.NaN
    });

    expect(host.querySelectorAll('polyline')).toHaveLength(2);
    expect(host.querySelectorAll('circle')).toHaveLength(4);
    expect(host.textContent).toContain('SAVINGS');
    expect(host.textContent).toContain('DEBT');
    expect(host.innerHTML).not.toContain('NaN');
    expect(host.textContent).not.toContain('TARGET:');
  });

  it('renders a positive target line and applies theme-specific stroke widths', () => {
    const data = { labels: ['JAN'], datasets: [{ label: 'Value', color: '#0ff', data: [10] }], targetValue: 25 };
    render(data, 'nothing_os');
    expect(host.textContent).toContain('TARGET: £25.00');
    expect(host.querySelector('polyline')?.getAttribute('stroke-width')).toBe('2');
    expect(host.querySelector('line[stroke-dasharray="4 4"]')).not.toBeNull();

    render(data, 'cybercore');
    expect(host.querySelector('polyline')?.getAttribute('stroke-width')).toBe('3');
  });
});
