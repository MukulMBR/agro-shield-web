import { useEffect } from 'react';

let activeLocks = 0;

/**
 * Reference-counted scroll lock so multiple stacked modals/dropdowns never
 * fight over body overflow and background pages never scroll while a modal is open.
 */
export function useLockBodyScroll(locked: boolean) {
  useEffect(() => {
    if (!locked || typeof document === 'undefined') return;

    activeLocks += 1;
    if (activeLocks === 1) {
      document.documentElement.style.overflow = 'hidden';
      document.body.style.overflow = 'hidden';
    }

    return () => {
      activeLocks = Math.max(0, activeLocks - 1);
      if (activeLocks === 0) {
        document.documentElement.style.overflow = '';
        document.body.style.overflow = '';
      }
    };
  }, [locked]);
}
