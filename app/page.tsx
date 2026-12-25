'use client';

import { useState } from 'react';
import { Link as LinkIcon, Share2, ChevronRight, Settings, ArrowUp, Edit3, Check, CalendarCheck2, CheckCircle2 } from 'lucide-react';
import Link from 'next/link';
import { useTopPageLogic } from '@/app/hooks/useTopPageLogic';
import CreateEventTab from '@/app/components/CreateEventTab';
import RecentEventsModal from '@/app/components/RecentEventsModal';
import { buildShortEventUrl, copyTextToClipboard, saveLegalReturnPath } from '@/lib/utils';

export default function TopPage() {
  const logic = useTopPageLogic();
  const [copied, setCopied] = useState(false);

  if (logic.createdEventId) {
    const eventUrl = buildShortEventUrl(window.location.origin, logic.createdEventId);
    const handleCopy = async () => {
      const ok = await copyTextToClipboard(eventUrl);
      if (ok) {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    };

    return (
      <div className="max-w-xl mx-auto p-6 mt-10 bg-white dark:bg-gray-900 rounded-xl shadow-md space-y-6">
        <h1 className="text-2xl font-bold text-center text-green-600 dark:text-green-400 flex items-center justify-center gap-2">
          <CheckCircle2 size={24} className="shrink-0" />
          <span>イベント作成完了</span>
        </h1>
        <div className="bg-blue-50 dark:bg-blue-900/20 p-6 rounded-xl border border-blue-200 dark:border-blue-800/30 shadow-sm text-center">
          <p className="font-bold text-lg text-blue-900 dark:text-blue-300 mb-2">共有＆集計用 URL</p>
          <p className="text-sm text-blue-700 dark:text-blue-400 mb-4">※回答も集計の確認も、この短縮URL一つで全員ができます！</p>
          <div className="flex items-center gap-2 mb-4">
            <input readOnly value={eventUrl} className="flex-1 p-3 bg-white dark:bg-gray-800 border dark:border-gray-700 rounded-lg text-sm text-gray-700 dark:text-gray-200 focus:outline-none" />
            <button
              type="button"
              onClick={handleCopy}
              className={`p-3 text-white rounded-lg transition-colors ${
                copied ? 'bg-green-600 hover:bg-green-700' : 'bg-blue-500 hover:bg-blue-600'
              }`}
              title="短縮URLをコピー"
            >
              {copied ? <Check size={20} /> : <LinkIcon size={20} />}
            </button>
          </div>
          
          <div className="space-y-3">
            <button onClick={() => logic.handleShare(eventUrl)} className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-lg flex items-center justify-center gap-2 shadow-md transition-all">
              <Share2 size={20} /> LINEやXでメンバーに共有する
            </button>
            <Link href={`/event/${logic.createdEventId}`} className="w-full py-3 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-800/50 font-bold rounded-lg flex items-center justify-center gap-2 shadow-sm transition-all">
              さっそく自分で回答する <ChevronRight size={20} />
            </Link>
            <Link href={`/event/${logic.createdEventId}/edit`} className="w-full py-2.5 bg-transparent hover:bg-blue-100/50 dark:hover:bg-gray-800 text-gray-600 dark:text-gray-400 text-sm font-bold rounded-lg flex items-center justify-center gap-1.5 transition-all">
              <Edit3 size={16} /> 日程や内容を修正する
            </Link>
          </div>
        </div>
      </div>
    );
  }
  
  return (
    <div className="max-w-xl mx-auto p-4 mt-6 pb-28 [overflow-anchor:none]">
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

      <footer className="mt-8 mb-2 text-center text-xs text-gray-400 dark:text-gray-500 flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
        <Link
          href="/terms"
          onClick={() => saveLegalReturnPath()}
          className="hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
        >
          利用規約
        </Link>
        <span>·</span>
        <Link
          href="/privacy"
          onClick={() => saveLegalReturnPath()}
          className="hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
        >
          プライバシーポリシー
        </Link>
        <span>·</span>
        <Link
          href="/contact"
          onClick={() => saveLegalReturnPath()}
          className="hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
        >
          お問い合わせ
        </Link>
      </footer>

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
