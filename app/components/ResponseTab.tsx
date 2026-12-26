// app/components/ResponseTab.tsx
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { format } from 'date-fns';
import { ja } from 'date-fns/locale';
import { CalendarCheck, CalendarDays, History, Loader2, CheckCircle2, ChevronDown, ChevronUp } from 'lucide-react';
import { getFixedDate, getFixedEndDate, formatSlotTime } from '@/lib/utils';
import { getJapaneseHolidayName, getDateTextColorClass } from '@/lib/holidays';
import { useEventLogic } from '../hooks/useEventLogic';
import { Slot, Status } from '../types';
import StatusMark from './StatusMark';

type Props = { logic: ReturnType<typeof useEventLogic> };

export default function ResponseTab({ logic }: Props) {
  const router = useRouter();
  const [isBulkOpen, setIsBulkOpen] = useState(false);
  const [selectedBulkDows, setSelectedBulkDows] = useState<number[]>([]);

  const DOW_ITEMS = [
    { label: '日', val: 0 },
    { label: '月', val: 1 },
    { label: '火', val: 2 },
    { label: '水', val: 3 },
    { label: '木', val: 4 },
    { label: '金', val: 5 },
    { label: '土', val: 6 },
  ];

  // このイベントに存在する曜日だけを判定（存在しない曜日は薄く表示）
  const availableDows = new Set(logic.slots.map(s => getFixedDate(s.start_at).getDay()));
  const nowMs = Date.now();
  const hasFutureSlots = logic.slots.some(s => getFixedEndDate(s.start_at, s.end_at).getTime() >= nowMs);

  // 日付ごとに候補枠をグループ化（日付見出しをセクションごとにSticky固定するため）
  const groupedByDate: { dateKey: string; label: string; slots: Slot[] }[] = [];
  logic.slots.forEach(slot => {
    const d = getFixedDate(slot.start_at);
    const dateKey = format(d, 'yyyy-MM-dd');
    const lastGroup = groupedByDate[groupedByDate.length - 1];
    if (!lastGroup || lastGroup.dateKey !== dateKey) {
      groupedByDate.push({
        dateKey,
        label: format(d, 'yyyy/M/d (E)', { locale: ja }),
        slots: [slot],
      });
    } else {
      lastGroup.slots.push(slot);
    }
  });

  // 全枠一括変更（未来枠があるイベントで⭕️/🔺にする際、すでに終了した過去枠は❌のまま維持）
  const handleBulkSetAll = (status: Status) => {
    const next: Record<string, Status> = {};
    const currentNow = Date.now();
    logic.slots.forEach(s => {
      if (status !== 'batsu' && hasFutureSlots && getFixedEndDate(s.start_at, s.end_at).getTime() < currentNow) {
        next[s.id] = 'batsu';
      } else {
        next[s.id] = status;
      }
    });
    logic.setAnswers(next);
    const label = status === 'maru' ? '◯' : status === 'sankaku' ? '△' : '×';
    logic.showToast(`すべての枠を「${label}」に変更しました`, 'info');
  };

  // 曜日選択トグル
  const toggleBulkDow = (dow: number) => {
    setSelectedBulkDows(prev =>
      prev.includes(dow) ? prev.filter(d => d !== dow) : [...prev, dow]
    );
  };

  // 選択した曜日を一括変更
  const handleBulkSetByDows = (status: Status) => {
    if (selectedBulkDows.length === 0) {
      logic.showToast('変更したい曜日を選択してください', 'info');
      return;
    }
    const next = { ...logic.answers };
    const currentNow = Date.now();
    let count = 0;
    logic.slots.forEach(s => {
      const dow = getFixedDate(s.start_at).getDay();
      if (selectedBulkDows.includes(dow)) {
        if (status !== 'batsu' && hasFutureSlots && getFixedEndDate(s.start_at, s.end_at).getTime() < currentNow) {
          next[s.id] = 'batsu';
        } else {
          next[s.id] = status;
          count++;
        }
      }
    });
    logic.setAnswers(next);
    const dowText = DOW_ITEMS.filter(d => selectedBulkDows.includes(d.val)).map(d => d.label).join('・');
    const label = status === 'maru' ? '◯' : status === 'sankaku' ? '△' : '×';
    logic.showToast(`${dowText}曜日の枠（${count}件）を「${label}」に変更しました`, 'info');
  };

  // 特定の1日分をまとめて変更
  const handleSetDateGroup = (groupSlots: Slot[], status: Status) => {
    const next = { ...logic.answers };
    groupSlots.forEach(s => {
      next[s.id] = status;
    });
    logic.setAnswers(next);
  };

  return (
    <>
      <div className="bg-white dark:bg-gray-900 rounded-b-xl shadow px-6 pb-6 relative">
        <div className="mb-4 pt-3">
          <label className="block text-base font-extrabold text-gray-800 dark:text-gray-100 mb-1.5">
            お名前 <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            value={logic.guestName}
            onChange={e => logic.setGuestName(e.target.value)}
            className="w-full p-3 bg-gray-50 dark:bg-gray-800 border dark:border-gray-700 dark:text-gray-100 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
            placeholder="名前を入力"
          />
        </div>

        <div className="flex flex-col gap-2.5 mb-5">
          {logic.isGoogleLoggedIn && (
            <button
              onClick={logic.applyGoogleCalendar}
              disabled={logic.submitting}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-3 bg-emerald-50 dark:bg-emerald-900/30 hover:bg-emerald-100 text-emerald-700 dark:text-emerald-400 text-sm font-bold rounded-lg border border-emerald-200 dark:border-emerald-800/50 shadow-sm transition disabled:opacity-50 whitespace-nowrap"
            >
              <CalendarCheck size={18} className="shrink-0" />
              <span>{logic.submitting ? '同期中...' : 'Googleカレンダーから自動反映'}</span>
            </button>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              onClick={logic.applyWeeklyRoutine}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-3 bg-gray-50 dark:bg-gray-800 hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200 text-sm font-bold rounded-lg border border-gray-200 dark:border-gray-700 shadow-xs transition whitespace-nowrap"
            >
              <CalendarDays size={18} className="shrink-0 text-blue-600 dark:text-blue-400" /> 設定したシフトを反映
            </button>
            {Object.keys(logic.pastAvailabilities).length > 0 ? (
              <button
                onClick={logic.applySmartCopy}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-3 bg-blue-50 dark:bg-blue-900/30 hover:bg-blue-100 text-blue-700 dark:text-blue-400 text-sm font-bold rounded-lg border border-blue-200 dark:border-blue-800/50 shadow-sm transition whitespace-nowrap"
              >
                <History size={18} className="shrink-0" /> 他の予定からコピー
              </button>
            ) : (
              <div className="w-full flex items-center justify-center gap-2 py-2.5 px-3 bg-gray-50 dark:bg-gray-800 text-gray-400 dark:text-gray-500 text-xs font-bold rounded-lg border border-gray-200 dark:border-gray-700 whitespace-nowrap">
                <History size={16} className="shrink-0" /> 過去の予定はありません
              </div>
            )}
          </div>
        </div>

        {/* 見出し＆端のコンパクトな一括変更アコーディオン */}
        <div className="mb-2">
          <div className="flex justify-between items-end border-b dark:border-gray-700 pb-2">
            <h3 className="font-bold text-base text-gray-800 dark:text-gray-100">日程の選択</h3>
            <button
              type="button"
              onClick={() => setIsBulkOpen(!isBulkOpen)}
              className="flex items-center gap-1 px-2.5 py-1 text-xs font-bold text-gray-600 dark:text-gray-300 bg-gray-100 dark:bg-gray-800 hover:bg-gray-200/70 dark:hover:bg-gray-700 border border-gray-200 dark:border-gray-700 rounded-md transition"
            >
              <span>一括変更</span>
              {isBulkOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            </button>
          </div>

          {isBulkOpen && (
            <div className="mt-2 p-3 bg-gray-50 dark:bg-gray-800/80 rounded-xl border border-gray-200 dark:border-gray-700 space-y-3 animate-fade-in">
              <div>
                <p className="text-[11px] font-bold text-gray-500 dark:text-gray-400 mb-1.5">すべての枠をまとめて変更</p>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => handleBulkSetAll('maru')}
                    className="py-1.5 px-2 text-xs font-bold bg-white dark:bg-gray-800 hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200 border border-gray-200 dark:border-gray-700 rounded-md shadow-xs transition whitespace-nowrap inline-flex items-center justify-center gap-1"
                  >
                    <span>すべて</span>
                    <StatusMark status="maru" size={13} />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleBulkSetAll('sankaku')}
                    className="py-1.5 px-2 text-xs font-bold bg-white dark:bg-gray-800 hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200 border border-gray-200 dark:border-gray-700 rounded-md shadow-xs transition whitespace-nowrap inline-flex items-center justify-center gap-1"
                  >
                    <span>すべて</span>
                    <StatusMark status="sankaku" size={13} />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleBulkSetAll('batsu')}
                    className="py-1.5 px-2 text-xs font-bold bg-white dark:bg-gray-800 hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200 border border-gray-200 dark:border-gray-700 rounded-md shadow-xs transition whitespace-nowrap inline-flex items-center justify-center gap-1"
                  >
                    <span>すべて</span>
                    <StatusMark status="batsu" size={13} />
                  </button>
                </div>
              </div>

              <div className="pt-2.5 border-t border-gray-200 dark:border-gray-700">
                <p className="text-[11px] font-bold text-gray-500 dark:text-gray-400 mb-2">曜日を選んでまとめて変更</p>
                <div className="grid grid-cols-7 gap-1.5 mb-2">
                  {DOW_ITEMS.map(dow => {
                    const exists = availableDows.has(dow.val);
                    const selected = selectedBulkDows.includes(dow.val);
                    const dowColor =
                      dow.val === 0
                        ? 'text-rose-500 dark:text-rose-400'
                        : dow.val === 6
                        ? 'text-blue-600 dark:text-blue-400'
                        : 'text-gray-700 dark:text-gray-200';
                    return (
                      <button
                        key={dow.val}
                        type="button"
                        disabled={!exists}
                        onClick={() => toggleBulkDow(dow.val)}
                        className={`py-1.5 rounded-lg text-xs font-bold border transition ${
                          !exists
                            ? 'bg-gray-100 dark:bg-gray-900 text-gray-300 dark:text-gray-600 border-gray-200 dark:border-gray-800 cursor-not-allowed'
                            : selected
                            ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                            : `bg-white dark:bg-gray-800 ${dowColor} border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700`
                        }`}
                      >
                        {dow.label}
                      </button>
                    );
                  })}
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    disabled={selectedBulkDows.length === 0}
                    onClick={() => handleBulkSetByDows('maru')}
                    className="py-1.5 px-2 text-xs font-bold bg-white dark:bg-gray-800 hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200 border border-gray-200 dark:border-gray-700 rounded-md shadow-xs transition disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap inline-flex items-center justify-center gap-1"
                  >
                    <span>選択曜日</span>
                    <StatusMark status="maru" size={13} />
                  </button>
                  <button
                    type="button"
                    disabled={selectedBulkDows.length === 0}
                    onClick={() => handleBulkSetByDows('sankaku')}
                    className="py-1.5 px-2 text-xs font-bold bg-white dark:bg-gray-800 hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200 border border-gray-200 dark:border-gray-700 rounded-md shadow-xs transition disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap inline-flex items-center justify-center gap-1"
                  >
                    <span>選択曜日</span>
                    <StatusMark status="sankaku" size={13} />
                  </button>
                  <button
                    type="button"
                    disabled={selectedBulkDows.length === 0}
                    onClick={() => handleBulkSetByDows('batsu')}
                    className="py-1.5 px-2 text-xs font-bold bg-white dark:bg-gray-800 hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200 border border-gray-200 dark:border-gray-700 rounded-md shadow-xs transition disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap inline-flex items-center justify-center gap-1"
                  >
                    <span>選択曜日</span>
                    <StatusMark status="batsu" size={13} />
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* 日付ごとのグループ（普段はシンプルな日付バーで、スクロール時に上部の青いバーの下にピタッと合体する） */}
        <div className="space-y-4 mb-6">
          {groupedByDate.map(group => {
            const allMaru = group.slots.every(s => logic.answers[s.id] === 'maru');
            const allSankaku = group.slots.every(s => logic.answers[s.id] === 'sankaku');
            const allBatsu = group.slots.every(s => logic.answers[s.id] === 'batsu');
            const dateColorClass = getDateTextColorClass(group.dateKey);
            const holidayName = getJapaneseHolidayName(group.dateKey);
            return (
            <div key={group.dateKey} className="relative">
              <div className="sticky top-[4.75rem] z-20 -mx-6 px-6 pt-1.5 pb-2 bg-white dark:bg-gray-900 border-b border-b-gray-100 dark:border-b-gray-800 shadow-[0_2px_4px_-2px_rgba(0,0,0,0.06)] flex items-center justify-between gap-2 pointer-events-none will-change-transform">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    title={holidayName || undefined}
                    className={`text-sm font-bold whitespace-nowrap inline-flex items-center gap-0.5 ${dateColorClass}`}
                  >
                    <span>{group.label}</span>
                    {holidayName && <span className="text-[10px] font-extrabold">祝</span>}
                  </span>
                  <span className="text-[11px] font-bold text-gray-400 dark:text-gray-500 whitespace-nowrap">
                    ({group.slots.length})
                  </span>
                </div>
                <div className="flex items-center gap-0.5 bg-gray-100/90 dark:bg-gray-800/90 p-0.5 rounded-md shrink-0 pointer-events-auto">
                  <button
                    type="button"
                    title="この日をすべて◯にする"
                    onClick={() => handleSetDateGroup(group.slots, 'maru')}
                    className={`px-2 py-1 rounded flex items-center justify-center transition ${
                      allMaru
                        ? 'bg-white dark:bg-gray-700 shadow-xs opacity-100'
                        : 'opacity-30 hover:opacity-70'
                    }`}
                  >
                    <StatusMark status="maru" size={13} />
                  </button>
                  <button
                    type="button"
                    title="この日をすべて△にする"
                    onClick={() => handleSetDateGroup(group.slots, 'sankaku')}
                    className={`px-2 py-1 rounded flex items-center justify-center transition ${
                      allSankaku
                        ? 'bg-white dark:bg-gray-700 shadow-xs opacity-100'
                        : 'opacity-30 hover:opacity-70'
                    }`}
                  >
                    <StatusMark status="sankaku" size={13} />
                  </button>
                  <button
                    type="button"
                    title="この日をすべて×にする"
                    onClick={() => handleSetDateGroup(group.slots, 'batsu')}
                    className={`px-2 py-1 rounded flex items-center justify-center transition ${
                      allBatsu
                        ? 'bg-white dark:bg-gray-700 shadow-xs opacity-100'
                        : 'opacity-30 hover:opacity-70'
                    }`}
                  >
                    <StatusMark status="batsu" size={13} />
                  </button>
                </div>
              </div>

              <div className="space-y-2.5 pt-2.5">
                {group.slots.map(slot => (
                  <div
                    key={slot.id}
                    className="p-3 border rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-gray-900 dark:border-gray-700"
                  >
                    <div className="text-sm font-bold text-gray-700 dark:text-gray-200 flex items-center gap-2">
                      {formatSlotTime(slot.start_at, slot.end_at)}
                    </div>
                    <div className="flex bg-gray-100/90 dark:bg-gray-800/90 p-1 rounded-lg sm:w-64 shrink-0 gap-1">
                      <button
                        type="button"
                        onClick={() => logic.setAnswers({ ...logic.answers, [slot.id]: 'maru' })}
                        className={`flex-1 py-2 rounded-md flex items-center justify-center transition-all ${
                          logic.answers[slot.id] === 'maru'
                            ? 'bg-white dark:bg-gray-700 shadow-xs opacity-100'
                            : 'opacity-25 hover:opacity-65'
                        }`}
                      >
                        <StatusMark status="maru" size={18} />
                      </button>
                      <button
                        type="button"
                        onClick={() => logic.setAnswers({ ...logic.answers, [slot.id]: 'sankaku' })}
                        className={`flex-1 py-2 rounded-md flex items-center justify-center transition-all ${
                          logic.answers[slot.id] === 'sankaku'
                            ? 'bg-white dark:bg-gray-700 shadow-xs opacity-100'
                            : 'opacity-25 hover:opacity-65'
                        }`}
                      >
                        <StatusMark status="sankaku" size={18} />
                      </button>
                      <button
                        type="button"
                        onClick={() => logic.setAnswers({ ...logic.answers, [slot.id]: 'batsu' })}
                        className={`flex-1 py-2 rounded-md flex items-center justify-center transition-all ${
                          logic.answers[slot.id] === 'batsu'
                            ? 'bg-white dark:bg-gray-700 shadow-xs opacity-100'
                            : 'opacity-25 hover:opacity-65'
                        }`}
                      >
                        <StatusMark status="batsu" size={18} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            );
          })}
        </div>

        <button
          onClick={logic.handleSubmit}
          disabled={logic.submitting}
          className="w-full py-4 bg-blue-600 text-white font-bold text-lg rounded-xl shadow-lg hover:bg-blue-700 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
        >
          {logic.submitting ? <Loader2 size={22} className="animate-spin" /> : <CheckCircle2 size={22} />}
          {logic.submitting ? '送信中...' : '回答を送信する'}
        </button>
      </div>

      {/* スクロール時に画面下部に追従する送信バー（DOMの追加・削除によるスクロールガタつきを防ぐため常時配置して表示切替） */}
      <div
        aria-hidden={!logic.showScrollTop}
        className={`fixed bottom-0 left-0 right-0 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] bg-white/95 dark:bg-gray-900/95 backdrop-blur-md border-t border-gray-200 dark:border-gray-700 shadow-[0_-4px_12px_rgba(0,0,0,0.12)] z-40 transition-all duration-200 ${
          logic.showScrollTop
            ? 'opacity-100 translate-y-0 pointer-events-auto'
            : 'opacity-0 translate-y-full pointer-events-none'
        }`}
      >
        <div className="max-w-2xl mx-auto">
          <button
            onClick={logic.handleSubmit}
            disabled={logic.submitting}
            tabIndex={logic.showScrollTop ? 0 : -1}
            className="w-full py-3 px-6 bg-blue-600 hover:bg-blue-700 text-white font-bold text-base rounded-xl shadow-md transition-all disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {logic.submitting ? <Loader2 size={20} className="animate-spin" /> : <CheckCircle2 size={20} />}
            {logic.submitting ? '送信中...' : '回答を送信する'}
          </button>
        </div>
      </div>

      {/* 固定シフト未登録時のコンパクトな案内モーダル */}
      {logic.isShiftPromptOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl border dark:border-gray-700 w-full max-w-xs p-5 text-center animate-fade-in">
            <div className="w-11 h-11 mx-auto mb-3 rounded-full bg-blue-50 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <CalendarDays size={22} />
            </div>
            <h3 className="text-base font-bold text-gray-800 dark:text-gray-100 mb-1.5">
              固定シフトを登録しますか？
            </h3>
            <p className="text-xs text-gray-600 dark:text-gray-400 leading-relaxed mb-4">
              バイトや授業など、毎週の予定を登録しておくとワンタップで自動反映できます。
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => logic.setIsShiftPromptOpen(false)}
                className="flex-1 py-2.5 px-3 rounded-xl text-xs font-bold bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700 transition"
              >
                あとで
              </button>
              <button
                type="button"
                onClick={() => {
                  logic.setIsShiftPromptOpen(false);
                  localStorage.setItem('returnPath', window.location.pathname);
                  localStorage.setItem('openShiftAccordion', 'true');
                  router.push('/settings');
                }}
                className="flex-1 py-2.5 px-3 rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white shadow-sm transition"
              >
                登録する
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
