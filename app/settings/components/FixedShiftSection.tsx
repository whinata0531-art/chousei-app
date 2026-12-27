'use client';

import {
  CalendarDays,
  Trash2,
  Plus,
  CloudCheck,
  Sparkles,
  Check,
  Clock,
  SlidersHorizontal,
  X,
  ChevronDown,
} from 'lucide-react';
import { isOvernightTimeRange, isInvalidTimeRange } from '@/lib/utils';
import type { RoutineSlot, Status, WeeklyRoutine } from '@/app/types';

export const DOW_LABELS = [
  { label: '日', full: '日曜日', val: 0 },
  { label: '月', full: '月曜日', val: 1 },
  { label: '火', full: '火曜日', val: 2 },
  { label: '水', full: '水曜日', val: 3 },
  { label: '木', full: '木曜日', val: 4 },
  { label: '金', full: '金曜日', val: 5 },
  { label: '土', full: '土曜日', val: 6 },
];

const getDowBadgeClass = (val: number, hasSlots: boolean) => {
  if (val === 0) {
    return hasSlots
      ? 'bg-rose-100/80 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300'
      : 'bg-rose-50/70 text-rose-400 dark:bg-rose-500/10 dark:text-rose-400/70';
  }
  if (val === 6) {
    return hasSlots
      ? 'bg-sky-100/80 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300'
      : 'bg-sky-50/70 text-sky-500 dark:bg-sky-500/10 dark:text-sky-400/70';
  }
  return hasSlots
    ? 'bg-blue-100/80 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300'
    : 'bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400';
};

function StatusSegmentPicker({
  value,
  onChange,
  compact = false,
}: {
  value: Status;
  onChange: (next: Status) => void;
  compact?: boolean;
}) {
  return (
    <div className="flex items-center bg-gray-100/90 dark:bg-gray-800/90 p-0.5 rounded-lg gap-0.5 shrink-0">
      {(['maru', 'sankaku', 'batsu'] as Status[]).map(st => {
        const isActive = value === st;
        return (
          <button
            key={st}
            type="button"
            onClick={() => onChange(st)}
            className={`${compact ? 'px-1.5 py-0.5 text-xs sm:text-sm' : 'px-2.5 py-1 text-sm'} rounded-md transition ${
              isActive
                ? 'bg-white dark:bg-gray-700 shadow-xs opacity-100'
                : 'opacity-25 hover:opacity-65'
            }`}
          >
            {st === 'maru' ? '⭕️' : st === 'sankaku' ? '🔺' : '❌'}
          </button>
        );
      })}
    </div>
  );
}

type Props = {
  routine: WeeklyRoutine;
  totalRoutineSlots: number;
  isShiftOpen: boolean;
  setIsShiftOpen: (open: boolean) => void;
  isDetailedMode: boolean;
  onModeChange: (detailed: boolean) => void;
  saveBadge: 'idle' | 'saved';
  onClearAll: () => void;
  isBulkOpen: boolean;
  onToggleBulkOpen: () => void;
  bulkDows: number[];
  onToggleBulkDow: (val: number) => void;
  onToggleWeekdays: () => void;
  bulkIsAllDay: boolean;
  onToggleBulkIsAllDay: () => void;
  bulkStart: string;
  setBulkStart: (val: string) => void;
  bulkEnd: string;
  setBulkEnd: (val: string) => void;
  bulkStatus: Status;
  setBulkStatus: (st: Status) => void;
  onBulkAdd: () => void;
  isDowAllDay: (dow: number) => boolean;
  onToggleDowAllDay: (dow: number, checked: boolean) => void;
  onAddSlot: (dow: number) => void;
  onUpdateSlot: (dow: number, id: string, field: keyof RoutineSlot, value: any) => void;
  onRemoveSlot: (dow: number, id: string) => void;
};

