'use client';

import type { ToastMessage } from '../hooks/useToast';

export default function ToastBanner({ toast }: { toast: ToastMessage | null }) {
  if (!toast) return null;

  return (
    <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 w-[92%] max-w-md pointer-events-none animate-fade-in">
      <div
        className={`px-4 py-3 rounded-xl shadow-lg border font-bold text-sm flex items-center justify-center gap-2 text-center backdrop-blur-md ${
          toast.type === 'error'
            ? 'bg-red-600/95 text-white border-red-500'
            : toast.type === 'info'
            ? 'bg-gray-900/95 dark:bg-gray-100/95 text-white dark:text-gray-900 border-gray-700'
            : 'bg-green-600/95 text-white border-green-500'
        }`}
      >
        <span>{toast.message}</span>
      </div>
    </div>
  );
}
