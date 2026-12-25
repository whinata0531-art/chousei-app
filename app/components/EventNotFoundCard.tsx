'use client';

import Link from 'next/link';
import { CalendarX2, Home } from 'lucide-react';

export default function EventNotFoundCard() {
  return (
    <div className="min-h-[75vh] flex flex-col items-center justify-center p-4">
      <div className="max-w-md w-full bg-white dark:bg-gray-900 rounded-2xl shadow-lg p-7 sm:p-8 text-center border-t-4 border-t-blue-500 border border-gray-100 dark:border-gray-800">
        <div className="flex justify-center mb-5">
          <div className="bg-blue-50 dark:bg-blue-900/30 p-4 rounded-full">
            <CalendarX2 className="text-blue-600 dark:text-blue-400 w-11 h-11" />
          </div>
        </div>

        <h1 className="text-xl sm:text-2xl font-extrabold text-gray-800 dark:text-gray-100 mb-3 tracking-tight">
          イベントが見つかりません
        </h1>

        <p className="text-gray-600 dark:text-gray-400 text-sm leading-relaxed mb-7 space-y-1">
          <span className="block">
            URLが間違っているか、このイベントはすでに削除された可能性があります。
          </span>
          <span className="block">
            共有されたリンクが途中で切れていないかご確認ください。
          </span>
        </p>

        <Link
          href="/"
          className="w-full inline-flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600 text-white py-3 px-4 rounded-xl font-bold transition-colors shadow-md"
        >
          <Home size={18} />
          <span>トップページへ戻る</span>
        </Link>
      </div>
    </div>
  );
}
