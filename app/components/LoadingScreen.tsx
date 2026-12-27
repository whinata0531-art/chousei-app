'use client';

import { Loader2 } from 'lucide-react';
import BrandLogo from './BrandLogo';

export default function LoadingScreen() {
  return (
    <div className="fixed inset-0 z-50 bg-white dark:bg-[#0a0a0a] flex flex-col">
      <div className="w-full max-w-xl mx-auto p-4 mt-6">
        <div className="flex items-center px-1 min-h-[38px]">
          <BrandLogo />
        </div>
      </div>
      <div className="flex-1 flex flex-col items-center justify-center gap-3 text-gray-500 dark:text-gray-400 pb-24">
        <Loader2 size={36} className="animate-spin text-blue-600 dark:text-blue-400" />
        <p className="text-sm font-bold tracking-wide">読み込み中...</p>
      </div>
    </div>
  );
}
