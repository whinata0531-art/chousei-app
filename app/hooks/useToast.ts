'use client';

import { useState, useCallback, useRef, useEffect } from 'react';

export type ToastType = 'success' | 'info' | 'error';
export type ToastMessage = { message: string; type: ToastType };

export function useToast(defaultType: ToastType = 'success', durationMs = 3200) {
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback(
    (message: string, type: ToastType = defaultType) => {
      if (timerRef.current) clearTimeout(timerRef.current);
      setToast({ message, type });
      timerRef.current = setTimeout(() => {
        setToast(prev => (prev?.message === message ? null : prev));
        timerRef.current = null;
      }, durationMs);
    },
    [defaultType, durationMs]
  );

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  return { toast, setToast, showToast };
}
