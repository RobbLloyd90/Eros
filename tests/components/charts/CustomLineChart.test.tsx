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

  const axisLabels = () => Array.from(host.querySelectorAll('[aria-label="Amount axis"] span')).map((n) => n.textContent);

  it('labels the money axis from the lowest value at the bottom to the highest at the top', () => {
    render({ labels: ['OCT', 'NOV', 'DEC'], datasets: [{ label: 'Out', color: '#f00', data: [600, 650, 652.5] }] });
    expect(axisLabels()).toEqual(['£600', '£620', '£640', '£660']);
    const tops = Array.from(host.querySelectorAll<HTMLElement>('[aria-label="Amount axis"] span')).map((n) => parseFloat(n.style.top));
    expect(tops).toEqual([100, 66.66666666666666, 33.33333333333334, 0].map((t) => expect.closeTo(t, 5)) as unknown as number[]);
  });

  it('extends the axis below zero and emphasises the zero line', () => {
    render({ labels: ['JAN', 'FEB'], datasets: [{ label: 'Net', color: '#0f0', data: [-1200, 2500] }] });
    expect(axisLabels()).toEqual(['-£2k', '£0', '£2k', '£4k']);
    expect(host.querySelector('line[stroke-dasharray="4 4"]')).not.toBeNull();
  });

  it('includes a goal target in the axis range', () => {
    render({ labels: ['JAN', 'FEB'], datasets: [{ label: 'Goal', color: '#0f0', data: [100, 200] }], targetValue: 1000 });
    expect(axisLabels().at(-1)).toBe('£1k');
  });

  it('shows at most about six month labels on long histories, always keeping the latest', () => {
    const labels = Array.from({ length: 16 }, (_, i) => `M${i}`);
    render({ labels, datasets: [{ label: 'Out', color: '#f00', data: labels.map((_, i) => i * 10) }] });
    const visible = Array.from(host.querySelectorAll<HTMLElement>('span')).filter((n) => /^M\d+$/.test(n.textContent || '') && n.style.visibility === 'visible').map((n) => n.textContent);
    expect(visible).toEqual(['M0', 'M3', 'M6', 'M9', 'M12', 'M15']);
  });
});
