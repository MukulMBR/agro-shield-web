import { useEffect, useState } from 'react';

export type ViewportMode = 'mobile' | 'desktop';

export interface DeviceExperience {
  activeMode: ViewportMode;
  width: number;
  saveData: boolean;
  reducedMotion: boolean;
}

export function classifyViewport(width: number): ViewportMode {
  return width < 900 ? 'mobile' : 'desktop';
}

export function useViewportMode(): DeviceExperience {
  const [width, setWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1280
  );

  const [reducedMotion, setReducedMotion] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  );

  const saveData =
    typeof navigator !== 'undefined' &&
    Boolean((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData);

  useEffect(() => {
    // Clear any previously saved manual override so responsive viewport always applies natively
    if (typeof window !== 'undefined') {
      localStorage.removeItem('agro_view_override');
    }

    const onResize = () => setWidth(window.innerWidth);
    window.addEventListener('resize', onResize, { passive: true });

    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onMq = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', onMq);

    return () => {
      window.removeEventListener('resize', onResize);
      mq.removeEventListener('change', onMq);
    };
  }, []);

  const activeMode = classifyViewport(width);

  return {
    activeMode,
    width,
    saveData,
    reducedMotion,
  };
}
