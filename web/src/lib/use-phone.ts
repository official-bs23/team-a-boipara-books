import { useSyncExternalStore } from 'react';

/** The same width as the phone styles in `frame.css`. */
const PHONE = '(width < 640px)';

function subscribe(changed: () => void) {
  const query = window.matchMedia(PHONE);
  query.addEventListener('change', changed);
  return () => query.removeEventListener('change', changed);
}

/** True while the window is as narrow as a phone. Use it only where the page itself differs; prefer styles. */
export function usePhone(): boolean {
  return useSyncExternalStore(subscribe, () => window.matchMedia(PHONE).matches);
}
