// app/components/CreateEventTab.tsx
import { useState } from 'react';
import { format, isSameDay, subMonths, addMonths } from 'date-fns';
import { ja } from 'date-fns/locale';
import {
  History,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Trash2,
  Plus,
  X,
  Check,
  Copy,
  Loader2,
} from 'lucide-react';
import { useTopPageLogic } from '@/app/hooks/useTopPageLogic';
import { isOvernightTimeRange, isInvalidTimeRange } from '@/lib/utils';
import { getJapaneseHolidayName, getDateTextColorClass } from '@/lib/holidays';
import DurationPicker from './DurationPicker';

type Props = { logic: ReturnType<typeof useTopPageLogic> };

export default function CreateEventTab({ logic }: Props) {
  const [isTitleModalOpen, setIsTitleModalOpen] = useState(false);
  const [tempTitle, setTempTitle] = useState('');

  // イベント名が空のときはその場で入力モーダルを開き、入力済みなら作成を実行
  const handleCreateOrOpenModal = () => {
    if (!logic.title.trim()) {
      setTempTitle(logic.title);
      setIsTitleModalOpen(true);
      return;
    }
    void logic.handleCreate();
  };

  const handleConfirmTitleModal = () => {
    const trimmed = tempTitle.trim();
    if (!trimmed) return;
    logic.setTitle(trimmed);
    setIsTitleModalOpen(false);
    if (logic.totalSlotsCount > 0) {
      void logic.handleCreate(trimmed);
    }
  };

  const isDisabled = logic.loading || (Boolean(logic.title.trim()) && logic.totalSlotsCount === 0);
  const buttonLabel = logic.loading
    ? '作成中...'
    : !logic.title.trim()
    ? 'イベント名を入力'
    : 'イベントを作成';
  const isReady = Boolean(logic.title.trim()) && logic.totalSlotsCount > 0;
  const useSteppedEndSelect = (Number(logic.bulkInterval) || 120) >= 30;
  const isWeekdaysSelected =
    [1, 2, 3, 4, 5].every(d => logic.selectedDows.includes(d)) && logic.selectedDows.length === 5;
  const isWeekendsSelected =
    [0, 6].every(d => logic.selectedDows.includes(d)) && logic.selectedDows.length === 2;

  return (
    <>
      <div className="bg-white dark:bg-gray-900 rounded-xl shadow-md px-4 sm:px-6 pb-6 relative">
        {/* カード最上部の青いバー＋角丸＋余白 */}
        <div className="sticky top-0 z-30 -mx-4 sm:-mx-6 bg-white dark:bg-[#0a0a0a]">
          <div className="h-3 bg-white dark:bg-gray-900 border-t-4 border-t-blue-500 dark:border-t-blue-500 rounded-t-xl" />
        </div>

        <div className="space-y-6 pt-3">
          <div className="space-y-4">
            <div>
              <label className="block text-base font-extrabold text-gray-800 dark:text-gray-100 mb-1.5">
                イベント名 <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={logic.title}
                onChange={e => logic.setTitle(e.target.value)}
                className="w-full p-2.5 border dark:border-gray-700 dark:bg-gray-800 dark:text-gray-100 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                placeholder="例: 新歓ごはん会 / ゼミ打ち合わせ"
              />
            </div>
            <div>
              <label className="block text-sm font-bold mb-1 dark:text-gray-300">メモ（任意）</label>
              <textarea
                value={logic.description}
                onChange={e => logic.setDescription(e.target.value)}
                className="w-full p-2 border dark:border-gray-700 dark:bg-gray-800 dark:text-gray-100 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none h-20 resize-none"
                placeholder="場所や持ち物、補足情報など"
              />
            </div>
          </div>

          {/* 一括作成アコーディオン（色味だけで上品に強調） */}
          <div className="bg-blue-50/70 dark:bg-blue-950/30 rounded-xl border border-blue-200/90 dark:border-blue-800/60 overflow-hidden transition-all">
            <button
              type="button"
              onClick={() => logic.setIsBulkOpen(!logic.isBulkOpen)}
              aria-expanded={logic.isBulkOpen}
              className="w-full flex items-center justify-between gap-2 px-3.5 py-3 hover:bg-blue-100/50 dark:hover:bg-blue-950/50 transition-colors text-left"
            >
              <span className="text-sm font-extrabold text-blue-700 dark:text-blue-300 whitespace-nowrap">
                一括作成
              </span>
              <ChevronDown
                size={17}
                className={`text-blue-500 dark:text-blue-400 transition-transform duration-200 shrink-0 ${
                  logic.isBulkOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {logic.isBulkOpen && (
              <div className="p-3.5 sm:p-4 space-y-3.5 border-t border-blue-100 dark:border-blue-900/50 bg-white/85 dark:bg-gray-900/60">
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <div className="flex items-center gap-2 flex-1 min-w-0 bg-white dark:bg-gray-800 px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700">
                    <span className="text-[11px] font-bold text-gray-500 dark:text-gray-400 shrink-0 sm:hidden">開始</span>
                    <input
                      type="date"
                      value={logic.bulkStartDate}
                      onChange={e => logic.updateBulkStartDate(e.target.value)}
                      className="bg-transparent dark:text-gray-200 text-sm flex-1 min-w-0 outline-none"
                    />
                  </div>
                  <span className="text-gray-400 text-xs text-center hidden sm:inline shrink-0">〜</span>
                  <div className="flex items-center gap-2 flex-1 min-w-0 bg-white dark:bg-gray-800 px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700">
                    <span className="text-[11px] font-bold text-gray-500 dark:text-gray-400 shrink-0 sm:hidden">終了</span>
                    <input
                      type="date"
                      value={logic.bulkEndDate}
                      onChange={e => logic.setBulkEndDate(e.target.value)}
                      className="bg-transparent dark:text-gray-200 text-sm flex-1 min-w-0 outline-none"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-gray-600 dark:text-gray-300">曜日</span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={logic.toggleWeekdays}
                        className={`px-2.5 py-1 rounded-full font-bold text-[11px] border transition-colors whitespace-nowrap ${
                          isWeekdaysSelected
                            ? 'bg-blue-600 text-white border-blue-600'
                            : 'bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700'
                        }`}
                      >
                        平日
                      </button>
                      <button
                        type="button"
                        onClick={logic.toggleWeekends}
                        className={`px-2.5 py-1 rounded-full font-bold text-[11px] border transition-colors whitespace-nowrap ${
                          isWeekendsSelected
                            ? 'bg-blue-600 text-white border-blue-600'
                            : 'bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700'
                        }`}
                      >
                        土日
                      </button>
                      <button
                        type="button"
                        onClick={logic.toggleEveryday}
                        className={`px-2.5 py-1 rounded-full font-bold text-[11px] border transition-colors whitespace-nowrap ${
                          logic.selectedDows.length === 7
                            ? 'bg-blue-600 text-white border-blue-600'
                            : 'bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700'
                        }`}
                      >
                        毎日
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-7 gap-1.5">
                    {logic.DOW_LABELS.map(dow => {
                      const selected = logic.selectedDows.includes(dow.val);
                      const unselectedColor =
                        dow.val === 0
                          ? 'text-rose-500 dark:text-rose-400'
                          : dow.val === 6
                          ? 'text-blue-600 dark:text-blue-400'
                          : 'text-gray-700 dark:text-gray-200';
                      return (
                        <button
                          key={dow.val}
                          type="button"
                          onClick={() => logic.toggleDow(dow.val)}
                          className={`py-2 rounded-lg font-bold text-xs sm:text-sm border transition-colors ${
                            selected
                              ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                              : `bg-white dark:bg-gray-800 ${unselectedColor} border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700`
                          }`}
                        >
                          {dow.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 1枠の長さ（先頭に配置して終了時刻と自動整合） */}
                {!logic.bulkIsAllDay && (
                  <DurationPicker
                    totalMinutes={Number(logic.bulkInterval) || 120}
                    onChange={m => logic.updateBulkInterval(String(m))}
                  />
                )}

                {/* 終日ピル & 開始時刻 〜 終了時刻（枠の長さ刻みで選択） */}
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => logic.setBulkIsAllDay(!logic.bulkIsAllDay)}
                      className={`inline-flex items-center gap-1.5 px-3 h-9 rounded-lg text-xs font-bold border transition whitespace-nowrap shrink-0 ${
                        logic.bulkIsAllDay
                          ? 'bg-blue-600 text-white border-blue-600 dark:bg-blue-500/20 dark:text-blue-300 dark:border-blue-500/50'
                          : 'bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 border-gray-200 dark:border-gray-700 hover:border-blue-300 dark:hover:border-blue-500/60'
                      }`}
                    >
                      {logic.bulkIsAllDay ? (
                        <Check size={12} strokeWidth={3} />
                      ) : (
                        <span className="w-2.5 h-2.5 rounded-[3px] border border-gray-300 dark:border-gray-600 inline-block" />
                      )}
                      終日
                    </button>

                    {logic.bulkIsAllDay ? (
                      <div className="flex-1 min-w-0 h-9 flex items-center justify-center rounded-lg bg-blue-50/80 dark:bg-blue-500/10 border border-blue-200/70 dark:border-blue-500/30 text-xs font-bold text-blue-700 dark:text-blue-300 whitespace-nowrap">
                        0:00 〜 23:59
                      </div>
                    ) : (
                      <div
                        className={`flex-1 min-w-0 flex items-center justify-between gap-1 bg-white dark:bg-gray-800 px-2.5 h-9 rounded-lg border ${
                          !useSteppedEndSelect && isInvalidTimeRange(logic.bulkStart, logic.bulkEnd)
                            ? 'border-red-300 dark:border-red-700'
                            : 'border-gray-200 dark:border-gray-700'
                        }`}
                      >
                        <input
                          type="time"
                          value={logic.bulkStart}
                          onChange={e => logic.updateBulkStart(e.target.value)}
                          className="bg-transparent dark:text-gray-200 text-sm font-semibold min-w-0 flex-1 outline-none text-center"
                        />
                        <span className="text-gray-400 text-xs shrink-0">〜</span>
                        {useSteppedEndSelect ? (
                          <select
                            aria-label="終了時刻"
                            value={logic.bulkEnd}
                            onChange={e => logic.setBulkEnd(e.target.value)}
                            className="bg-transparent dark:text-gray-200 text-xs sm:text-sm font-semibold min-w-0 flex-1 outline-none text-center cursor-pointer"
                          >
                            {logic.bulkEndOptions.map(opt => (
                              <option key={opt.value} value={opt.value} className="bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-100">
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <>
                            {isOvernightTimeRange(logic.bulkStart, logic.bulkEnd) && (
                              <span className="text-[10px] font-bold text-blue-600 dark:text-blue-400 shrink-0 whitespace-nowrap">
                                {logic.bulkEnd === '00:00' ? '24時' : '翌'}
                              </span>
                            )}
                            <input
                              type="time"
                              aria-label="終了時刻"
                              value={logic.bulkEnd}
                              onChange={e => logic.setBulkEnd(e.target.value)}
                              className="bg-transparent dark:text-gray-200 text-sm font-semibold min-w-0 flex-1 outline-none text-center"
                            />
                          </>
                        )}
                      </div>
                    )}
                  </div>
                  {!logic.bulkIsAllDay && !useSteppedEndSelect && isInvalidTimeRange(logic.bulkStart, logic.bulkEnd) && (
                    <p className="text-[11px] font-bold text-red-600 dark:text-red-400 px-0.5">
                      ※終了時刻は開始時刻より後（または深夜 00:00〜06:00）にしてください
                    </p>
                  )}
                  {!logic.bulkIsAllDay && isOvernightTimeRange(logic.bulkStart, logic.bulkEnd) && (
                    <p className="text-[11px] font-bold text-blue-700 dark:text-blue-300 px-0.5">
                      ※翌日 {logic.bulkEnd === '00:00' ? '24:00' : logic.bulkEnd} までの深夜枠として作成されます
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={logic.requestGenerateBulkSlots}
                  className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold rounded-lg shadow-xs transition"
                >
                  条件に合う枠を一括作成
                </button>
              </div>
            )}
          </div>

          {/* 日程候補セクション */}
          <div>
            <div className="sticky top-3 z-20 -mx-4 px-4 sm:-mx-6 sm:px-6 pt-1 pb-2.5 mb-4 bg-white dark:bg-gray-900 border-b border-b-gray-100 dark:border-b-gray-800 shadow-[0_2px_4px_-2px_rgba(0,0,0,0.06)] flex items-center justify-between gap-1.5">
              <div className="flex items-center gap-1.5 shrink-0">
                <h3 className="font-extrabold text-sm sm:text-lg text-gray-800 dark:text-gray-100 whitespace-nowrap">
                  日程候補
                </h3>
                <span className="text-[11px] font-bold text-gray-500 dark:text-gray-400 bg-gray-100 dark:bg-gray-800 px-2 py-0.5 rounded-full whitespace-nowrap shrink-0">
                  {logic.totalSlotsCount}枠
                </span>
              </div>
              <div className="flex items-center justify-end gap-1.5 min-w-0 flex-1">
                {logic.hostHistory.length > 0 && (
                  <div className="flex items-center gap-1 text-[11px] sm:text-xs text-gray-600 dark:text-gray-300 bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-md px-1.5 py-1 min-w-0 max-w-[105px] sm:max-w-[160px]">
                    <History size={12} className="shrink-0 text-gray-500 dark:text-gray-400" />
                    <select
                      onChange={e => {
                        logic.loadFromHistory(e.target.value);
                        e.target.value = '';
                      }}
                      className="bg-transparent font-bold outline-none min-w-0 w-full truncate cursor-pointer"
                    >
                      <option value="">履歴コピー</option>
                      {logic.hostHistory.map((h, i) => (
                        <option key={i} value={i}>
                          {h.title}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                {logic.dayBlocks.length > 0 && (
                  <button
                    type="button"
                    onClick={logic.clearAllDayBlocks}
                    className="flex items-center gap-1 px-2 py-1 text-[11px] sm:text-xs font-bold text-gray-500 dark:text-gray-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 border border-gray-200 dark:border-gray-700 hover:border-red-200 dark:hover:border-red-500/30 rounded-md transition whitespace-nowrap shrink-0"
                  >
                    <Trash2 size={12} />
                    <span>全クリア</span>
                  </button>
                )}
              </div>
            </div>

            <div className="mb-5">
              <button
                type="button"
                onClick={() => logic.setShowCalendar(!logic.showCalendar)}
                className={`w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold border transition-colors ${
                  logic.showCalendar
                    ? 'bg-blue-50 dark:bg-blue-500/15 border-blue-200 dark:border-blue-500/40 text-blue-700 dark:text-blue-300'
                    : 'bg-white dark:bg-gray-900 border-blue-200 dark:border-blue-500/40 text-blue-600 dark:text-blue-400 hover:bg-blue-50/70 dark:hover:bg-blue-500/10'
                }`}
              >
                <CalendarIcon size={16} /> {logic.showCalendar ? 'カレンダーを閉じる' : '日付を追加'}
              </button>

              {logic.showCalendar && (
                <div className="mt-3 p-4 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-xs animate-fade-in">
                  <div className="flex justify-between items-center mb-3 px-2">
                    <button
                      type="button"
                      onClick={() => logic.setCalendarMonth(subMonths(logic.calendarMonth, 1))}
                      className="p-1 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-full dark:text-gray-200"
                    >
                      <ChevronLeft size={20} />
                    </button>
                    <span className="font-bold dark:text-gray-100">{format(logic.calendarMonth, 'yyyy年 M月')}</span>
                    <button
                      type="button"
                      onClick={() => logic.setCalendarMonth(addMonths(logic.calendarMonth, 1))}
                      className="p-1 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-full dark:text-gray-200"
                    >
                      <ChevronRight size={20} />
                    </button>
                  </div>
                  <div className="grid grid-cols-7 gap-1 text-center text-xs font-bold mb-2">
                    {['日', '月', '火', '水', '木', '金', '土'].map((d, i) => (
                      <div
                        key={d}
                        className={
                          i === 0
                            ? 'text-rose-500 dark:text-rose-400'
                            : i === 6
                            ? 'text-blue-500 dark:text-blue-400'
                            : 'text-gray-400 dark:text-gray-500'
                        }
                      >
                        {d}
                      </div>
                    ))}
                  </div>
                  <div className="grid grid-cols-7 gap-1">
                    {logic.paddingDays.map(d => (
                      <div key={`pad-${d}`} />
                    ))}
                    {logic.calendarDays.map(d => {
                      const dateStr = format(d, 'yyyy-MM-dd');
                      const isSelected = logic.dayBlocks.some(b => b.date === dateStr);
                      const isToday = isSameDay(d, new Date());
                      const holidayName = getJapaneseHolidayName(dateStr);
                      const dateColorClass = getDateTextColorClass(dateStr);
                      return (
                        <button
                          key={dateStr}
                          type="button"
                          title={holidayName || undefined}
                          onClick={() => logic.toggleCalendarDate(dateStr)}
                          className={`aspect-square flex items-center justify-center rounded-full text-sm transition-colors ${
                            isSelected
                              ? 'bg-blue-600 text-white font-bold shadow-xs'
                              : `${dateColorClass} hover:bg-gray-100 dark:hover:bg-gray-700 ${
                                  isToday ? 'ring-1 ring-gray-300 dark:ring-gray-600 font-bold' : 'font-medium'
                                }`
                          }`}
                        >
                          {format(d, 'd')}
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-[11px] text-center text-gray-400 dark:text-gray-500 mt-3">
                    日付をタップして追加・解除
                  </p>
                </div>
              )}
            </div>

            <div className="space-y-3">
              {logic.dayBlocks.map(block => {
                const dateColorClass = block.date
                  ? getDateTextColorClass(block.date)
                  : 'text-gray-800 dark:text-gray-100';
                const holidayName = block.date ? getJapaneseHolidayName(block.date) : null;
                const hasValidTimes = block.times.some(t => t.start && t.end);
                return (
                  <div
                    key={block.id}
                    className={`border border-gray-200/90 dark:border-gray-700/80 rounded-xl overflow-hidden shadow-xs ${
                      block.isAllDay ? 'bg-blue-50/35 dark:bg-blue-950/20' : 'bg-white dark:bg-gray-800/90'
                    }`}
                  >
                    <div
                      className={`px-2.5 sm:px-4 py-2.5 flex justify-between items-center gap-1.5 sm:gap-2 ${
                        block.isAllDay
                          ? ''
                          : 'bg-gray-50/80 dark:bg-gray-800/70 border-b border-gray-100 dark:border-gray-700/80'
                      }`}
                    >
                      <div className="flex items-center gap-1 sm:gap-1.5 flex-1 min-w-0">
                        {!block.isAllDay && (
                          <button
                            type="button"
                            onClick={() => logic.toggleDayExpanded(block.id)}
                            className="p-1 hover:bg-gray-200/60 dark:hover:bg-gray-700 rounded text-gray-400 dark:text-gray-500 shrink-0"
                          >
                            {block.isExpanded ? <ChevronDown size={17} /> : <ChevronRight size={17} />}
                          </button>
                        )}
                        <input
                          type="date"
                          value={block.date}
                          onChange={e => logic.updateDayBlockDate(block.id, e.target.value)}
                          className={`w-auto max-w-[126px] sm:max-w-none min-w-0 text-sm sm:text-base font-bold bg-transparent border-none outline-none focus:ring-0 cursor-pointer shrink-0 ${
                            block.isAllDay ? 'pl-1' : ''
                          } ${dateColorClass}`}
                        />
                        {block.date && (
                          <span
                            title={holidayName || undefined}
                            className={`text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 ${dateColorClass}`}
                          >
                            ({format(new Date(`${block.date}T00:00:00`), 'E', { locale: ja })})
                            {holidayName && <span className="ml-0.5 text-[10px] font-extrabold">祝</span>}
                          </span>
                        )}

                        <button
                          type="button"
                          onClick={() => logic.toggleDayAllDay(block.id, !block.isAllDay)}
                          className={`ml-1 sm:ml-2 inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-bold border transition whitespace-nowrap shrink-0 ${
                            block.isAllDay
                              ? 'bg-blue-600 text-white border-blue-600 dark:bg-blue-500/20 dark:text-blue-300 dark:border-blue-500/40'
                              : 'text-gray-500 dark:text-gray-400 bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700 hover:border-blue-300 hover:text-blue-600 dark:hover:text-blue-300'
                          }`}
                        >
                          {block.isAllDay ? (
                            <Check size={11} strokeWidth={3} />
                          ) : (
                            <span className="w-2.5 h-2.5 rounded-[3px] border border-gray-300 dark:border-gray-600 inline-block" />
                          )}
                          終日
                        </button>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {block.isAllDay && logic.dayBlocks.length >= 2 && (
                          <button
                            type="button"
                            onClick={() => logic.copyDayBlockToAll(block.id)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-bold text-gray-500 dark:text-gray-400 hover:text-blue-600 dark:hover:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-500/10 border border-gray-200 dark:border-gray-700 transition whitespace-nowrap"
                          >
                            <Copy size={11} />
                            <span>全日にコピー</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => logic.removeDayBlock(block.id)}
                          className="text-gray-400 hover:text-red-500 dark:text-gray-500 dark:hover:text-red-400 transition p-1 shrink-0"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>

                    {!block.isAllDay && block.isExpanded && (
                      <div className="p-3 space-y-2">
                        {block.times.length === 0 ? (
                          <p className="text-xs text-gray-400 text-center py-2">時間が設定されていません</p>
                        ) : (
                          block.times.map(time => {
                            const isOvernight = isOvernightTimeRange(time.start, time.end);
                            const isInvalid = isInvalidTimeRange(time.start, time.end);
                            return (
                              <div key={time.id} className="space-y-1">
                                <div className="flex items-center gap-1.5">
                                  <div
                                    className={`flex-1 min-w-0 flex items-center justify-between border rounded-lg px-3 py-1.5 transition focus-within:bg-white dark:focus-within:bg-gray-800 ${
                                      isInvalid
                                        ? 'border-red-300 dark:border-red-700 bg-red-50/40 dark:bg-red-900/10 focus-within:border-red-400'
                                        : 'border-gray-200/80 dark:border-gray-700/70 bg-gray-50/90 dark:bg-gray-900/60 focus-within:border-blue-400 dark:focus-within:border-blue-500/70'
                                    }`}
                                  >
                                    <input
                                      type="time"
                                      value={time.start}
                                      onChange={e => logic.updateTimeSlot(block.id, time.id, 'start', e.target.value)}
                                      className="bg-transparent text-gray-800 dark:text-gray-100 text-sm font-semibold min-w-0 flex-1 outline-none text-center"
                                    />
                                    <span className="text-gray-400 dark:text-gray-500 text-xs px-1 shrink-0">〜</span>
                                    {isOvernight && (
                                      <span className="text-[10px] font-bold text-blue-600 dark:text-blue-400 pr-1 shrink-0 whitespace-nowrap">
                                        {time.end === '00:00' ? '24時' : '翌'}
                                      </span>
                                    )}
                                    <input
                                      type="time"
                                      value={time.end}
                                      onChange={e => logic.updateTimeSlot(block.id, time.id, 'end', e.target.value)}
                                      className="bg-transparent text-gray-800 dark:text-gray-100 text-sm font-semibold min-w-0 flex-1 outline-none text-center"
                                    />
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => logic.removeTimeSlot(block.id, time.id)}
                                    className="text-gray-400 dark:text-gray-500 hover:text-red-500 dark:hover:text-red-400 p-1 rounded-md hover:bg-red-50 dark:hover:bg-red-500/10 transition shrink-0"
                                  >
                                    <X size={16} />
                                  </button>
                                </div>
                                {isInvalid && (
                                  <p className="text-[11px] font-bold text-red-600 dark:text-red-400 pl-1">
                                    ※終了時刻が開始時刻より前になっています
                                  </p>
                                )}
                              </div>
                            );
                          })
                        )}
                        <div className="flex items-center gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => logic.addTimeSlot(block.id)}
                            className="flex-1 py-2 text-xs sm:text-sm font-bold text-gray-600 dark:text-gray-300 bg-transparent hover:bg-gray-50 dark:hover:bg-gray-700/50 border border-dashed border-gray-300 dark:border-gray-600 rounded-lg transition-colors flex items-center justify-center gap-1"
                          >
                            <Plus size={14} /> 枠を追加
                          </button>
                          {logic.dayBlocks.length >= 2 && hasValidTimes && (
                            <button
                              type="button"
                              onClick={() => logic.copyDayBlockToAll(block.id)}
                              className="px-3 py-2 text-xs font-bold text-gray-600 dark:text-gray-300 bg-gray-50 dark:bg-gray-800 hover:bg-blue-50 dark:hover:bg-blue-500/10 hover:text-blue-600 dark:hover:text-blue-300 border border-gray-200 dark:border-gray-700 rounded-lg transition-colors inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                            >
                              <Copy size={13} />
                              <span>全日にコピー</span>
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {logic.dayBlocks.length === 0 && (
              <div className="mt-4 text-center py-6 bg-gray-50 dark:bg-gray-800/70 rounded-xl border border-dashed border-gray-200 dark:border-gray-700 space-y-2.5">
                <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 font-bold">
                  {logic.showCalendar
                    ? '上のカレンダーまたは「一括作成」から候補日を追加'
                    : '候補日がありません'}
                </p>
                <button
                  type="button"
                  onClick={() => logic.addDayBlock()}
                  className="px-4 py-2 bg-white dark:bg-gray-700 text-blue-600 dark:text-blue-300 text-xs sm:text-sm font-bold rounded-lg shadow-xs border border-gray-200 dark:border-gray-600 hover:bg-blue-50 dark:hover:bg-gray-600 transition"
                >
                  追加
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 画面下部に常時表示される作成バー */}
      <div className="fixed bottom-0 left-0 right-0 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] bg-white/95 dark:bg-gray-900/95 backdrop-blur-md border-t border-gray-200 dark:border-gray-700 shadow-[0_-4px_12px_rgba(0,0,0,0.12)] z-40">
        <div className="max-w-xl mx-auto">
          <button
            type="button"
            onClick={handleCreateOrOpenModal}
            disabled={isDisabled}
            className={`w-full py-3 px-6 font-bold text-base rounded-xl shadow-md transition-all flex items-center justify-center gap-2 ${
              isReady
                ? 'bg-blue-600 hover:bg-blue-700 text-white'
                : !logic.title.trim()
                ? 'bg-blue-50 dark:bg-blue-900/30 hover:bg-blue-100 dark:hover:bg-blue-900/40 text-blue-600 dark:text-blue-300 border border-blue-200 dark:border-blue-800'
                : 'bg-gray-300 dark:bg-gray-700 text-gray-500 cursor-not-allowed'
            }`}
          >
            {logic.loading && <Loader2 size={18} className="animate-spin" />}
            {buttonLabel}
          </button>
        </div>
      </div>

      {/* その場でイベント名を入力して作成できるポップアップモーダル */}
      {isTitleModalOpen && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-start justify-center pt-24 sm:items-center sm:pt-4 p-4"
          onClick={() => setIsTitleModalOpen(false)}
        >
          <div
            className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl border dark:border-gray-700 w-full max-w-sm p-5 animate-fade-in"
            onClick={e => e.stopPropagation()}
          >
            <h3 className="text-base font-extrabold text-gray-800 dark:text-gray-100 mb-3">
              イベント名を入力
            </h3>
            <input
              type="text"
              autoFocus
              value={tempTitle}
              onChange={e => setTempTitle(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter' && tempTitle.trim()) {
                  handleConfirmTitleModal();
                }
              }}
              className="w-full p-3 border dark:border-gray-700 dark:bg-gray-800 dark:text-gray-100 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none mb-4"
              placeholder="例: 新歓ごはん会 / ゼミ打ち合わせ"
            />
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsTitleModalOpen(false)}
                className="flex-1 py-2.5 px-3 rounded-xl text-sm font-bold bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700 transition"
              >
                キャンセル
              </button>
              <button
                type="button"
                onClick={handleConfirmTitleModal}
                disabled={!tempTitle.trim()}
                className="flex-1 py-2.5 px-3 rounded-xl text-sm font-bold bg-blue-600 hover:bg-blue-700 text-white shadow-sm transition disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {logic.totalSlotsCount > 0 ? '作成する' : '決定'}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* 既存枠があるときの一括作成方法選択モーダル */}
      {logic.isBulkConfirmOpen && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4"
          onClick={() => logic.setIsBulkConfirmOpen(false)}
        >
          <div
            className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl border dark:border-gray-700 w-full max-w-xs p-5 animate-fade-in space-y-4"
            onClick={e => e.stopPropagation()}
          >
            <div className="space-y-1.5 text-center">
              <h3 className="text-base font-extrabold text-gray-800 dark:text-gray-100">
                すでに入力済みの枠があります
              </h3>
              <p className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed">
                今の枠を残したまま追加しますか？それとも上書きして作り直しますか？
              </p>
            </div>
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => logic.generateBulkSlots('append')}
                className="w-full py-2.5 px-3 rounded-xl text-sm font-bold bg-blue-600 hover:bg-blue-700 text-white shadow-xs transition"
              >
                残して追加
              </button>
              <button
                type="button"
                onClick={() => logic.generateBulkSlots('replace')}
                className="w-full py-2.5 px-3 rounded-xl text-sm font-bold bg-white dark:bg-gray-800 hover:bg-red-50 dark:hover:bg-red-500/10 text-red-600 dark:text-red-400 border border-gray-200 dark:border-gray-700 hover:border-red-200 dark:hover:border-red-500/30 transition"
              >
                上書きして作成
              </button>
              <button
                type="button"
                onClick={() => logic.setIsBulkConfirmOpen(false)}
                className="w-full py-2 px-3 rounded-xl text-xs font-bold text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 transition"
              >
                キャンセル
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
