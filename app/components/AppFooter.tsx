'use client';

import { Fragment } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { isLegalPath, saveLegalReturnPath } from '@/lib/utils';

const FOOTER_ITEMS = [
  { href: '/terms', label: '利用規約' },
  { href: '/privacy', label: 'プライバシーポリシー' },
  { href: '/contact', label: 'お問い合わせ' },
] as const;

export default function AppFooter() {
  const pathname = usePathname() || '/';
  const inLegalFlow = isLegalPath(pathname);
  const visibleItems = FOOTER_ITEMS.filter(item => item.href !== pathname);

  if (visibleItems.length === 0) return null;

  const isEditPage = pathname.startsWith('/event/') && pathname.endsWith('/edit');
  const hasBottomFixedBar = pathname === '/' || pathname.startsWith('/event/');
  const bottomPaddingClass = isEditPage ? 'pb-36' : hasBottomFixedBar ? 'pb-28' : 'pb-10';

  const handleClick = () => {
    if (!inLegalFlow) saveLegalReturnPath();
  };

  return (
    <footer
      className={`mt-4 pt-2 ${bottomPaddingClass} px-4 text-center text-xs text-gray-400 dark:text-gray-500 flex flex-wrap items-center justify-center gap-x-3 gap-y-1`}
    >
      {visibleItems.map((item, idx) => (
        <Fragment key={item.href}>
          {idx > 0 && <span>·</span>}
          <Link
            href={item.href}
            replace={inLegalFlow}
            onClick={handleClick}
            className="hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
          >
            {item.label}
          </Link>
        </Fragment>
      ))}
    </footer>
  );
}
