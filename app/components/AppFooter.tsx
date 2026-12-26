'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { isLegalPath, saveLegalReturnPath } from '@/lib/utils';

export default function AppFooter() {
  const pathname = usePathname() || '/';
  const hideContact = pathname === '/settings' || pathname === '/contact';
  const inLegalFlow = isLegalPath(pathname);

  const isEditPage = pathname.startsWith('/event/') && pathname.endsWith('/edit');
  const hasBottomFixedBar = pathname === '/' || pathname.startsWith('/event/');
  const bottomPaddingClass = isEditPage ? 'pb-36' : hasBottomFixedBar ? 'pb-28' : 'pb-10';

  const linkClass = (href: string) =>
    pathname === href
      ? 'text-gray-600 dark:text-gray-300 font-bold'
      : 'hover:text-gray-600 dark:hover:text-gray-300 transition-colors';

  const handleClick = () => {
    if (!inLegalFlow) saveLegalReturnPath();
  };

  return (
    <footer
      className={`mt-4 pt-2 ${bottomPaddingClass} px-4 text-center text-xs text-gray-400 dark:text-gray-500 flex flex-wrap items-center justify-center gap-x-3 gap-y-1`}
    >
      <Link
        href="/terms"
        replace={inLegalFlow}
        onClick={handleClick}
        aria-current={pathname === '/terms' ? 'page' : undefined}
        className={linkClass('/terms')}
      >
        利用規約
      </Link>
      <span>·</span>
      <Link
        href="/privacy"
        replace={inLegalFlow}
        onClick={handleClick}
        aria-current={pathname === '/privacy' ? 'page' : undefined}
        className={linkClass('/privacy')}
      >
        プライバシーポリシー
      </Link>
      {!hideContact && (
        <>
          <span>·</span>
          <Link
            href="/contact"
            replace={inLegalFlow}
            onClick={handleClick}
            aria-current={pathname === '/contact' ? 'page' : undefined}
            className={linkClass('/contact')}
          >
            お問い合わせ
          </Link>
        </>
      )}
    </footer>
  );
}
