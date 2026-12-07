import type { KeyboardEvent as ReactKeyboardEvent } from 'react';

const OVERLAY_NAVIGATION_KEYS = new Set([
  'Escape',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Home',
  'End',
  'Enter',
  ' ',
]);

/**
 * Stops propagation of Escape, navigation keys, and single-key shortcuts from
 * open floating overlays so underlying `window` listeners (such as the Lightbox
 * viewer) never navigate or close underneath.
 */
export function stopOverlayKeyPropagation(
  event: KeyboardEvent | ReactKeyboardEvent<HTMLElement>,
): void {
  if (
    OVERLAY_NAVIGATION_KEYS.has(event.key) ||
    (event.key.length === 1 && !event.metaKey && !event.ctrlKey && !event.altKey)
  ) {
    event.stopPropagation();
  }
}