export default function FixedShiftSection({
  routine,
  totalRoutineSlots,
  isShiftOpen,
  setIsShiftOpen,
  isDetailedMode,
  onModeChange,
  saveBadge,
  onClearAll,
  isBulkOpen,
  onToggleBulkOpen,
  bulkDows,
  onToggleBulkDow,
  onToggleWeekdays,
  bulkIsAllDay,
  onToggleBulkIsAllDay,
  bulkStart,
  setBulkStart,
  bulkEnd,
  setBulkEnd,
  bulkStatus,
  setBulkStatus,
  onBulkAdd,
  isDowAllDay,
  onToggleDowAllDay,
  onAddSlot,
  onUpdateSlot,
  onRemoveSlot,
}: Props) {
  return (
    <section className="bg-white dark:bg-gray-900 rounded-xl shadow-md border border-gray-100 dark:border-gray-800 relative">
      {!isShiftOpen ? (
        <button
          type="button"
          onClick={() => setIsShiftOpen(true)}
          aria-expanded={false}
          className="w-full border-t-4 border-t-blue-500 dark:border-t-blue-500/80 rounded-xl px-4 sm:px-5 py-4 text-left flex items-center justify-between gap-3 hover:bg-gray-50/70 dark:hover:bg-gray-800/40 transition-colors"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-blue-50 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <CalendarDays size={18} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-sm sm:text-base font-extrabold text-gray-800 dark:text-gray-100 whitespace-nowrap">
                  固定シフト
                </h2>
                <span className="text-[11px] font-bold text-gray-600 dark:text-gray-300 bg-gray-100 dark:bg-gray-800 border border-gray-200/80 dark:border-gray-700/80 px-2 py-0.5 rounded-full whitespace-nowrap shrink-0">
                  {totalRoutineSlots}枠
                </span>
              </div>
              <p className="text-[11px] text-gray-500 dark:text-gray-400 truncate mt-0.5">
                毎週のバイト・授業などを自動反映
              </p>
            </div>
          </div>
          <span className="w-7 h-7 rounded-full bg-gray-100/90 dark:bg-gray-800 text-gray-500 dark:text-gray-400 flex items-center justify-center shrink-0">
            <ChevronDown size={16} className="transition-transform duration-200" />
          </span>
        </button>
      ) : (
        <>
          {/* カード最上部の追従ヘッダー（ブルーアクセントライン＋タイトル＋自動保存＋全クリア＋閉じる） */}
          <div className="sticky top-14 z-30 bg-white dark:bg-[#0a0a0a]">
            <div className="bg-white dark:bg-gray-900 border-t-4 border-t-blue-500 dark:border-t-blue-500/80 rounded-t-xl px-3.5 sm:px-5 pt-3.5 pb-3 border-b border-gray-100 dark:border-gray-800 shadow-[0_2px_4px_-2px_rgba(0,0,0,0.06)] flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setIsShiftOpen(false)}
                aria-expanded={true}
                className="flex items-center gap-1.5 min-w-0 text-left hover:opacity-80 transition-opacity"
              >
                <CalendarDays className="text-blue-600 dark:text-blue-400 shrink-0" size={18} />
                <h2 className="text-sm sm:text-base font-extrabold text-gray-800 dark:text-gray-100 whitespace-nowrap">
                  固定シフト
                </h2>
                <span className="text-[11px] font-bold text-gray-600 dark:text-gray-300 bg-gray-100 dark:bg-gray-800 border border-gray-200/80 dark:border-gray-700/80 px-1.5 sm:px-2 py-0.5 rounded-full whitespace-nowrap shrink-0">
                  {totalRoutineSlots}枠
                </span>
              </button>
              <div className="flex items-center gap-1.5 shrink-0">
                <span
                  className={`inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-bold px-1.5 sm:px-2 py-0.5 rounded-full transition-colors whitespace-nowrap shrink-0 ${
                    saveBadge === 'saved'
                      ? 'bg-emerald-100 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      : 'bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400'
                  }`}
                >
                  {saveBadge === 'saved' ? <Check size={11} /> : <CloudCheck size={11} />}
                  <span className={totalRoutineSlots > 0 ? 'hidden sm:inline' : ''}>
                    {saveBadge === 'saved' ? '保存しました' : '自動保存'}
                  </span>
                </span>
                {totalRoutineSlots > 0 && (
                  <button
                    type="button"
                    onClick={onClearAll}
                    className="flex items-center gap-1 px-2 py-1 text-[10px] sm:text-[11px] font-bold text-red-600 dark:text-red-400 bg-red-50 hover:bg-red-100 dark:bg-red-500/10 dark:hover:bg-red-500/20 border border-red-200 dark:border-red-500/30 rounded-md transition whitespace-nowrap shrink-0"
                  >
                    <Trash2 size={12} />
                    <span>全クリア</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setIsShiftOpen(false)}
                  aria-label="固定シフトを閉じる"
                  className="w-7 h-7 rounded-full bg-gray-100/90 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-500 dark:text-gray-400 flex items-center justify-center transition-colors shrink-0"
                >
                  <ChevronDown size={16} className="rotate-180 transition-transform duration-200" />
                </button>
              </div>
            </div>
          </div>

          <div className="space-y-4 px-4 sm:px-5 pt-4 pb-6">
            {/* 2択モード切り替えセグメントバー & 1行ガイド */}
            <div className="space-y-2">
              <div
                role="tablist"
                aria-label="シフト入力モード"
                className="grid grid-cols-2 gap-1 p-1 bg-gray-100 dark:bg-gray-800/80 rounded-xl"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={!isDetailedMode}
                  onClick={() => onModeChange(false)}
                  className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs sm:text-sm transition whitespace-nowrap ${
                    !isDetailedMode
                      ? 'bg-white dark:bg-gray-700 text-blue-600 dark:text-blue-300 shadow-xs font-extrabold'
                      : 'text-gray-500 dark:text-gray-400 font-bold hover:text-gray-700 dark:hover:text-gray-200'
                  }`}
                >
                  <Clock size={14} className="shrink-0" />
                  <span>時間だけ入力</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={isDetailedMode}
                  onClick={() => onModeChange(true)}
                  className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs sm:text-sm transition whitespace-nowrap ${
                    isDetailedMode
                      ? 'bg-white dark:bg-gray-700 text-blue-600 dark:text-blue-300 shadow-xs font-extrabold'
                      : 'text-gray-500 dark:text-gray-400 font-bold hover:text-gray-700 dark:hover:text-gray-200'
                  }`}
                >
                  <SlidersHorizontal size={14} className="shrink-0" />
                  <span>◯・△も設定する</span>
                </button>
              </div>

              <p className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed px-0.5">
                {isDetailedMode
                  ? '時間帯ごとに ⭕️・🔺・❌ を使い分けて、回答画面へ一括反映できます。'
                  : '予定がある時間を入れると、回答画面でワンタップで ❌ にできます。'}
              </p>
            </div>

            {/* 折りたたみ式の「まとめて追加」バー（普段はスリム1行で一覧性を確保） */}
            <div className="bg-gray-50/80 dark:bg-gray-800/40 border border-gray-200/80 dark:border-gray-800 rounded-xl overflow-hidden">
              <button
                type="button"
                onClick={onToggleBulkOpen}
                aria-expanded={isBulkOpen}
                className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 text-left hover:bg-gray-100/70 dark:hover:bg-gray-800/70 transition-colors"
              >
                <span className="text-xs font-bold text-gray-700 dark:text-gray-200 flex items-center gap-1.5 whitespace-nowrap">
                  <Sparkles size={14} className="text-blue-500 dark:text-blue-400 shrink-0" />
                  <span>複数の曜日にまとめて追加</span>
                </span>
                <ChevronDown
                  size={16}
                  className={`text-gray-400 dark:text-gray-500 transition-transform shrink-0 ${
                    isBulkOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {isBulkOpen && (
                <div className="px-3 pb-3 pt-2.5 sm:px-3.5 sm:pb-3.5 space-y-2.5 border-t border-gray-200/70 dark:border-gray-800">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-gray-500 dark:text-gray-400 whitespace-nowrap">
                      曜日を選択
                    </span>
                    <button
                      type="button"
                      onClick={onToggleWeekdays}
                      className={`text-[11px] font-bold px-2.5 py-1 rounded-full border transition whitespace-nowrap shrink-0 ${
                        [1, 2, 3, 4, 5].every(d => bulkDows.includes(d)) && bulkDows.length === 5
                          ? 'bg-blue-600 dark:bg-blue-500 text-white border-blue-600 dark:border-blue-500'
                          : 'bg-white dark:bg-gray-900 text-gray-600 dark:text-gray-300 border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-800'
                      }`}
                    >
                      平日を選択
                    </button>
                  </div>

                  <div className="grid grid-cols-7 gap-1.5">
                    {DOW_LABELS.map(dow => {
                      const selected = bulkDows.includes(dow.val);
                      const unselectedColor =
                        dow.val === 0
                          ? 'text-rose-500 dark:text-rose-400'
                          : dow.val === 6
                          ? 'text-sky-500 dark:text-sky-400'
                          : 'text-gray-700 dark:text-gray-200';
                      return (
                        <button
                          key={dow.val}
                          type="button"
                          onClick={() => onToggleBulkDow(dow.val)}
                          className={`py-1.5 rounded-lg text-xs font-bold border transition ${
                            selected
                              ? 'bg-blue-600 dark:bg-blue-500 text-white border-blue-600 dark:border-blue-500 shadow-xs'
                              : `bg-white dark:bg-gray-900 ${unselectedColor} border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-800`
                          }`}
                        >
                          {dow.label}
                        </button>
                      );
                    })}
                  </div>

                  {/* 3段目: 終日ピル & 時間入力（詳細モード時は◯△×ピッカーも表示） */}
                  {isDetailedMode ? (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={onToggleBulkIsAllDay}
                          className={`inline-flex items-center gap-1.5 px-2.5 h-8 rounded-lg text-xs font-bold border transition whitespace-nowrap ${
                            bulkIsAllDay
                              ? 'bg-blue-600 text-white border-blue-600 dark:bg-blue-500/20 dark:text-blue-300 dark:border-blue-500/50'
                              : 'bg-white dark:bg-gray-900 text-gray-600 dark:text-gray-300 border-gray-200 dark:border-gray-700 hover:border-blue-300 dark:hover:border-blue-500/60'
                          }`}
                        >
                          {bulkIsAllDay ? (
                            <Check size={12} strokeWidth={3} />
                          ) : (
                            <span className="w-2.5 h-2.5 rounded-[3px] border border-gray-300 dark:border-gray-600 inline-block" />
                          )}
                          終日
                        </button>
                        <StatusSegmentPicker value={bulkStatus} onChange={setBulkStatus} />
                      </div>

                      {!bulkIsAllDay && (
                        <div className="space-y-1">
                          <div
                            className={`flex items-center justify-between bg-white dark:bg-gray-900 px-3 h-9 rounded-lg border ${
                              isInvalidTimeRange(bulkStart, bulkEnd)
                                ? 'border-red-300 dark:border-red-700'
                                : 'border-gray-200 dark:border-gray-700'
                            }`}
                          >
                            <input
                              type="time"
                              value={bulkStart}
                              onChange={e => setBulkStart(e.target.value)}
                              className="bg-transparent dark:text-gray-100 text-xs sm:text-sm font-semibold flex-1 min-w-0 outline-none text-center"
                            />
                            <span className="text-gray-400 text-xs px-1 shrink-0">〜</span>
                            {isOvernightTimeRange(bulkStart, bulkEnd) && (
                              <span className="text-[10px] font-bold text-blue-600 dark:text-blue-400 pr-1 shrink-0 whitespace-nowrap">
                                {bulkEnd === '00:00' ? '24時' : '翌'}
                              </span>
                            )}
                            <input
                              type="time"
                              value={bulkEnd}
                              onChange={e => setBulkEnd(e.target.value)}
                              className="bg-transparent dark:text-gray-100 text-xs sm:text-sm font-semibold flex-1 min-w-0 outline-none text-center"
                            />
                          </div>
                          {isInvalidTimeRange(bulkStart, bulkEnd) && (
                            <p className="text-[10px] font-bold text-red-600 dark:text-red-400 px-0.5">
                              ※終了時刻は開始時刻より後（または深夜 00:00〜06:00）にしてください
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={onToggleBulkIsAllDay}
                        className={`inline-flex items-center gap-1.5 px-2.5 h-9 rounded-lg text-xs font-bold border transition whitespace-nowrap shrink-0 ${
                          bulkIsAllDay
                            ? 'bg-blue-600 text-white border-blue-600 dark:bg-blue-500/20 dark:text-blue-300 dark:border-blue-500/50'
                            : 'bg-white dark:bg-gray-900 text-gray-600 dark:text-gray-300 border-gray-200 dark:border-gray-700 hover:border-blue-300 dark:hover:border-blue-500/60'
                        }`}
                      >
                        {bulkIsAllDay ? (
                          <Check size={12} strokeWidth={3} />
                        ) : (
                          <span className="w-2.5 h-2.5 rounded-[3px] border border-gray-300 dark:border-gray-600 inline-block" />
                        )}
                        終日
                      </button>

                      {bulkIsAllDay ? (
                        <div className="flex-1 min-w-0 h-9 flex items-center justify-center rounded-lg bg-blue-50/80 dark:bg-blue-500/10 border border-blue-200/70 dark:border-blue-500/30 text-xs font-bold text-blue-700 dark:text-blue-300 whitespace-nowrap">
                          終日（0:00 〜 23:59）
                        </div>
                      ) : (
                        <div
                          className={`flex-1 min-w-0 flex items-center justify-between bg-white dark:bg-gray-900 px-2.5 h-9 rounded-lg border ${
                            isInvalidTimeRange(bulkStart, bulkEnd)
                              ? 'border-red-300 dark:border-red-700'
                              : 'border-gray-200 dark:border-gray-700'
                          }`}
                        >
                          <input
                            type="time"
                            value={bulkStart}
                            onChange={e => setBulkStart(e.target.value)}
                            className="bg-transparent dark:text-gray-100 text-xs sm:text-sm font-semibold flex-1 min-w-0 outline-none text-center"
                          />
                          <span className="text-gray-400 text-xs px-1 shrink-0">〜</span>
                          {isOvernightTimeRange(bulkStart, bulkEnd) && (
                            <span className="text-[10px] font-bold text-blue-600 dark:text-blue-400 pr-1 shrink-0 whitespace-nowrap">
                              {bulkEnd === '00:00' ? '24時' : '翌'}
                            </span>
                          )}
                          <input
                            type="time"
                            value={bulkEnd}
                            onChange={e => setBulkEnd(e.target.value)}
                            className="bg-transparent dark:text-gray-100 text-xs sm:text-sm font-semibold flex-1 min-w-0 outline-none text-center"
                          />
                        </div>
                      )}
                    </div>
                  )}
                  {!isDetailedMode && !bulkIsAllDay && isInvalidTimeRange(bulkStart, bulkEnd) && (
                    <p className="text-[10px] font-bold text-red-600 dark:text-red-400 px-0.5 -mt-1">
                      ※終了時刻は開始時刻より後（または深夜 00:00〜06:00）にしてください
                    </p>
                  )}

                  {/* 4段目: 追加ボタン */}
                  <button
                    type="button"
                    onClick={onBulkAdd}
                    className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 dark:bg-blue-600/90 dark:hover:bg-blue-500 text-white text-xs sm:text-sm font-bold rounded-lg shadow-xs transition flex items-center justify-center gap-1.5"
                  >
                    <Plus size={15} />
                    <span>
                      {bulkDows.length > 0
                        ? (() => {
                            const selectedDowText = DOW_LABELS.filter(d => bulkDows.includes(d.val))
                              .map(d => d.label)
                              .join('・');
                            if (!isDetailedMode) return `${selectedDowText}曜日に追加する`;
                            const mark = bulkStatus === 'maru' ? '⭕️' : bulkStatus === 'sankaku' ? '🔺' : '❌';
                            return `${selectedDowText}曜日に ${mark} で追加する`;
                          })()
                        : '選んだ曜日にまとめて追加'}
                    </span>
                  </button>
                </div>
              )}
            </div>

            {/* 7曜日のフラット週間スケジュールボード */}
            <div className="rounded-xl border border-gray-200/90 dark:border-gray-800 divide-y divide-gray-100 dark:divide-gray-800/90 overflow-hidden bg-white dark:bg-gray-900">
              {DOW_LABELS.map(dow => {
                const dowSlots = routine[dow.val] || [];
                const allDay = isDowAllDay(dow.val);
                const hasSlots = dowSlots.length > 0;
                const rowBgClass = allDay
                  ? 'bg-blue-50/35 dark:bg-blue-950/20'
                  : hasSlots
                  ? 'bg-white dark:bg-gray-900'
                  : 'bg-gray-50/40 dark:bg-gray-900/50';

                return (
                  <div key={dow.val} className={`px-3 sm:px-3.5 py-3 transition-colors ${rowBgClass}`}>
                    {/* 1段目: 曜日バッジ + 終日ピル（全状態で左位置を統一） & 右側アクション */}
                    <div className="flex items-center justify-between gap-2 min-h-[32px]">
                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-extrabold shrink-0 ${getDowBadgeClass(
                            dow.val,
                            hasSlots
                          )}`}
                        >
                          {dow.label}
                        </span>

                        <button
                          type="button"
                          onClick={() => onToggleDowAllDay(dow.val, !allDay)}
                          className={
                            allDay
                              ? 'inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold bg-blue-600 text-white border border-blue-600 dark:bg-blue-500/20 dark:text-blue-300 dark:border-blue-500/40 transition whitespace-nowrap'
                              : 'inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-[11px] font-bold text-gray-500 dark:text-gray-400 bg-white dark:bg-gray-800/80 border border-gray-200 dark:border-gray-700/80 hover:border-blue-300 dark:hover:border-blue-600 hover:text-blue-600 dark:hover:text-blue-300 transition whitespace-nowrap'
                          }
                        >
                          {allDay ? (
                            <Check size={12} strokeWidth={3} />
                          ) : (
                            <span className="w-2.5 h-2.5 rounded-[3px] border border-gray-300 dark:border-gray-600 inline-block" />
                          )}
                          終日
                        </button>
                      </div>

                      {/* 右側: 状態別 */}
                      <div className="flex items-center shrink-0">
                        {!hasSlots ? (
                          <button
                            type="button"
                            onClick={() => onAddSlot(dow.val)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold text-gray-600 dark:text-gray-300 bg-white dark:bg-gray-800/80 border border-gray-200 dark:border-gray-700/80 hover:border-blue-300 dark:hover:border-blue-600 hover:text-blue-600 dark:hover:text-blue-300 transition whitespace-nowrap"
                          >
                            <Plus size={13} /> 時間追加
                          </button>
                        ) : allDay ? (
                          isDetailedMode ? (
                            <StatusSegmentPicker
                              value={dowSlots[0].status}
                              onChange={st => onUpdateSlot(dow.val, dowSlots[0].id, 'status', st)}
                              compact
                            />
                          ) : (
                            <span className="text-xs font-bold text-blue-600/80 dark:text-blue-300/80 whitespace-nowrap">
                              終日（0:00〜23:59）
                            </span>
                          )
                        ) : (
                          <button
                            type="button"
                            onClick={() => onAddSlot(dow.val)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-bold text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-500/10 transition whitespace-nowrap"
                          >
                            <Plus size={13} /> 枠を追加
                          </button>
                        )}
                      </div>
                    </div>

                    {/* 2段目: 個別時間枠リスト（色付き枠線を排し、静かなニュートラルで統一） */}
                    {!allDay && hasSlots && (
                      <div className={`mt-2.5 space-y-2 ${isDetailedMode ? 'sm:pl-9' : 'pl-9'}`}>
                        {dowSlots.map(slot => {
                          const isOvernight = isOvernightTimeRange(slot.start, slot.end);
                          const isInvalid = isInvalidTimeRange(slot.start, slot.end);
                          return (
                            <div key={slot.id} className="space-y-1">
                              <div className="flex items-center justify-between gap-1.5">
                                <div
                                  className={`flex-1 min-w-0 flex items-center justify-between border rounded-lg transition focus-within:bg-white dark:focus-within:bg-gray-800 ${
                                    isInvalid
                                      ? 'border-red-300 dark:border-red-700 bg-red-50/40 dark:bg-red-900/10 focus-within:border-red-400'
                                      : 'border-gray-200/80 dark:border-gray-700/70 bg-gray-50/90 dark:bg-gray-800/60 focus-within:border-blue-400 dark:focus-within:border-blue-500/70'
                                  } ${isDetailedMode ? 'px-1.5 py-1' : 'px-3 py-1.5'}`}
                                >
                                  <input
                                    type="time"
                                    value={slot.start}
                                    onChange={e => onUpdateSlot(dow.val, slot.id, 'start', e.target.value)}
                                    className="bg-transparent text-gray-800 dark:text-gray-100 text-xs sm:text-sm font-semibold min-w-0 flex-1 outline-none text-center"
                                  />
                                  <span className="text-gray-400 dark:text-gray-500 text-xs px-0.5 shrink-0">〜</span>
                                  {isOvernight && (
                                    <span className="text-[10px] font-bold text-blue-600 dark:text-blue-400 pr-0.5 shrink-0 whitespace-nowrap">
                                      {slot.end === '00:00' ? '24時' : '翌'}
                                    </span>
                                  )}
                                  <input
                                    type="time"
                                    value={slot.end}
                                    onChange={e => onUpdateSlot(dow.val, slot.id, 'end', e.target.value)}
                                    className="bg-transparent text-gray-800 dark:text-gray-100 text-xs sm:text-sm font-semibold min-w-0 flex-1 outline-none text-center"
                                  />
                                </div>

                                {isDetailedMode && (
                                  <StatusSegmentPicker
                                    value={slot.status}
                                    onChange={st => onUpdateSlot(dow.val, slot.id, 'status', st)}
                                    compact
                                  />
                                )}

                                <button
                                  type="button"
                                  onClick={() => onRemoveSlot(dow.val, slot.id)}
                                  className="text-gray-400 dark:text-gray-500 hover:text-red-500 dark:hover:text-red-400 p-1 rounded-md hover:bg-red-50 dark:hover:bg-red-500/10 transition shrink-0"
                                  title="枠を削除"
                                >
                                  <X size={15} />
                                </button>
                              </div>
                              {isInvalid && (
                                <p className="text-[10px] font-bold text-red-600 dark:text-red-400 pl-1">
                                  ※終了時刻が開始時刻より前になっています
                                </p>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}
    </section>
  );
}
