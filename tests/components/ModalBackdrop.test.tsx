import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { ModalBackdrop } from '../../src/components/ModalBackdrop';

const renderBackdrop = (props: Partial<React.ComponentProps<typeof ModalBackdrop>> = {}) => {
  const container = document.createElement('div');
  act(() => createRoot(container).render(
    <ModalBackdrop isOpen isLight={false} tStyle={{ colors: { modalBg: '#123', primary: '#fff' } }} {...props}>
      <span>modal contents</span>
    </ModalBackdrop>
  ));
  return container;
};

describe('ModalBackdrop', () => {
  it('only renders children while open', () => {
    expect(renderBackdrop().textContent).toContain('modal contents');
    expect(renderBackdrop({ isOpen: false }).textContent).toBe('');
  });

  it('applies light/dark overlay styles and custom panel overrides', () => {
    const dark = renderBackdrop();
    expect((dark.firstElementChild as HTMLElement).style.backgroundColor).toBe('rgba(0, 0, 0, 0.6)');
    const light = renderBackdrop({ isLight: true, maxWidth: '500px', zIndex: 250, panelStyle: { padding: '7px' } });
    const overlay = light.firstElementChild as HTMLElement;
    const panel = overlay.firstElementChild as HTMLElement;
    expect(overlay.style.backgroundColor).toBe('rgba(255, 255, 255, 0.4)');
    expect(overlay.style.zIndex).toBe('250');
    expect(panel.style.maxWidth).toBe('500px');
    expect(panel.style.padding).toBe('7px');
  });
});
