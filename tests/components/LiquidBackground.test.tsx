import React, { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { LiquidBackground } from '../../src/components/LiquidBackground';

describe('LiquidBackground', () => {
  let host: HTMLDivElement;
  let root: Root;
  beforeEach(() => { host = document.createElement('div'); root = createRoot(host); });
  afterEach(() => act(() => root.unmount()));

  it.each([
    ['aero_g3', 'rgb(224, 242, 254)'],
    ['cybercore', 'rgb(3, 0, 8)'],
    ['bondi', 'rgb(5, 6, 8)'],
    ['softtech', 'rgb(14, 17, 22)'],
    ['nothing_os', 'rgb(0, 0, 0)']
  ])('renders the %s palette without intercepting input', (theme, background) => {
    act(() => root.render(<LiquidBackground theme={theme as any} />));
    const rootElement = host.firstElementChild as HTMLElement;
    expect(rootElement.style.backgroundColor).toBe(background);
    expect(rootElement.style.pointerEvents).toBe('none');
  });

  it('only adds the dotted grid for Nothing themes', () => {
    act(() => root.render(<LiquidBackground theme="nothing_glow" />));
    expect(host.querySelector('[style*="radial-gradient"]')).not.toBeNull();
    act(() => root.render(<LiquidBackground theme="cybercore" />));
    expect(host.querySelector('[style*="radial-gradient"]')).toBeNull();
  });

  it('falls back to the aero palette for an unknown runtime theme', () => {
    act(() => root.render(<LiquidBackground theme={'unknown' as any} />));
    expect((host.firstElementChild as HTMLElement).style.backgroundColor).toBe('rgb(224, 242, 254)');
  });
});
