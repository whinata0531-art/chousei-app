'use client';

import { useId } from 'react';

export default function BrandLogo() {
  const uid = useId().replace(/:/g, '');
  const calGradId = `brand-cal-${uid}`;
  const checkGradId = `brand-chk-${uid}`;
  const maskId = `brand-mask-${uid}`;

  // app/icon.png と世界観を揃えたシャープで流麗なチェックマークパス
  const checkPath =
    'M14.2 22.8 L20.1 28.7 C20.4 29.0 20.9 28.9 21.1 28.6 C24.3 22.8 28.6 17.5 34.0 13.0 C34.3 12.7 34.0 12.2 33.6 12.4 C28.6 15.2 23.9 19.8 20.5 24.5 L16.6 20.5 C16.3 20.2 15.8 20.2 15.5 20.5 L14.2 21.8 C13.9 22.1 13.9 22.5 14.2 22.8 Z';

  return (
    <span className="inline-flex items-center gap-2 select-none">
      <svg
        viewBox="0 0 36 36"
        className="w-8 h-8 sm:w-9 sm:h-9 shrink-0"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={calGradId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#3172d6" />
            <stop offset="100%" stopColor="#1d4ed8" />
          </linearGradient>
          <linearGradient id={checkGradId} x1="0" y1="1" x2="1" y2="0">
            <stop offset="0%" stopColor="#2271b1" />
            <stop offset="52%" stopColor="#10b981" />
            <stop offset="100%" stopColor="#68c151" />
          </linearGradient>
          <mask id={maskId}>
            <rect x="0" y="0" width="36" height="36" fill="white" />
            <path
              d={checkPath}
              fill="black"
              stroke="black"
              strokeWidth="4"
              strokeLinejoin="round"
            />
          </mask>
        </defs>

        {/* カレンダー本体（チェックマーク周囲をマスクで透過切り抜き） */}
        <g mask={`url(#${maskId})`}>
          <rect x="8.5" y="3" width="3" height="6" rx="1.5" fill={`url(#${calGradId})`} />
          <rect x="18" y="3" width="3" height="6" rx="1.5" fill={`url(#${calGradId})`} />
          <rect x="2.5" y="6" width="24.5" height="24" rx="5.5" fill={`url(#${calGradId})`} />
          <rect x="5.5" y="13.5" width="18.5" height="13.5" rx="2.8" fill="#f8fafc" />
          <rect x="8.2" y="16.2" width="3.6" height="3" rx="1" fill="#93c5fd" />
          <rect x="13" y="16.2" width="3.6" height="3" rx="1" fill="#93c5fd" />
          <rect x="17.8" y="16.2" width="3.6" height="3" rx="1" fill="#93c5fd" />
          <rect x="8.2" y="20.8" width="3.6" height="3" rx="1" fill="#93c5fd" />
          <rect x="13" y="20.8" width="3.6" height="3" rx="1" fill="#93c5fd" />
        </g>

        {/* ブルー〜グリーンのチェックマーク */}
        <path d={checkPath} fill={`url(#${checkGradId})`} />
      </svg>

      <span className="text-[22px] sm:text-2xl font-black tracking-tight leading-none whitespace-nowrap">
        <span className="bg-gradient-to-br from-[#1e4fa3] to-[#2563eb] dark:from-blue-400 dark:to-sky-300 bg-clip-text text-transparent">
          最強
        </span>
        <span className="text-gray-800 dark:text-gray-100">調整</span>
      </span>
    </span>
  );
}
