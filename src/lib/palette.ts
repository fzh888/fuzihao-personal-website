/**
 * Single source of truth for the brand palette.
 *
 * CSS consumers use the tokens defined in `globals.css` (`--primary`,
 * `--accent`, `--warn`, `--danger`). Canvas / WebGL contexts cannot resolve
 * CSS custom properties, so they import the raw RGB channels from here.
 *
 * Keep these values in sync with `:root` in globals.css.
 */
export const PALETTE = {
  /** Terminal neon green — dominant brand / interactive / status */
  primary: { hex: '#00ff88', rgb: '0, 255, 136' },
  /** Electric cyan — secondary data / links */
  accent: { hex: '#00d4ff', rgb: '0, 212, 255' },
  /** Amber — warnings / highlights */
  warn: { hex: '#f59e0b', rgb: '245, 158, 11' },
  /** Red — danger */
  danger: { hex: '#ef4444', rgb: '239, 68, 68' },
} as const;

/** Build an rgba() string from a palette channel set. */
export function rgba(channel: keyof typeof PALETTE, alpha: number): string {
  return `rgba(${PALETTE[channel].rgb}, ${alpha})`;
}
