'use client';

import {
  CheckCircle2,
  LogOut,
  RefreshCw,
  CalendarCheck,
  Cloud,
  AlertTriangle,
} from 'lucide-react';
import GoogleLoginButton from '@/app/components/GoogleLoginButton';

type Props = {
  user: any;
  onLogout: () => void;
};

export default function GoogleCalendarSection({ user, onLogout }: Props) {
  return (
    <section className="bg-white dark:bg-gray-900 rounded-xl shadow-md border border-gray-100 dark:border-gray-800 border-t-4 border-t-emerald-500 overflow-hidden">
      <div className="px-4 sm:px-5 py-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <RefreshCw size={18} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-sm sm:text-base font-extrabold text-gray-800 dark:text-gray-100 whitespace-nowrap">
                Googleカレンダー連携
              </h2>
              {user ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 whitespace-nowrap shrink-0">
                  <CheckCircle2 size={11} /> 連携中
                </span>
              ) : (
                <span className="inline-flex items-center text-[11px] font-bold px-2 py-0.5 rounded-full bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400 whitespace-nowrap shrink-0">
                  未連携
                </span>
              )}
            </div>
            <p className="text-[11px] text-gray-500 dark:text-gray-400 truncate mt-0.5">
              予定の自動反映・端末間のデータ引き継ぎ
            </p>
          </div>
        </div>
      </div>

      <div className="px-4 sm:px-5 pb-5 pt-4 border-t border-gray-100 dark:border-gray-800">
        {user ? (
          <div className="bg-emerald-50/60 dark:bg-emerald-900/15 p-5 rounded-xl border border-emerald-200 dark:border-emerald-800/40 flex flex-col items-center text-center gap-3">
            <div className="text-emerald-700 dark:text-emerald-400 font-bold flex items-center gap-1.5 text-base">
              <CheckCircle2 size={20} /> Google連携が完了しています
            </div>
            <p className="text-xs sm:text-sm font-bold text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 px-3 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700">
              {user.email}
            </p>
            <p className="text-xs text-gray-600 dark:text-gray-400 leading-relaxed">
              回答画面の「Googleカレンダーから自動反映」で予定が被っている枠を一発で × にでき、スマホを変えても同じアカウントで履歴やシフトを引き継げます。
            </p>
            <button
              type="button"
              onClick={onLogout}
              className="mt-1 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-gray-600 dark:text-gray-300 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-700 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
            >
              <LogOut size={14} /> ログアウト
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="max-w-xs mx-auto space-y-2.5">
              <GoogleLoginButton />

              <div className="p-3 bg-yellow-50/90 dark:bg-yellow-900/20 rounded-xl text-[11px] text-yellow-800 dark:text-yellow-200 leading-relaxed border border-yellow-200 dark:border-yellow-800/40">
                <p className="font-bold mb-0.5 flex items-center gap-1.5">
                  <AlertTriangle size={13} className="text-amber-600 dark:text-amber-400 shrink-0" />
                  <span>確認画面が出た場合（審査申請準備中）</span>
                </p>
                <p className="opacity-90">
                  「Googleで確認されていません」と表示された場合は、左下の
                  <span className="font-bold bg-white/70 dark:bg-black/20 px-1 rounded mx-0.5">詳細</span>
                  ＞
                  <span className="font-bold bg-white/70 dark:bg-black/20 px-1 rounded mx-0.5">最強調整に移動</span>
                  から進めます（読み取り専用権限のみ使用しています）。
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <div className="p-3 rounded-xl bg-gray-50 dark:bg-gray-800/70 border border-gray-200 dark:border-gray-700">
                <p className="font-bold text-gray-800 dark:text-gray-100 mb-1 flex items-center gap-1.5">
                  <CalendarCheck size={14} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>空き時間を自動判定</span>
                </p>
                <p className="text-gray-500 dark:text-gray-400 leading-relaxed">
                  Googleカレンダーと照合し、予定が入っている候補枠をワンタップで × にできます（予定内容は保存しません）。
                </p>
              </div>
              <div className="p-3 rounded-xl bg-gray-50 dark:bg-gray-800/70 border border-gray-200 dark:border-gray-700">
                <p className="font-bold text-gray-800 dark:text-gray-100 mb-1 flex items-center gap-1.5">
                  <Cloud size={14} className="text-blue-600 dark:text-blue-400 shrink-0" />
                  <span>端末間のデータ引き継ぎ</span>
                </p>
                <p className="text-gray-500 dark:text-gray-400 leading-relaxed">
                  機種変更や別ブラウザでも、作成した履歴・固定シフト・過去予定コピーをそのまま復元できます。
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
