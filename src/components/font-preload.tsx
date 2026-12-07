'use client';

import ReactDOM from 'react-dom';

/**
 * Warms up the Google Fonts connections before the CSS @import kicks in.
 * Uses ReactDOM.preconnect so the hints are hoisted into <head> without
 * touching the <head> tag directly (which can cause hydration issues).
 */
export function FontPreload() {
  ReactDOM.preconnect('https://fonts.googleapis.cn', {
    crossOrigin: 'anonymous',
  });
  ReactDOM.preconnect('https://fonts.gstatic.cn', {
    crossOrigin: 'anonymous',
  });
  return null;
}
