import { useEffect, useState } from 'react';
import type { DeviceEdition } from '../types';

export type ResolvedEdition = 'web' | 'phone' | 'tablet' | 'tv';

function detectViewportEdition(): ResolvedEdition {
  if (typeof window === 'undefined') return 'web';
  const w = window.innerWidth;
  if (w < 640) return 'phone';
  if (w < 1024) return 'tablet';
  return 'web';
}

export function getUrlEditionOverride(): DeviceEdition | null {
  if (typeof window === 'undefined') return null;
  try {
    const param = new URLSearchParams(window.location.search).get('edition')?.toLowerCase();
    if (param === 'web' || param === 'phone' || param === 'tablet' || param === 'tv' || param === 'auto') {
      return param;
    }
  } catch {
    // ignore
  }
  return null;
}

export function useDeviceEdition(preference: DeviceEdition = 'auto'): ResolvedEdition {
  const [viewportEdition, setViewportEdition] = useState<ResolvedEdition>(() =>
    detectViewportEdition()
  );

  useEffect(() => {
    const handleResize = () => setViewportEdition(detectViewportEdition());
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  if (preference === 'web' || preference === 'phone' || preference === 'tablet' || preference === 'tv') {
    return preference;
  }
  return viewportEdition;
}
