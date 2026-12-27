'use client';

import { Loader2 } from 'lucide-react';
import BrandLogo from './BrandLogo';

export default function LoadingScreen() {
  return (
    <div className="fixed inset-0 z-50 bg-white dark:bg-[#0a0a0a] flex flex-col items-center justify-center pb-8">
      <div className="mb-6">
        <BrandLogo />
      </div>
      <div className="flex flex-col items-center gap-3 text-gray-500 dark:text-gray-400">
        <Loader2 size={36} className="animate-spin text-blue-600 dark:text-blue-400" />
        <p className="text-sm font-bold tracking-wide">読み込み中...</p>
      </div>
    </div>
  );
}
