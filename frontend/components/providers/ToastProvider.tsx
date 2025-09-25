'use client';

import { ReactNode } from 'react';

export function ToastProvider({ children }: { children: ReactNode }) {
  return <>{children}</>;
}

export function showToast(message: string) {
  // Minimal placeholder: can be replaced with a real toast lib (sonner, react-hot-toast, radix toast)
  if (typeof window !== 'undefined') {
    // eslint-disable-next-line no-console
    console.log('[Toast]', message);
  }
}


