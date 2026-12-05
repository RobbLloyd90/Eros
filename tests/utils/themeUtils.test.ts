import {
  getContrastTextColor,
  getLabelFontFamily,
  getMonoFontFamily,
  isNothingTheme
} from '../../src/utils/themeUtils';

describe('themeUtils', () => {
  test.each(['nothing_os', 'nothing_glow'] as const)('recognizes %s', (theme) => {
    expect(isNothingTheme(theme)).toBe(true);
    expect(getLabelFontFamily(theme)).toBe("'DotGothic16', sans-serif");
    expect(getMonoFontFamily(theme, true)).toBe("'DotGothic16', sans-serif");
    expect(getMonoFontFamily(theme, false)).toBe("'DotGothic16', sans-serif");
    expect(getContrastTextColor(theme)).toBe('#000');
  });

  test('uses standard theme fallbacks', () => {
    expect(isNothingTheme('cybercore')).toBe(false);
    expect(getLabelFontFamily('aero_g3')).toBe('inherit');
    expect(getMonoFontFamily('bondi', true)).toBe('inherit');
    expect(getMonoFontFamily('bondi', false)).toBe("'Share Tech Mono', monospace");
    expect(getContrastTextColor('softtech')).toBe('#fff');
  });
});
