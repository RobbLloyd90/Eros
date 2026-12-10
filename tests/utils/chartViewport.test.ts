import { clampViewport, getDefaultViewport, getLabelStride, getPointAtX, getPointFraction, panViewport, zoomViewport } from '../../src/utils/chartViewport';

describe('chartViewport', () => {
  it('defaults to the latest three months, or everything when there are fewer', () => {
    expect(getDefaultViewport(12)).toEqual({ start: 9, span: 3 });
    expect(getDefaultViewport(2)).toEqual({ start: 0, span: 2 });
  });

  it('pans earlier when dragging right and clamps at both ends of the history', () => {
    const view = { start: 9, span: 3 };
    expect(panViewport(view, 100, 300, 12)).toEqual({ start: 8, span: 3 });
    expect(panViewport(view, -100, 300, 12)).toEqual(view);
    expect(panViewport(view, 10_000, 300, 12)).toEqual({ start: 0, span: 3 });
    expect(panViewport(view, 100, 0, 12)).toBe(view);
  });

  it('zooms around the pinch midpoint and clamps between one month and the full history', () => {
    // Zooming out 2x around the centre of months 9–12 keeps month 10.5 centred.
    expect(zoomViewport({ start: 6, span: 3 }, 0.5, 150, 150, 300, 12)).toEqual({ start: 4.5, span: 6 });
    expect(zoomViewport({ start: 6, span: 3 }, 0.01, 150, 150, 300, 12)).toEqual({ start: 0, span: 12 });
    expect(zoomViewport({ start: 6, span: 3 }, 100, 150, 150, 300, 12)).toEqual({ start: 7, span: 1 });
    // Moving the midpoint while pinching pans as well.
    expect(zoomViewport({ start: 6, span: 3 }, 1, 150, 250, 300, 12)).toEqual({ start: 5, span: 3 });
  });

  it('keeps a stale viewport inside a shorter history', () => {
    expect(clampViewport({ start: 9, span: 3 }, 2)).toEqual({ start: 0, span: 2 });
  });

  it('hit-tests taps within a 44px target around each point', () => {
    const view = { start: 0, span: 3 };
    expect(getPointFraction(1, view)).toBe(0.5);
    expect(getPointAtX(150, 300, view, 3)).toBe(1);
    expect(getPointAtX(171, 300, view, 3)).toBe(1);
    expect(getPointAtX(100, 300, view, 3)).toBeNull();
    expect(getPointAtX(150, 0, view, 3)).toBeNull();
  });

  it('thins month labels as the view zooms out', () => {
    expect(getLabelStride(3)).toBe(1);
    expect(getLabelStride(16)).toBe(4);
  });
});
