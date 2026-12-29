'use client';

import { createContext, useContext, useEffect, useState } from 'react';
import { watchInstallation, type InstallAction } from '@/lib/install-app';

export const InstallContext = createContext<InstallAction>(null);

export function useInstallApp() {
  return useContext(InstallContext);
}

async function registerWorker() {
  try {
    // Browsers with storage disabled can throw on the property access itself.
    await navigator.serviceWorker?.register('/sw.js');
  } catch (error) {
    console.warn('Offline page unavailable:', error);
  }
}

export function PwaProvider({ children }: { children: React.ReactNode }) {
  const [action, setAction] = useState<InstallAction>(null);

  useEffect(() => watchInstallation(window, setAction), []);

  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !window.isSecureContext) return;
    void registerWorker();
  }, []);

  return <InstallContext.Provider value={action}>{children}</InstallContext.Provider>;
}
