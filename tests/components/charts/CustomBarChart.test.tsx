import React, { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { CustomBarChart } from '../../../src/components/charts/CustomBarChart';

const tStyle = { colors: { primary: '#fff', secondary: '#999', metricBg: '#222' } };

describe('CustomBarChart', () => {
  let host: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    host = document.createElement('div');
    root = createRoot(host);
  });
  afterEach(() => act(() => root.unmount()));

  it('normalizes bar heights, formats values, and truncates labels', () => {
    act(() => root.render(<CustomBarChart theme="cybercore" tStyle={tStyle} data={[
      { label: 'Groceries', value: 25, percentage: 25, color: '#0f0' },
      { label: 'Rent', value: 100, percentage: 75, color: '#f00' }
    ]} />));

    expect(host.textContent).toContain('£25');
    expect(host.textContent).toContain('GROCE');
    expect(host.querySelectorAll('div[style*="height: 25%"]')).toHaveLength(1);
    expect(host.querySelectorAll('div[style*="height: 100%"]')).not.toHaveLength(0);
  });

  it('renders zero-valued bars without NaN and handles empty data', () => {
    act(() => root.render(<CustomBarChart theme="cybercore" tStyle={tStyle} data={[
      { label: 'Zero', value: 0, percentage: 0, color: '#000' }
    ]} />));
    expect(host.innerHTML).not.toContain('NaN');
    expect(host.querySelector('div[style*="height: 0%"]')).not.toBeNull();

    act(() => root.render(<CustomBarChart theme="cybercore" tStyle={tStyle} data={[]} />));
    expect(host.textContent).toBe('NO DATA');
  });
});
