/**
 * Horizontal viewport for time-series charts, measured in month "slots".
 * Slot `i` spans [i, i + 1] and its point sits at the centre (i + 0.5),
 * so the visible window is [start, start + span] out of `count` slots.
 */
export interface ChartViewport {
  start: number;
  span: number;
}

export const DEFAULT_VISIBLE_MONTHS = 3;
export const MIN_VISIBLE_MONTHS = 1;
/** Half of the 44px minimum touch target. */
export const POINT_HIT_RADIUS_PX = 22;

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

export const clampViewport = (view: ChartViewport, count: number): ChartViewport => {
  const span = clamp(view.span, Math.min(MIN_VISIBLE_MONTHS, count), count);
  return { span, start: clamp(view.start, 0, count - span) };
};

/** Shows the most recent months, since they're usually the most relevant. */
export const getDefaultViewport = (count: number): ChartViewport => {
  const span = Math.min(DEFAULT_VISIBLE_MONTHS, count);
  return { span, start: count - span };
};

/** Positive `deltaPx` (finger moving right) reveals earlier months. */
export const panViewport = (view: ChartViewport, deltaPx: number, widthPx: number, count: number): ChartViewport => {
  if (widthPx <= 0) return view;
  return clampViewport({ ...view, start: view.start - (deltaPx / widthPx) * view.span }, count);
};

/**
 * Zooms the pinch-start viewport by `scale` (>1 zooms in), keeping the slot that was under
 * `anchorStartPx` underneath the fingers' current midpoint `anchorNowPx` (pinch + pan).
 */
export const zoomViewport = (
  view: ChartViewport,
  scale: number,
  anchorStartPx: number,
  anchorNowPx: number,
  widthPx: number,
  count: number
): ChartViewport => {
  if (widthPx <= 0 || !Number.isFinite(scale) || scale <= 0) return view;
  const anchorSlot = view.start + (anchorStartPx / widthPx) * view.span;
  const span = clamp(view.span / scale, Math.min(MIN_VISIBLE_MONTHS, count), count);
  return clampViewport({ span, start: anchorSlot - (anchorNowPx / widthPx) * span }, count);
};

/** X position of slot `index`'s point as a 0–1 fraction of the visible width (may fall outside 0–1). */
export const getPointFraction = (index: number, view: ChartViewport): number => (index + 0.5 - view.start) / view.span;

/** Index of the point within the hit radius of `xPx`, or null if the tap missed every point. */
export const getPointAtX = (xPx: number, widthPx: number, view: ChartViewport, count: number): number | null => {
  if (widthPx <= 0 || count === 0) return null;
  const index = clamp(Math.round(view.start + (xPx / widthPx) * view.span - 0.5), 0, count - 1);
  return Math.abs(getPointFraction(index, view) * widthPx - xPx) <= POINT_HIT_RADIUS_PX ? index : null;
};

/** Label stride so roughly five labels fit at any zoom, counted back from the latest month. */
export const getLabelStride = (span: number): number => Math.max(1, Math.ceil(span / 5));
