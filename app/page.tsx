'use client';

import { useState } from 'react';
import { Link as LinkIcon, Share2, ChevronRight, Settings, ArrowUp, Edit3, Check, CalendarCheck2, CheckCircle2 } from 'lucide-react';
import Link from 'next/link';
import { useTopPageLogic } from '@/app/hooks/useTopPageLogic';
import CreateEventTab from '@/app/components/CreateEventTab';
import RecentEventsModal from '@/app/components/RecentEventsModal';
import { buildShortEventUrl, copyTextToClipboard } from '@/lib/utils';

export default function TopPage() {
  const logic = useTopPageLogic();
  const [copied, setCopied] = useState(false);

  const toastBar = logic.toast && (
    <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 w-[92%] max-w-md pointer-events-none animate-fade-in">
      <div
        className={`px-4 py-3 rounded-xl shadow-lg border font-bold text-sm flex items-center justify-center gap-2 text-center backdrop-blur-md ${
          logic.toast.type === 'error'
            ? 'bg-red-600/95 text-white border-red-500'
            : logic.toast.type === 'info'
            ? 'bg-gray-900/95 dark:bg-gray-100/95 text-white dark:text-gray-900 border-gray-700'
            : 'bg-green-600/95 text-white border-green-500'
        }`}
      >
        <span>{logic.toast.message}</span>
      </div>
    </div>
  );

  if (logic.createdEventId) {
    const eventUrl = buildShortEventUrl(window.location.origin, logic.createdEventId);
    const handleCopy = async () => {
      const ok = await copyTextToClipboard(eventUrl);
      if (ok) {
        setCopied(true);
        logic.showToast('短縮URLをコピーしました', 'success');
        setTimeout(() => setCopied(false), 2000);
      } else {
        logic.showToast('URLのコピーに失敗しました', 'error');
      }
    };

    return (
      <div className="max-w-xl mx-auto p-4 mt-8 pb-6">
        {toastBar}
        <div className="bg-white dark:bg-gray-900 rounded-xl shadow-md border-t-4 border-t-blue-500 p-6 sm:p-8 space-y-6">
          <div className="text-center space-y-2.5">
            <div className="w-14 h-14 mx-auto rounded-full bg-blue-50 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <CheckCircle2 size={30} />
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-gray-800 dark:text-gray-100">
              イベントを作成しました
            </h1>
            <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 leading-relaxed">
              回答も集計の確認も、この短縮URLひとつで全員が利用できます。
            </p>
          </div>

          <div className="flex items-center gap-2">
            <input
              readOnly
              value={eventUrl}
              className="flex-1 min-w-0 p-3 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-700 dark:text-gray-200 focus:outline-none"
            />
            <button
              type="button"
              onClick={handleCopy}
              className={`p-3 text-white rounded-xl transition-colors shrink-0 ${
                copied ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-gray-800 hover:bg-gray-900 dark:bg-gray-100 dark:hover:bg-white dark:text-gray-900'
              }`}
              title="短縮URLをコピー"
            >
              {copied ? <Check size={20} /> : <LinkIcon size={20} />}
            </button>
          </div>

          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => logic.handleShare(eventUrl)}
              className="w-full py-3.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl flex items-center justify-center gap-2 shadow-sm transition-colors"
            >
              <Share2 size={18} />
              <span>LINEやXでメンバーに共有する</span>
            </button>
            <Link
              href={`/event/${logic.createdEventId}`}
              className="w-full py-3 bg-gray-50 dark:bg-gray-800 hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-800 dark:text-gray-100 border border-gray-200 dark:border-gray-700 font-bold rounded-xl flex items-center justify-center gap-1.5 transition-colors"
            >
              <span>さっそく自分で回答する</span>
              <ChevronRight size={18} className="text-gray-400" />
            </Link>
            <Link
              href={`/event/${logic.createdEventId}/edit`}
              className="w-full py-2.5 text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 text-xs sm:text-sm font-bold rounded-xl flex items-center justify-center gap-1.5 transition-colors"
            >
              <Edit3 size={15} />
              <span>日程や内容を修正する</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }
  
  return (
    <div className="max-w-xl mx-auto p-4 mt-6 pb-6 [overflow-anchor:none]">
      {toastBar}
      <div className="flex justify-between items-center px-1 mb-6">
        <h1 className="text-xl sm:text-2xl font-extrabold text-gray-800 dark:text-gray-100 tracking-tight inline-flex items-center gap-2 whitespace-nowrap">
          <CalendarCheck2 size={22} className="text-blue-600 dark:text-blue-400 shrink-0" />
          <span>最強調整</span>
        </h1>
        <div className="flex items-center gap-2">
          <RecentEventsModal
            recentEvents={logic.recentEvents}
            onRemove={logic.removeRecentEvent}
          />
          {/* 💡 onClickを追加して、移動する瞬間に自分の場所（トップだから '/'）をメモる！ */}
          <Link 
            href="/settings" 
            onClick={() => localStorage.setItem('returnPath', window.location.pathname)}
            className="flex items-center gap-1 text-sm bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-200 px-3 py-2 rounded-lg font-bold hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors shadow-sm border border-gray-200 dark:border-gray-700"
          >
            <Settings size={16} /> 設定
          </Link>
        </div>
      </div>

      {/* 💡 タブなしで直接イベント作成画面を表示！ */}
      <CreateEventTab logic={logic} />

      <button
        onClick={logic.scrollToTop}
        aria-hidden={!logic.showScrollTop}
        tabIndex={logic.showScrollTop ? 0 : -1}
        className={`fixed bottom-24 right-6 p-4 bg-blue-600 hover:bg-blue-700 text-white rounded-full shadow-lg transition-all duration-200 z-40 ${
          logic.showScrollTop
            ? 'opacity-100 translate-y-0 pointer-events-auto'
            : 'opacity-0 translate-y-4 pointer-events-none'
        }`}
      >
        <ArrowUp size={24} />
      </button>
    </div>
  );
}
