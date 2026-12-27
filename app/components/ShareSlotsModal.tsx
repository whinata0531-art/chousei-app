'use client';

import { Share2, Copy, Check, X, Send } from 'lucide-react';

type Props = {
  isOpen: boolean;
  shareText: string;
  copied: boolean;
  onChangeText: (text: string) => void;
  onCopy: () => void;
  onNativeShare: () => void;
  onLineShare: () => void;
  onBackToSelect: () => void;
  onCloseAll: () => void;
};

export default function ShareSlotsModal({
  isOpen,
  shareText,
  copied,
  onChangeText,
  onCopy,
  onNativeShare,
  onLineShare,
  onBackToSelect,
  onCloseAll,
}: Props) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl border dark:border-gray-700 w-full max-w-lg overflow-hidden animate-fade-in">
        <div className="flex items-center justify-between px-6 py-4 border-b dark:border-gray-700 bg-blue-50 dark:bg-blue-900/20">
          <h3 className="text-lg font-bold text-gray-800 dark:text-gray-100 flex items-center gap-2">
            <Share2 size={20} className="text-blue-600 dark:text-blue-400" />
            候補日程の共有
          </h3>
          <button
            onClick={onBackToSelect}
            className="p-1.5 rounded-full hover:bg-gray-200 dark:hover:bg-gray-800 text-gray-500 dark:text-gray-400 transition"
          >
            <X size={20} />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-bold text-gray-500 dark:text-gray-400 mb-1.5">
              共有テキスト（ここで直接文字を編集・追記することもできます）
            </label>
            <textarea
              value={shareText}
              onChange={e => onChangeText(e.target.value)}
              rows={Math.min(10, Math.max(4, shareText.split('\n').length + 1))}
              className="w-full p-3 border dark:border-gray-700 rounded-xl bg-gray-50 dark:bg-gray-800 text-gray-800 dark:text-gray-100 font-mono text-sm leading-relaxed focus:ring-2 focus:ring-blue-500 outline-none resize-y"
            />
          </div>

          <div className="flex flex-col gap-3 pt-2">
            <button
              onClick={onCopy}
              className={`w-full py-3.5 px-4 rounded-xl font-bold text-base shadow-sm transition-all flex items-center justify-center gap-2 ${
                copied
                  ? 'bg-green-600 text-white'
                  : 'bg-gray-800 hover:bg-gray-900 dark:bg-gray-100 dark:hover:bg-white text-white dark:text-gray-900'
              }`}
            >
              {copied ? <Check size={20} /> : <Copy size={20} />}
              {copied ? 'コピーしました！' : 'そのままコピーする'}
            </button>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                onClick={onNativeShare}
                className="w-full py-3.5 px-4 rounded-xl font-bold text-sm bg-blue-600 hover:bg-blue-700 text-white shadow-sm transition-all flex items-center justify-center gap-2"
              >
                <Share2 size={18} />
                他のアプリで共有
              </button>

              <button
                onClick={onLineShare}
                className="w-full py-3.5 px-4 rounded-xl font-bold text-sm bg-[#06C755] hover:bg-[#05b34c] text-white shadow-sm transition-all flex items-center justify-center gap-2"
              >
                <Send size={18} />
                LINEに入力して送る
              </button>
            </div>
          </div>

          <div className="pt-2 flex justify-between items-center border-t dark:border-gray-800 text-sm">
            <button
              onClick={onBackToSelect}
              className="text-blue-600 dark:text-blue-400 font-bold hover:underline py-1"
            >
              ← 日程を選び直す
            </button>
            <button
              onClick={onCloseAll}
              className="text-gray-500 dark:text-gray-400 hover:text-gray-700 font-medium py-1"
            >
              完了して閉じる
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
