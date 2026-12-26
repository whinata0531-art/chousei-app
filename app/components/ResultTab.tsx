// app/components/ResultTab.tsx
import { useState } from 'react';
import { format } from 'date-fns';
import { ja } from 'date-fns/locale';
import { ChevronDown, ChevronRight, Share2, Copy, Check, X, CheckSquare, Square, Send, BarChart3, Users, Star } from 'lucide-react';
import { getFixedDate, getFixedEndDate, formatSlotTime } from '@/lib/utils';
import { getJapaneseHolidayName, getDateTextColorClass } from '@/lib/holidays';
import { useEventLogic } from '../hooks/useEventLogic';
import { AggregatedSlot, Status } from '../types';
import StatusMark from './StatusMark';

type Props = { logic: ReturnType<typeof useEventLogic> };

export default function ResultTab({ logic }: Props) {
  const renderStatusIcon = (s: string) =>
    s === 'maru' || s === 'sankaku' || s === 'batsu' ? (
      <StatusMark status={s as Status} size={17} />
    ) : (
      <span className="text-gray-400 text-sm">-</span>
    );

  // 📤 候補日程の共有モード・モーダル用の状態
  const { isShareSelectMode, setIsShareSelectMode } = logic;
  const [selectedSlotIds, setSelectedSlotIds] = useState<string[]>([]);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [shareText, setShareText] = useState('');
  const [copied, setCopied] = useState(false);

  // 共有用の時間フォーマット（例: "20-22", "19:30-21:30", "23-24", "23-翌1", "終日"）
  const formatShareTime = (startStr: string, endStr: string) => {
    const sDate = getFixedDate(startStr);
    const eDate = getFixedEndDate(startStr, endStr);
    const sFull = format(sDate, 'HH:mm');
    const eFull = format(eDate, 'HH:mm');
    const isNextDay = format(eDate, 'yyyy-MM-dd') !== format(sDate, 'yyyy-MM-dd');
    if (!isNextDay && sFull === '00:00' && eFull === '23:59') return '終日';

    const fmtHourMin = (d: Date) => {
      const m = d.getMinutes();
      return m === 0 ? `${d.getHours()}` : `${d.getHours()}:${String(m).padStart(2, '0')}`;
    };
    if (isNextDay) {
      if (eFull === '00:00') return `${fmtHourMin(sDate)}-24`;
      return `${fmtHourMin(sDate)}-翌${fmtHourMin(eDate)}`;
    }
    return `${fmtHourMin(sDate)}-${fmtHourMin(eDate)}`;
  };

  // 1枠分の共有テキストを生成（例: "10/18 20-22 もに×スパ△" / "10/30 17-19 やぴ、スパ、キャンプ場△"）
  const formatSlotShareLine = (slot: AggregatedSlot) => {
    const dateStr = format(getFixedDate(slot.start_at), 'M/d');
    const timeStr = formatShareTime(slot.start_at, slot.end_at);

    const sankakuNames: string[] = [];
    const batsuNames: string[] = [];
    let firstSankakuIdx = Infinity;
    let firstBatsuIdx = Infinity;

    logic.matrix.forEach((row, idx) => {
      const status = row.answers[slot.id];
      if (status === 'sankaku') {
        sankakuNames.push(row.guestName);
        if (firstSankakuIdx === Infinity) firstSankakuIdx = idx;
      } else if (status === 'batsu') {
        batsuNames.push(row.guestName);
        if (firstBatsuIdx === Infinity) firstBatsuIdx = idx;
      }
    });

    const sankakuPart = sankakuNames.length > 0 ? `${sankakuNames.join('、')}△` : '';
    const batsuPart = batsuNames.length > 0 ? `${batsuNames.join('、')}×` : '';

    let namesPart = '';
    if (sankakuPart && batsuPart) {
      namesPart = firstBatsuIdx < firstSankakuIdx ? `${batsuPart}${sankakuPart}` : `${sankakuPart}${batsuPart}`;
    } else {
      namesPart = sankakuPart || batsuPart;
    }

    return namesPart ? `${dateStr} ${timeStr} ${namesPart}` : `${dateStr} ${timeStr}`;
  };

  // 日程選択のON/OFF切り替え
  const toggleSelectSlot = (slotId: string) => {
    setSelectedSlotIds(prev =>
      prev.includes(slotId) ? prev.filter(id => id !== slotId) : [...prev, slotId]
    );
  };

  // 一括選択ボタン用のトグル判定とハンドラー
  const recIds = logic.sortedAndFilteredSlots.filter(s => logic.getSlotTier(s) === 1).map(s => s.id);
  const isAllRecSelected = recIds.length > 0 && recIds.every(id => selectedSlotIds.includes(id));
  const toggleGroupIds = (targetIds: string[]) => {
    if (targetIds.length === 0) return;
    const allSelected = targetIds.every(id => selectedSlotIds.includes(id));
    if (allSelected) {
      setSelectedSlotIds(prev => prev.filter(id => !targetIds.includes(id)));
    } else {
      setSelectedSlotIds(prev => Array.from(new Set([...prev, ...targetIds])));
    }
  };

  const visibleIds = logic.sortedAndFilteredSlots.map(s => s.id);
  const isAllVisibleSelected = visibleIds.length > 0 && visibleIds.every(id => selectedSlotIds.includes(id));

  // 選択した日程からテキストを生成して共有モーダルを開く（日時順に並べる）
  const handleProceedToShare = () => {
    if (selectedSlotIds.length === 0) return;
    const selectedSlots = logic.aggregated
      .filter(s => selectedSlotIds.includes(s.id))
      .sort((a, b) => getFixedDate(a.start_at).getTime() - getFixedDate(b.start_at).getTime());

    const generated = selectedSlots.map(formatSlotShareLine).join('\n');
    setShareText(generated);
    setCopied(false);
    setIsShareModalOpen(true);
  };

  // 共有モード・モーダルを閉じて通常状態に戻す
  const resetShareMode = () => {
    setIsShareModalOpen(false);
    setIsShareSelectMode(false);
    setSelectedSlotIds([]);
    setCopied(false);
  };

  // クリップボードにコピー（モーダルは閉じずに「コピーしました！」を表示）
  const handleCopyShareText = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = shareText;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  // LINEで直接共有（トークの入力欄に自動入力される）
  const openLineShare = (textToShare: string) => {
    const encoded = encodeURIComponent(textToShare);
    const isMobile = typeof navigator !== 'undefined' && /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);

    if (isMobile) {
      // スマホでは _blank で新しい空タブを開くと戻った時に真っ白な画面で身動きが取れなくなるため、
      // 現在のページを維持したまま直接LINEアプリを起動するカスタムスキームを使用
      window.location.href = `line://msg/text/?${encoded}`;
    } else {
      window.open(`https://line.me/R/share?text=${encoded}`, '_blank', 'noopener,noreferrer');
    }
  };

  // OSの共有シート（他のアプリの入力欄へ直接流し込む）を開く
  const handleNativeShare = async () => {
    const textToShare = shareText;
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        const sharePromise = navigator.share({ text: textToShare });
        resetShareMode();
        await sharePromise;
      } catch (e: any) {
        // ユーザーがキャンセルした場合もすでに通常画面に戻っているのでエラーは無視
        if (e?.name !== 'AbortError') {
          console.error('共有エラー:', e);
        }
      }
    } else {
      resetShareMode();
      openLineShare(textToShare);
    }
  };

  const handleLineShare = () => {
    const textToShare = shareText;
    resetShareMode();
    openLineShare(textToShare);
  };

  return (
    <>
      <div className="space-y-6">
        <div className="bg-white dark:bg-gray-900 rounded-xl shadow">
          <div className="sticky top-16 z-20 -mx-2 px-2 bg-white dark:bg-[#0a0a0a] will-change-transform">
            <div className="bg-white dark:bg-gray-900 border-t-4 border-t-blue-500 dark:border-t-blue-500 px-6 py-4 border-b border-b-gray-200 dark:border-b-gray-700 shadow-sm rounded-t-xl">
              <button onClick={() => logic.setIsSummaryOpen(!logic.isSummaryOpen)} className="w-full flex items-center justify-between focus:outline-none">
                <h2 className="text-xl font-bold text-gray-800 dark:text-gray-100 flex items-center gap-2">
                  <BarChart3 size={20} className="text-blue-600 dark:text-blue-400 shrink-0" />
                  <span>日程ごとの集計</span>
                </h2>
                <div className="p-1 bg-gray-100 dark:bg-gray-800 rounded-full hover:bg-gray-200 transition-colors">
                  {logic.isSummaryOpen ? <ChevronDown size={20} className="text-gray-600 dark:text-gray-300" /> : <ChevronRight size={20} className="text-gray-600 dark:text-gray-300" />}
                </div>
              </button>
            </div>
          </div>

          {logic.isSummaryOpen && (
            <div className="p-6 pt-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4 p-4 bg-gray-50 dark:bg-gray-800 rounded-lg border dark:border-gray-700">
                <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-gray-700 dark:text-gray-300">並び替え:</span>
                    <select value={logic.sortType} onChange={e => logic.setSortType(e.target.value)} className="p-2 border dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200 rounded text-sm bg-white outline-none">
                      <option value="time">日時が早い順</option>
                      <option value="maru">参加者が多い順</option>
                      <option value="batsu">不参加が少ない順</option>
                    </select>
                  </div>
                  <div className="flex items-center gap-2 sm:border-l dark:border-gray-600 sm:pl-4">
                    <input type="checkbox" id="hideBatsu" checked={logic.hideBatsu} onChange={e => logic.setHideBatsu(e.target.checked)} className="w-4 h-4" />
                    <label htmlFor="hideBatsu" className="inline-flex items-center gap-1 text-sm font-medium dark:text-gray-300 cursor-pointer">
                      <StatusMark status="batsu" size={13} />
                      <span>を除外</span>
                    </label>
                  </div>
                </div>

                <button
                  onClick={() => {
                    if (isShareSelectMode) {
                      setIsShareSelectMode(false);
                      setSelectedSlotIds([]);
                    } else {
                      setIsShareSelectMode(true);
                    }
                  }}
                  className={`flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg font-bold text-sm shadow-sm transition-all shrink-0 ${
                    isShareSelectMode
                      ? 'bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-200 hover:bg-gray-300'
                      : 'bg-blue-600 hover:bg-blue-700 text-white'
                  }`}
                >
                  <Share2 size={16} />
                  {isShareSelectMode ? '選択をやめる' : '候補日程を共有'}
                </button>
              </div>

              {/* 共有モード中のスッキリした一括選択バー */}
              {isShareSelectMode && (
                <div className="mb-4 px-3 py-2.5 bg-blue-50/80 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-xl flex flex-wrap items-center justify-between gap-2 animate-fade-in">
                  <span className="text-xs font-bold text-blue-800 dark:text-blue-300">
                    共有したい日程をタップ
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {recIds.length > 0 && (
                      <button
                        onClick={() => toggleGroupIds(recIds)}
                        className={`px-2.5 py-1 text-xs font-bold rounded-lg border transition ${
                          isAllRecSelected
                            ? 'bg-green-600 text-white border-green-600 shadow-sm'
                            : 'bg-white dark:bg-gray-800 text-green-700 dark:text-green-400 border-green-300 dark:border-green-700 hover:bg-green-50'
                        }`}
                      >
                        <span className="inline-flex items-center gap-1">
                          <Star size={12} className="fill-current shrink-0" />
                          <span>おすすめ</span>
                        </span>
                      </button>
                    )}
                    <button
                      onClick={() => toggleGroupIds(visibleIds)}
                      className={`px-2.5 py-1 text-xs font-bold rounded-lg border transition ${
                        isAllVisibleSelected
                          ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                          : 'bg-white dark:bg-gray-800 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-700 hover:bg-blue-100'
                      }`}
                    >
                      すべて選択
                    </button>
                    {selectedSlotIds.length > 0 && (
                      <button
                        onClick={() => setSelectedSlotIds([])}
                        className="px-2.5 py-1 text-xs font-bold bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-400 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-100 transition"
                      >
                        クリア
                      </button>
                    )}
                  </div>
                </div>
              )}

            <div className="space-y-3">
              {logic.sortedAndFilteredSlots.map((slot) => {
                const tier = logic.getSlotTier(slot);
                const isSelected = selectedSlotIds.includes(slot.id);
                const slotDate = getFixedDate(slot.start_at);
                const dateKey = format(slotDate, 'yyyy-MM-dd');
                const dateColorClass = getDateTextColorClass(dateKey);
                const holidayName = getJapaneseHolidayName(dateKey);
                const highlightClass = 
                  tier === 1 ? 'bg-green-50 border-green-400 ring-2 ring-green-200 dark:bg-green-900/30 dark:border-green-600 dark:ring-green-800/50' :
                  tier === 2 ? 'bg-amber-50 border-amber-300 dark:bg-amber-900/20 dark:border-amber-600/50' :
                  'bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700';

                return (
                  <div
                    key={slot.id}
                    onClick={isShareSelectMode ? () => toggleSelectSlot(slot.id) : undefined}
                    className={`p-4 border rounded-xl flex flex-col gap-2 transition-colors ${
                      isShareSelectMode ? 'cursor-pointer select-none' : ''
                    } ${
                      isShareSelectMode && isSelected
                        ? 'ring-4 ring-blue-500 border-blue-500 bg-blue-50/60 dark:bg-blue-900/30'
                        : highlightClass
                    }`}
                  >
                    {/* 1. 日時やラベル（一番上） */}
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        {tier === 1 && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-green-600 text-white text-[10px] font-bold rounded mb-1 shadow-xs">
                            <Star size={10} className="fill-current shrink-0" />
                            <span>おすすめ</span>
                          </span>
                        )}
                        <div className="font-bold text-base sm:text-lg dark:text-gray-100 tracking-tight">
                          <span title={holidayName || undefined} className={dateColorClass}>
                            {format(slotDate, 'M/d (E)', { locale: ja })}
                            {holidayName && <span className="ml-0.5 text-[10px] font-extrabold">祝</span>}
                          </span>{' '}
                          <span>{formatSlotTime(slot.start_at, slot.end_at)}</span>
                        </div>
                      </div>

                      {isShareSelectMode && (
                        <div className={`p-1 rounded-lg transition-colors ${isSelected ? 'text-blue-600 dark:text-blue-400' : 'text-gray-400 dark:text-gray-500'}`}>
                          {isSelected ? <CheckSquare size={26} /> : <Square size={26} />}
                        </div>
                      )}
                    </div>

                    {/* 2. 左に集計、右に名前（横並びにして空きスペースをフル活用！） */}
                    <div className="flex flex-row items-start justify-between gap-3">
      
                      {/* 左側：◯△×の集計 */}
                      <div className="flex gap-4 text-center shrink-0 pt-1">
                        <div className="flex flex-col items-center">
                          <StatusMark status="maru" size={14} />
                          <div className="font-bold text-emerald-600 dark:text-emerald-400 text-xl leading-none mt-1.5">{slot.maru}</div>
                        </div>
                        <div className="flex flex-col items-center">
                          <StatusMark status="sankaku" size={14} />
                          <div className="font-bold text-amber-500 dark:text-amber-400 text-xl leading-none mt-1.5">{slot.sankaku}</div>
                        </div>
                        <div className="flex flex-col items-center">
                          <StatusMark status="batsu" size={14} />
                          <div className="font-bold text-rose-500 dark:text-rose-400 text-xl leading-none mt-1.5">{slot.batsu}</div>
                        </div>
                      </div>

                      {/* 右側：名前バッジ（右詰めで配置し、人数が多い場合は折り返す） */}
                      <div className="flex-1 flex flex-wrap justify-end content-start gap-1 pl-3 border-l border-gray-100 dark:border-gray-700 min-h-[36px]">
                        {logic.matrix.map((row, idx) => {
                          const status = row.answers[slot.id];
                          if (status !== 'sankaku' && status !== 'batsu') return null;
                          const config = 
                            status === 'sankaku'
                              ? { icon: '△', css: 'bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-500/30' }
                              : { icon: '×', css: 'bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-500/30' };

                          return (
                            <div key={idx} className={`flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-bold border ${config.css}`}>
                              <span>{config.icon}</span>
                              <span className="max-w-[70px] truncate">{row.guestName}</span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                );
              })}
              {logic.sortedAndFilteredSlots.length === 0 && <p className="text-gray-500 text-center py-4">条件に合う日程がありません。</p>}
            </div>
          </div>
        )}
      </div>

        <div className="bg-white dark:bg-gray-900 rounded-xl shadow p-6 overflow-hidden">
          <h2 className="text-xl font-bold mb-4 dark:text-gray-100 flex items-center gap-2">
            <Users size={20} className="text-blue-600 dark:text-blue-400 shrink-0" />
            <span>回答者マトリックス</span>
          </h2>
          {logic.matrix.length === 0 ? (
            <p className="text-gray-500">まだ回答がありません。</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left whitespace-nowrap border-collapse">
                <thead>
                  <tr>
                    <th className="p-3 border-b-2 bg-gray-50 dark:bg-gray-800 font-bold text-gray-700 dark:text-gray-300 sticky left-0 z-10 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.1)]">名前</th>
                    {[...logic.aggregated].sort((a, b) => a.originalIndex - b.originalIndex).map(slot => {
                      const tier = logic.getSlotTier(slot);
                      const slotDate = getFixedDate(slot.start_at);
                      const dateKey = format(slotDate, 'yyyy-MM-dd');
                      const holidayName = getJapaneseHolidayName(dateKey);
                      const headerClass = 
                        tier === 1 ? 'bg-green-100 dark:bg-green-900/50 text-green-800 dark:text-green-400 border-green-300 dark:border-green-700' :
                        tier === 2 ? 'bg-amber-100 dark:bg-amber-900/30 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-700/50' : 
                        'bg-gray-50 dark:bg-gray-800 text-gray-600 dark:text-gray-400 dark:border-gray-700';
                      const dateToneClass = tier === 1 || tier === 2 ? '' : getDateTextColorClass(dateKey);
                      
                      return (
                        <th key={slot.id} className={`p-3 border-b-2 text-xs font-medium ${headerClass}`}>
                          {tier === 1 && <Star size={12} className="inline-block text-amber-500 fill-amber-500 mb-0.5" />}<br/>
                          <span title={holidayName || undefined} className={`font-bold ${dateToneClass}`}>
                            {format(slotDate, 'M/d(E)', { locale: ja })}
                            {holidayName && <span className="ml-0.5 text-[9px] font-extrabold">祝</span>}
                          </span><br/>
                          {formatSlotTime(slot.start_at, slot.end_at)}
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody>
                  {logic.matrix.map((row, i) => (
                    <tr key={i} className="hover:bg-gray-50 dark:hover:bg-gray-800/50">
                      <td className="p-3 border-b dark:border-gray-700 font-medium sticky left-0 bg-white dark:bg-gray-900 dark:text-gray-100 z-10 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.1)]">{row.guestName}</td>
                      {[...logic.aggregated].sort((a, b) => a.originalIndex - b.originalIndex).map(slot => {
                        const tier = logic.getSlotTier(slot);
                        const cellClass = 
                          tier === 1 ? 'bg-green-50 dark:bg-green-900/20' :
                          tier === 2 ? 'bg-amber-50/50 dark:bg-amber-900/15' : 'dark:bg-gray-800';
                          
                        return (
                          <td key={slot.id} className={`p-3 border-b dark:border-gray-700 text-center ${cellClass}`}>
                            <span className="inline-flex items-center justify-center">
                              {renderStatusIcon(row.answers[slot.id])}
                            </span>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* 日程選択モード中の画面下部固定バー */}
      {isShareSelectMode && (
        <div className="fixed bottom-0 left-0 right-0 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] bg-white/95 dark:bg-gray-900/95 backdrop-blur-md border-t-2 border-blue-500 shadow-[0_-4px_12px_rgba(0,0,0,0.15)] z-40">
          <div className="max-w-2xl mx-auto flex items-center justify-between gap-3">
            <button
              onClick={() => {
                setIsShareSelectMode(false);
                setSelectedSlotIds([]);
              }}
              className="px-4 py-3 rounded-xl font-bold text-sm bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 transition"
            >
              キャンセル
            </button>
            <button
              onClick={handleProceedToShare}
              disabled={selectedSlotIds.length === 0}
              className={`flex-1 py-3 px-6 rounded-xl font-bold text-base shadow-md transition-all flex items-center justify-center gap-2 ${
                selectedSlotIds.length > 0
                  ? 'bg-blue-600 hover:bg-blue-700 text-white'
                  : 'bg-gray-300 dark:bg-gray-700 text-gray-500 cursor-not-allowed'
              }`}
            >
              <Share2 size={18} />
              共有へ進む（{selectedSlotIds.length}件）
            </button>
          </div>
        </div>
      )}

      {/* 共有・コピー用モーダル */}
      {isShareModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl border dark:border-gray-700 w-full max-w-lg overflow-hidden animate-fade-in">
            <div className="flex items-center justify-between px-6 py-4 border-b dark:border-gray-700 bg-blue-50 dark:bg-blue-900/20">
              <h3 className="text-lg font-bold text-gray-800 dark:text-gray-100 flex items-center gap-2">
                <Share2 size={20} className="text-blue-600 dark:text-blue-400" />
                候補日程の共有
              </h3>
              <button
                onClick={() => setIsShareModalOpen(false)}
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
                  onChange={e => setShareText(e.target.value)}
                  rows={Math.min(10, Math.max(4, shareText.split('\n').length + 1))}
                  className="w-full p-3 border dark:border-gray-700 rounded-xl bg-gray-50 dark:bg-gray-800 text-gray-800 dark:text-gray-100 font-mono text-sm leading-relaxed focus:ring-2 focus:ring-blue-500 outline-none resize-y"
                />
              </div>

              <div className="flex flex-col gap-3 pt-2">
                <button
                  onClick={handleCopyShareText}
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
                    onClick={handleNativeShare}
                    className="w-full py-3.5 px-4 rounded-xl font-bold text-sm bg-blue-600 hover:bg-blue-700 text-white shadow-sm transition-all flex items-center justify-center gap-2"
                  >
                    <Share2 size={18} />
                    他のアプリで共有
                  </button>

                  <button
                    onClick={handleLineShare}
                    className="w-full py-3.5 px-4 rounded-xl font-bold text-sm bg-[#06C755] hover:bg-[#05b34c] text-white shadow-sm transition-all flex items-center justify-center gap-2"
                  >
                    <Send size={18} />
                    LINEに入力して送る
                  </button>
                </div>
              </div>

              <div className="pt-2 flex justify-between items-center border-t dark:border-gray-800 text-sm">
                <button
                  onClick={() => setIsShareModalOpen(false)}
                  className="text-blue-600 dark:text-blue-400 font-bold hover:underline py-1"
                >
                  ← 日程を選び直す
                </button>
                <button
                  onClick={() => {
                    setIsShareModalOpen(false);
                    setIsShareSelectMode(false);
                    setSelectedSlotIds([]);
                  }}
                  className="text-gray-500 dark:text-gray-400 hover:text-gray-700 font-medium py-1"
                >
                  完了して閉じる
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
