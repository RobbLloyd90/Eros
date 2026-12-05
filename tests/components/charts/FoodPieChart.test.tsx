import React, { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { FoodPieChart } from '../../../src/components/charts/FoodPieChart';

const tStyle = { colors: { primary: '#fff', secondary: '#999', modalBg: '#111' } };
const food = (id: string, category: string, price: number) => ({
  id, category, price, item: id, store: 'Shop', date: '2026-01-01', method: 'Debit/Cash' as const
});

describe('FoodPieChart', () => {
  let host: HTMLDivElement;
  let root: Root;
  beforeEach(() => { host = document.createElement('div'); root = createRoot(host); });
  afterEach(() => act(() => root.unmount()));

  const render = (theme: any, entries = [food('a', 'Food', 20), food('b', 'Food', 10), food('c', 'Coffee', 10)]) =>
    act(() => root.render(<FoodPieChart foodEntries={entries} theme={theme} tStyle={tStyle} isLight={false} />));

  it('aggregates categories and sorts the legend by spend', () => {
    render('cybercore');
    expect(host.textContent).toContain('FOOD75%');
    expect(host.textContent).toContain('COFFEE25%');
    expect(host.textContent!.indexOf('FOOD')).toBeLessThan(host.textContent!.indexOf('COFFEE'));
    const slices = host.querySelectorAll('circle[stroke]');
    expect(Number(slices[0].getAttribute('stroke-dasharray')!.split(' ')[0])).toBeCloseTo(75);
    expect(slices[1].getAttribute('stroke-dashoffset')).toBe('-75');
  });

  it('applies Nothing theme color overrides', () => {
    render('nothing_glow');
    expect(host.querySelector('circle[stroke]')?.getAttribute('stroke')).toBe('#CEFF00');
    render('nothing_os');
    const slices = host.querySelectorAll('circle[stroke]');
    expect(slices[0].getAttribute('stroke')).toBe('#fff');
    expect(slices[1].getAttribute('stroke')).toBe('#555');
  });

  it('renders an empty state', () => {
    render('cybercore', []);
    expect(host.textContent).toBe('NO DATA TO VISUALIZE');
  });
});
