const SWIPE_THRESHOLD = 50;

export const getYearAfterSwipe = (year: number, offsetX: number) => {
  if (offsetX <= -SWIPE_THRESHOLD) return year + 1;
  if (offsetX >= SWIPE_THRESHOLD) return year - 1;
  return year;
};
