import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { GlobalStyles } from '../../src/components/GlobalStyles';

describe('GlobalStyles', () => {
  it('injects offline fonts and global animation rules', () => {
    const container = document.createElement('div');
    const root = createRoot(container);

    act(() => root.render(<GlobalStyles />));

    const css = container.querySelector('style')?.textContent;
    expect(css).toContain("@font-face { font-family: 'Play'");
    expect(css).toContain('/fonts/dotgothic16-400.woff2');
    expect(css).toContain('::-webkit-scrollbar');
    expect(css).toContain('@keyframes float1');
    act(() => root.unmount());
  });
});
