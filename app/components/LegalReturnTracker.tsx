'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { isLegalPath, saveLegalReturnPath } from '@/lib/utils';

export default function LegalReturnTracker() {
  const pathname = usePathname();

  useEffect(() => {
    if (!pathname || isLegalPath(pathname)) return;
    const search = typeof window !== 'undefined' ? window.location.search : '';
    saveLegalReturnPath(`${pathname}${search}`);
  }, [pathname]);

  return null;
}
