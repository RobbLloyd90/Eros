import { getInputStyle, getLabelStyle, getPrimaryButtonStyle } from '../../src/utils/formStyles';

const tStyle = { colors: { metricBg: '#111', primary: '#eee', secondary: '#aaa', pos: '#0f0' } };

describe('formStyles', () => {
  test('builds light and dark input styles', () => {
    const light = getInputStyle(tStyle, 'cybercore', true);
    const dark = getInputStyle(tStyle, 'nothing_os', false);
    expect(light).toMatchObject({
      backgroundColor: '#111', color: '#eee', border: '1px solid rgba(0,0,0,0.1)',
      padding: '12px', borderRadius: '8px', width: '100%', fontFamily: 'inherit'
    });
    expect(dark.border).toBe('1px solid rgba(255,255,255,0.1)');
    expect(dark.fontFamily).toBe("'DotGothic16', sans-serif");
  });

  test('builds label styles from secondary color and theme', () => {
    expect(getLabelStyle(tStyle, 'nothing_glow')).toEqual({
      fontSize: '10px',
      color: '#aaa',
      letterSpacing: '1px',
      fontWeight: 700,
      fontFamily: "'DotGothic16', sans-serif"
    });
  });

  test('builds primary button styles for light and dark modes', () => {
    const light = getPrimaryButtonStyle(tStyle, 'cybercore', true);
    const dark = getPrimaryButtonStyle(tStyle, 'nothing_os', false);
    expect(light).toMatchObject({
      backgroundColor: '#0f0', color: '#fff', border: 'none', padding: '14px',
      cursor: 'pointer', fontFamily: 'inherit'
    });
    expect(light.boxShadow).toContain('0 4px 10px');
    expect(dark.color).toBe('#000');
    expect(dark.boxShadow).toBe('inset 0 2px 2px rgba(255,255,255,0.4)');
  });
});
