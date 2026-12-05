import React, { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { CustomPieChart } from '../../../src/components/charts/CustomPieChart';

const tStyle = { colors: { primary: '#fff', secondary: '#999', modalBg: '#111' } };

describe('CustomPieChart', () => {
  let host: HTMLDivElement;
  let root: Root;
  beforeEach(() => { host = document.createElement('div'); root = createRoot(host); });
  afterEach(() => act(() => root.unmount()));

  it('positions slices cumulatively and renders percentage legends', () => {
    act(() => root.render(<CustomPieChart theme="cybercore" tStyle={tStyle} isLight={false} data={[
      { label: 'Rent', value: 60, percentage: 60, color: '#f00' },
      { label: 'Food', value: 40, percentage: 40, color: '#0f0' }
    ]} />));
    const slices = host.querySelectorAll('circle[stroke]');
    expect(slices).toHaveLength(2);
    expect(slices[0].getAttribute('stroke-dasharray')).toBe('60 40');
    expect(slices[0].getAttribute('stroke-dashoffset')).toBe('0');
    expect(slices[1].getAttribute('stroke-dashoffset')).toBe('-60');
    expect(host.textContent).toContain('RENT60%');
    expect(host.textContent).toContain('FOOD40%');
  });

  it('keeps the legend scrollable and renders an empty state', () => {
    const data = Array.from({ length: 5 }, (_, i) => ({
      label: `Item ${i}`, value: 20, percentage: 20, color: `#00${i}`
    }));
    act(() => root.render(<CustomPieChart theme="cybercore" tStyle={tStyle} isLight data={data} />));
    expect(host.querySelector('div[style*="overflow-y: auto"]')).not.toBeNull();

    act(() => root.render(<CustomPieChart theme="cybercore" tStyle={tStyle} isLight data={[]} />));
    expect(host.textContent).toBe('NO DATA');
  });
});
