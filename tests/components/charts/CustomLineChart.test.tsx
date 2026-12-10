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

  const monthLabels = () => Array.from(host.querySelectorAll('[aria-label="Month axis"] span')).map((n) => n.textContent);
  const plot = () => host.querySelector<HTMLElement>('[aria-label^="Chart plot"]')!;
  const pointer = (type: string, pointerId: number, clientX: number, clientY = 50) => {
    const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientX, clientY });
    Object.defineProperty(event, 'pointerId', { value: pointerId });
    act(() => { plot().dispatchEvent(event); });
  };
  const year = Array.from({ length: 12 }, (_, i) => `M${i}`);
  const renderYear = () => {
    render({ labels: year, datasets: [{ label: 'Savings', color: '#0f0', data: year.map((_, i) => i * 100) }, { label: 'Debt', color: '#f00', data: year.map(() => 1234.5) }] });
    jest.spyOn(plot(), 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, width: 300, height: 120, right: 300, bottom: 120, x: 0, y: 0, toJSON: () => ({}) });
  };

  it('opens on the latest three months with a scroll indicator', () => {
    renderYear();
    expect(monthLabels()).toEqual(['M9', 'M10', 'M11']);
    expect(host.querySelector<HTMLElement>('[data-testid="viewport-thumb"]')?.style.width).toBe('25%');
  });

  it('shows every label and no scroll indicator when the history fits', () => {
    render({ labels: ['JAN', 'FEB'], datasets: [{ label: 'Out', color: '#f00', data: [1, 2] }] });
    expect(monthLabels()).toEqual(['JAN', 'FEB']);
    expect(host.querySelector('[data-testid="viewport-thumb"]')).toBeNull();
  });

  it('drags horizontally to reveal earlier months', () => {
    renderYear();
    pointer('pointerdown', 1, 50);
    pointer('pointermove', 1, 150);
    pointer('pointermove', 1, 250);
    pointer('pointerup', 1, 250);
    expect(monthLabels()).toEqual(['M7', 'M8', 'M9']);
    expect(host.querySelector('[role="status"]')).toBeNull();
  });

  it('pinches outward to zoom in and inward to zoom out', () => {
    renderYear();
    pointer('pointerdown', 1, 100);
    pointer('pointerdown', 2, 200);
    pointer('pointermove', 1, 50);
    pointer('pointermove', 2, 250);
    expect(monthLabels()).toEqual(['M10']);
    pointer('pointermove', 1, 140);
    pointer('pointermove', 2, 160);
    pointer('pointerup', 1, 140);
    pointer('pointerup', 2, 160);
    expect(monthLabels()).toEqual(['M2', 'M5', 'M8', 'M11']);
    expect(host.querySelector('[role="status"]')).toBeNull();
  });

  it('taps a point to show every dataset value for that month, and taps again to hide it', () => {
    renderYear();
    pointer('pointerdown', 1, 152);
    pointer('pointerup', 1, 152);
    const readout = host.querySelector('[role="status"]');
    expect(readout?.textContent).toContain('M10');
    expect(readout?.textContent).toContain('Savings: £1,000.00');
    expect(readout?.textContent).toContain('Debt: £1,234.50');
    expect(host.querySelector('[data-testid="selection-guide"]')).not.toBeNull();

    pointer('pointerdown', 1, 150);
    pointer('pointerup', 1, 150);
    expect(host.querySelector('[role="status"]')).toBeNull();
  });

  it('ignores taps that miss every point', () => {
    renderYear();
    pointer('pointerdown', 1, 100);
    pointer('pointerup', 1, 100);
    expect(host.querySelector('[role="status"]')).toBeNull();
  });

  it('keeps plot gestures from reaching the widget tap/long-press handlers', () => {
    const onPointerDown = jest.fn();
    const onClick = jest.fn();
    act(() => root.render(
      <div onPointerDown={onPointerDown} onClick={onClick}>
        <CustomLineChart data={{ labels: ['JAN'], datasets: [{ label: 'V', color: '#0f0', data: [1] }] }} theme="cybercore" tStyle={tStyle} isLight={false} />
      </div>
    ));
    pointer('pointerdown', 1, 10);
    act(() => { plot().dispatchEvent(new MouseEvent('click', { bubbles: true })); });
    expect(onPointerDown).not.toHaveBeenCalled();
    expect(onClick).not.toHaveBeenCalled();
  });
});
