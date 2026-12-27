'use client';

import { useState, useEffect, useMemo, use } from 'react';
import {
  Plus,
  Trash2,
  ArrowLeft,
  ArrowUp,
  X,
  Check,
  Copy,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Loader2,
} from 'lucide-react';
import {
  addMinutes,
  format,
  addDays,
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  subMonths,
  addMonths,
  isSameDay,
} from 'date-fns';
import { ja } from 'date-fns/locale';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import {
  generateId,
  getOrCreateDeviceGuestId,
  buildSlotDateRange,
  getNormalizedSlotKey,
  isOvernightTimeRange,
  isInvalidTimeRange,
  shiftEndTimeByDuration,
  updateTimeSlotsWithCascade,
  buildBulkEndTimeOptions,
  pickClosestBulkEndTime,
  sortTimeSlotsChronologically,
} from '@/lib/utils';
import { getJapaneseHolidayName, getDateTextColorClass } from '@/lib/holidays';
import EventNotFoundCard from '@/app/components/EventNotFoundCard';
import ToastBanner from '@/app/components/ToastBanner';
import DurationPicker from '@/app/components/DurationPicker';
import { useToast } from '@/app/hooks/useToast';

type TimeSlot = { id: string; start: string; end: string };
type DayBlock = { id: string; date: string; isAllDay: boolean; isExpanded: boolean; times: TimeSlot[] };

const DOW_LABELS = [
  { label: '日', val: 0 },
  { label: '月', val: 1 },
  { label: '火', val: 2 },
  { label: '水', val: 3 },
  { label: '木', val: 4 },
  { label: '金', val: 5 },
  { label: '土', val: 6 },
];

export default function EditEventPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: eventId } = use(params);
  const router = useRouter();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [initialTitle, setInitialTitle] = useState('');
  const [initialDescription, setInitialDescription] = useState('');
  const [dayBlocks, setDayBlocks] = useState<DayBlock[]>([]);
  const [oldSlots, setOldSlots] = useState<any[]>([]);

  const [dayMemory, setDayMemory] = useState<Record<string, { isAllDay: boolean; times: TimeSlot[] }>>({});
  const [showCalendar, setShowCalendar] = useState(false);
  const [calendarMonth, setCalendarMonth] = useState(startOfMonth(new Date()));
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [serverError, setServerError] = useState<Error | null>(null);
  const [saving, setSaving] = useState(false);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const { toast, showToast } = useToast('info');

  if (serverError) {
    throw serverError;
  }

  // 一括追加用の状態
  const [isBulkOpen, setIsBulkOpen] = useState(false);
  const [isBulkConfirmOpen, setIsBulkConfirmOpen] = useState(false);
  const [bulkStartDate, setBulkStartDate] = useState(() => format(new Date(), 'yyyy-MM-dd'));
  const [bulkEndDate, setBulkEndDate] = useState(() => format(addDays(new Date(), 7), 'yyyy-MM-dd'));
  const [selectedDows, setSelectedDows] = useState<number[]>([]);
  const [bulkStart, setBulkStart] = useState('12:00');
  const [bulkEnd, setBulkEnd] = useState('18:00');
  const [bulkInterval, setBulkInterval] = useState('120');
  const [bulkIsAllDay, setBulkIsAllDay] = useState(false);

  const bulkEndOptions = buildBulkEndTimeOptions(bulkStart, Number(bulkInterval) || 120);
  const useSteppedEndSelect = (Number(bulkInterval) || 120) >= 30;

  const updateBulkStart = (val: string) => {
    const intervalMin = Number(bulkInterval) || 120;
    setBulkStart(val);
    if (intervalMin >= 30) {
      const nextOptions = buildBulkEndTimeOptions(val, intervalMin);
      setBulkEnd(prev => pickClosestBulkEndTime(nextOptions, prev));
    } else {
      setBulkEnd(prev => shiftEndTimeByDuration(bulkStart, prev, val, intervalMin));
    }
  };

  const updateBulkInterval = (val: string) => {
    const intervalMin = Number(val) || 120;
    setBulkInterval(val);
    if (intervalMin >= 30) {
      const nextOptions = buildBulkEndTimeOptions(bulkStart, intervalMin);
      setBulkEnd(prev => pickClosestBulkEndTime(nextOptions, prev));
    }
  };

  const updateBulkStartDate = (val: string) => {
    setBulkStartDate(val);
    if (val && (!bulkEndDate || val > bulkEndDate)) {
      setBulkEndDate(val);
    }
  };

  useEffect(() => {
    const scrollContainer = document.getElementById('app-scroll-container');
    if (scrollContainer) scrollContainer.scrollTop = 0;

    const handleScroll = () => {
      setShowScrollTop(prev => {
        const y = scrollContainer ? scrollContainer.scrollTop : window.scrollY;
        const next = y > 300;
        return prev !== next ? next : prev;
      });
    };
    const target: HTMLElement | Window = scrollContainer || window;
    target.addEventListener('scroll', handleScroll, { passive: true });
    return () => target.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    const fetchEvent = async () => {
      getOrCreateDeviceGuestId();

      const [
        { data: eData, error: eError },
        { data: sData },
      ] = await Promise.all([
        supabase.from('events').select('*').eq('id', eventId).maybeSingle(),
        supabase.from('slots').select('*').eq('event_id', eventId).order('start_at'),
      ]);

      if (eError) {
        if (eError.code === '22P02' || eError.code === 'PGRST116') {
          setNotFound(true);
          setLoading(false);
          return;
        }
        setServerError(new Error('イベント情報の取得に失敗しました: ' + eError.message));
        return;
      }

      if (!eData) {
        setNotFound(true);
        setLoading(false);
        return;
      }
      setTitle(eData.title);
      setDescription(eData.description || '');
      setInitialTitle(eData.title);
      setInitialDescription(eData.description || '');

      if (sData) {
        setOldSlots(sData);
        const grouped: Record<string, { isAllDay: boolean; times: TimeSlot[] }> = {};
        sData.forEach(s => {
          const date = s.start_at.split('T')[0];
          const start = s.start_at.split('T')[1].substring(0, 5);
          const end = s.end_at.split('T')[1].substring(0, 5);
          const isAllDay =
            s.start_at.split('T')[0] === s.end_at.split('T')[0] && start === '00:00' && end === '23:59';

          if (!grouped[date]) grouped[date] = { isAllDay: false, times: [] };
          if (isAllDay) grouped[date].isAllDay = true;
          else grouped[date].times.push({ id: generateId(), start, end });
        });

        const initialBlocks = Object.keys(grouped).map(date => ({
          id: generateId(),
          date,
          isAllDay: grouped[date].isAllDay,
          isExpanded: true,
          times: grouped[date].times.length > 0 ? sortTimeSlotsChronologically(grouped[date].times) : [{ id: generateId(), start: '', end: '' }],
        }));
        initialBlocks.sort((a, b) => a.date.localeCompare(b.date));
        setDayBlocks(initialBlocks);
      }
      setLoading(false);
    };
    fetchEvent();
  }, [eventId, router]);

  const buildNewDayBlock = (dateStr: string): DayBlock => {
    const mem = dayMemory[dateStr];
    if (mem) {
      return {
        id: generateId(),
        date: dateStr,
        isAllDay: mem.isAllDay,
        isExpanded: true,
        times: mem.times.map(t => ({ ...t, id: generateId() })),
      };
    }
    const lastTemplate = [...dayBlocks]
      .reverse()
      .find(b => b.isAllDay || b.times.some(t => t.start && t.end));
    if (lastTemplate) {
      const validTimes = lastTemplate.times.filter(t => t.start && t.end);
      return {
        id: generateId(),
        date: dateStr,
        isAllDay: lastTemplate.isAllDay,
        isExpanded: true,
        times:
          validTimes.length > 0
            ? validTimes.map(t => ({ id: generateId(), start: t.start, end: t.end }))
            : [{ id: generateId(), start: '19:00', end: '21:00' }],
      };
    }
    return {
      id: generateId(),
      date: dateStr,
      isAllDay: false,
      isExpanded: true,
      times: [{ id: generateId(), start: '19:00', end: '21:00' }],
    };
  };

  const addDayBlock = (dateStr: string = format(new Date(), 'yyyy-MM-dd')) => {
    const newBlock = buildNewDayBlock(dateStr);
    setDayBlocks([...dayBlocks, newBlock].sort((a, b) => a.date.localeCompare(b.date)));
  };

  const copyDayBlockToAll = (sourceBlockId: string) => {
    const source = dayBlocks.find(b => b.id === sourceBlockId);
    if (!source) return;
    const validTimes = source.times.filter(t => t.start && t.end);
    if (!source.isAllDay && validTimes.length === 0) {
      showToast('コピーする時間枠を入力してください', 'info');
      return;
    }
    setDayBlocks(
      dayBlocks.map(b =>
        b.id === sourceBlockId
          ? b
          : {
              ...b,
              isAllDay: source.isAllDay,
              times: source.isAllDay
                ? b.times
                : validTimes.map(t => ({ id: generateId(), start: t.start, end: t.end })),
            }
      )
    );
    showToast('すべての候補日に同じ時間をコピーしました', 'success');
  };

  const removeDayBlock = (blockId: string) => {
    const block = dayBlocks.find(b => b.id === blockId);
    if (block) setDayMemory(prev => ({ ...prev, [block.date]: { isAllDay: block.isAllDay, times: block.times } }));
    setDayBlocks(dayBlocks.filter(b => b.id !== blockId));
  };

  const clearAllDayBlocks = () => {
    if (dayBlocks.length === 0) return;
    if (
      !confirm(
        '表示中の日程を一旦すべてクリアしますか？\n（※クリア後に同じ日時の枠を追加し直せば、既存の回答データは消えずに引き継がれます）'
      )
    ) {
      return;
    }
    setDayBlocks([]);
    setDayMemory({});
  };

  const updateDayBlockDate = (blockId: string, newDate: string) => {
    setDayBlocks(dayBlocks.map(b => (b.id === blockId ? { ...b, date: newDate } : b)).sort((a, b) => a.date.localeCompare(b.date)));
  };

  const toggleDayExpanded = (blockId: string) => {
    setDayBlocks(dayBlocks.map(b => (b.id === blockId ? { ...b, isExpanded: !b.isExpanded } : b)));
  };

  const toggleDayAllDay = (blockId: string, checked: boolean) => {
    setDayBlocks(dayBlocks.map(b => (b.id === blockId ? { ...b, isAllDay: checked } : b)));
  };

  const addTimeSlot = (blockId: string) => {
    setDayBlocks(
      dayBlocks.map(b => {
        if (b.id === blockId) {
          const lastTime = b.times[b.times.length - 1];
          let newStart = '19:00';
          let newEnd = '21:00';
          if (lastTime && lastTime.end) {
            newStart = lastTime.end;
            newEnd = shiftEndTimeByDuration(lastTime.start, lastTime.end, newStart, 120);
          }
          return { ...b, times: sortTimeSlotsChronologically([...b.times, { id: generateId(), start: newStart, end: newEnd }]) };
        }
        return b;
      })
    );
  };

  const removeTimeSlot = (blockId: string, timeId: string) => {
    setDayBlocks(dayBlocks.map(b => (b.id === blockId ? { ...b, times: b.times.filter(t => t.id !== timeId) } : b)));
  };

  const updateTimeSlot = (blockId: string, timeId: string, field: keyof TimeSlot, value: any) => {
    setDayBlocks(
      dayBlocks.map(b =>
        b.id === blockId
          ? {
              ...b,
              times:
                field === 'start' || field === 'end'
                  ? sortTimeSlotsChronologically(updateTimeSlotsWithCascade(b.times, timeId, field, value))
                  : b.times.map(t => (t.id === timeId ? { ...t, [field]: value } : t)),
            }
          : b
      )
    );
  };

  const toggleCalendarDate = (dateStr: string) => {
    const block = dayBlocks.find(b => b.date === dateStr);
    if (block) {
      setDayMemory(prev => ({ ...prev, [dateStr]: { isAllDay: block.isAllDay, times: block.times } }));
      setDayBlocks(dayBlocks.filter(b => b.date !== dateStr));
    } else {
      const newBlock = buildNewDayBlock(dateStr);
      setDayBlocks([...dayBlocks, newBlock].sort((a, b) => a.date.localeCompare(b.date)));
    }
  };

  const toggleDow = (val: number) => {
    setSelectedDows(prev => (prev.includes(val) ? prev.filter(d => d !== val) : [...prev, val]));
  };

  const toggleWeekdays = () => {
    const weekdays = [1, 2, 3, 4, 5];
    const allSelected = weekdays.every(d => selectedDows.includes(d)) && selectedDows.length === 5;
    setSelectedDows(allSelected ? [] : weekdays);
  };

  const toggleWeekends = () => {
    const weekends = [0, 6];
    const allSelected = weekends.every(d => selectedDows.includes(d)) && selectedDows.length === 2;
    setSelectedDows(allSelected ? [] : weekends);
  };

  const toggleEveryday = () => {
    if (selectedDows.length === 7) setSelectedDows([]);
    else setSelectedDows([0, 1, 2, 3, 4, 5, 6]);
  };

  const validateBulkInputs = (): boolean => {
    if (!bulkStartDate || !bulkEndDate || selectedDows.length === 0) {
      showToast('期間と曜日を指定してください', 'info');
      return false;
    }
    if (!bulkIsAllDay && (!bulkStart || !bulkEnd)) {
      showToast('時間を指定するか、終日を選択してください', 'info');
      return false;
    }
    if (!bulkIsAllDay && isInvalidTimeRange(bulkStart, bulkEnd)) {
      showToast('終了時刻は開始時刻より後（または深夜 00:00〜06:00）に設定してください', 'error');
      return false;
    }
    if (new Date(bulkStartDate) > new Date(bulkEndDate)) {
      showToast('終了日は開始日より後に設定してください', 'error');
      return false;
    }
    const interval = parseInt(bulkInterval, 10);
    if (!bulkIsAllDay && (!interval || interval <= 0)) {
      showToast('1枠の長さを設定してください', 'info');
      return false;
    }
    return true;
  };

  const requestGenerateBulkSlots = () => {
    if (!validateBulkInputs()) return;
    if (dayBlocks.length > 0) {
      setIsBulkConfirmOpen(true);
      return;
    }
    generateBulkSlots('replace');
  };

  const generateBulkSlots = (mode: 'append' | 'replace' = 'append') => {
    if (!validateBulkInputs()) return;
    setIsBulkConfirmOpen(false);

    const start = new Date(bulkStartDate);
    const end = new Date(bulkEndDate);
    const interval = parseInt(bulkInterval, 10);
    const newBlocks: DayBlock[] =
      mode === 'replace' ? [] : dayBlocks.map(b => ({ ...b, times: [...b.times] }));
    let addedCount = 0;

    const dedupeAndSort = (list: TimeSlot[]): TimeSlot[] => {
      const seen = new Set<string>();
      const unique: TimeSlot[] = [];
      for (const item of list) {
        const key = `${item.start}_${item.end}`;
        if (item.start && item.end && seen.has(key)) continue;
        if (item.start && item.end) seen.add(key);
        unique.push(item);
      }
      return sortTimeSlotsChronologically(unique);
    };

    const appendTimesToDate = (targetDateStr: string, timesToAdd: TimeSlot[]) => {
      if (timesToAdd.length === 0) return;
      const existingBlock = newBlocks.find(b => b.date === targetDateStr);
      if (existingBlock) {
        const validExistingTimes = existingBlock.times.filter(t => t.start && t.end);
        existingBlock.times = dedupeAndSort([...validExistingTimes, ...timesToAdd]);
        existingBlock.isAllDay = false;
      } else {
        const mem = mode === 'replace' ? undefined : dayMemory[targetDateStr];
        const baseTimes = mem ? mem.times.filter(t => t.start && t.end) : [];
        newBlocks.push({
          id: generateId(),
          date: targetDateStr,
          isAllDay: false,
          isExpanded: true,
          times: dedupeAndSort([...baseTimes, ...timesToAdd]),
        });
      }
      addedCount += timesToAdd.length;
    };

    let currentDate = start;
    while (currentDate <= end) {
      if (selectedDows.includes(currentDate.getDay())) {
        const dateStr = format(currentDate, 'yyyy-MM-dd');

        if (bulkIsAllDay) {
          const existingBlock = newBlocks.find(b => b.date === dateStr);
          if (existingBlock) {
            existingBlock.isAllDay = true;
          } else {
            newBlocks.push({
              id: generateId(),
              date: dateStr,
              isAllDay: true,
              isExpanded: true,
              times: [{ id: generateId(), start: '', end: '' }],
            });
          }
          addedCount++;
        } else {
          const groupedTimes = new Map<string, TimeSlot[]>();
          const dayStart = new Date(`${dateStr}T${bulkStart}`);
          let dayEnd = new Date(`${dateStr}T${bulkEnd}`);
          if (isOvernightTimeRange(bulkStart, bulkEnd)) {
            dayEnd = addDays(dayEnd, 1);
          }
          let currentSlot = dayStart;
          while (currentSlot < dayEnd) {
            const nextSlot = addMinutes(currentSlot, interval);
            if (nextSlot > dayEnd) break;
            const slotDateStr = format(currentSlot, 'yyyy-MM-dd');
            if (!groupedTimes.has(slotDateStr)) groupedTimes.set(slotDateStr, []);
            groupedTimes.get(slotDateStr)!.push({
              id: generateId(),
              start: format(currentSlot, 'HH:mm'),
              end: format(nextSlot, 'HH:mm'),
            });
            currentSlot = nextSlot;
          }
          groupedTimes.forEach((timesToAdd, slotDateStr) => appendTimesToDate(slotDateStr, timesToAdd));
        }
      }
      currentDate = addDays(currentDate, 1);
    }

    if (addedCount === 0) {
      showToast('条件に合う日がありませんでした', 'info');
      return;
    }
    newBlocks.sort((a, b) => a.date.localeCompare(b.date));
    if (mode === 'replace') {
      setDayMemory({});
    }
    setDayBlocks(newBlocks);
    setIsBulkOpen(false);
    showToast(mode === 'replace' ? '条件に合う日程枠に入れ替えました' : '条件に合う日程枠を追加しました', 'success');
  };

  const scrollToTop = () => {
    const scrollContainer = document.getElementById('app-scroll-container');
    if (scrollContainer) scrollContainer.scrollTo({ top: 0, behavior: 'smooth' });
    else window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const calendarDays = eachDayOfInterval({ start: startOfMonth(calendarMonth), end: endOfMonth(calendarMonth) });
  const firstDayOfWeek = calendarDays[0].getDay();
  const paddingDays = Array.from({ length: firstDayOfWeek }).map((_, i) => i);

  // 変更前との差分をリアルタイム計算（既存の逆転深夜枠も正規化キーで突き合わせて回答消失を防止）
  const diffSummary = useMemo(() => {
    const flatSlots: { startAt: string; endAt: string }[] = [];
    let invalidCount = 0;
    dayBlocks.forEach(block => {
      if (block.date) {
        if (block.isAllDay) {
          flatSlots.push({ startAt: `${block.date}T00:00`, endAt: `${block.date}T23:59` });
        } else {
          block.times.forEach(t => {
            if (t.start && t.end) {
              if (isInvalidTimeRange(t.start, t.end)) {
                invalidCount++;
              }
              flatSlots.push(buildSlotDateRange(block.date, t.start, t.end));
            }
          });
        }
      }
    });

    const oldKeys = oldSlots.map(s => getNormalizedSlotKey(s.start_at, s.end_at));
    const newSlotsFormatted = flatSlots.map(s => ({
      event_id: eventId,
      start_at: `${s.startAt}:00+00:00`,
      end_at: `${s.endAt}:00+00:00`,
    }));
    const newKeys = newSlotsFormatted.map(s => getNormalizedSlotKey(s.start_at, s.end_at));

    const toInsert = newSlotsFormatted.filter(
      s => !oldKeys.includes(getNormalizedSlotKey(s.start_at, s.end_at))
    );
    const toDeleteIds = oldSlots
      .filter(s => !newKeys.includes(getNormalizedSlotKey(s.start_at, s.end_at)))
      .map(s => s.id);
    const keptCount = oldSlots.length - toDeleteIds.length;
    const isInfoChanged = title !== initialTitle || description !== initialDescription;

    return {
      flatSlots,
      toInsert,
      toDeleteIds,
      addedCount: toInsert.length,
      removedCount: toDeleteIds.length,
      keptCount,
      invalidCount,
      isInfoChanged,
    };
  }, [dayBlocks, oldSlots, eventId, title, initialTitle, description, initialDescription]);

  const totalSlotsCount = diffSummary.flatSlots.length;
  const isReady = Boolean(title.trim()) && totalSlotsCount > 0 && diffSummary.invalidCount === 0;
  const hasSlotChanges = diffSummary.addedCount > 0 || diffSummary.removedCount > 0;

  // 安全な保存処理（変更分だけをDBに送る）
  const handleSave = async () => {
    if (diffSummary.invalidCount > 0) {
      showToast('開始時刻より終了時刻が前になっている枠があります', 'error');
      return;
    }
    if (!title.trim() || totalSlotsCount === 0) {
      showToast('イベント名と少なくとも1つの日程を入力してください', 'error');
      return;
    }
    setSaving(true);

    try {
      if (diffSummary.toDeleteIds.length > 0) {
        await supabase.from('slots').delete().in('id', diffSummary.toDeleteIds);
      }
      if (diffSummary.toInsert.length > 0) {
        await supabase.from('slots').insert(diffSummary.toInsert);
      }
      await supabase.from('events').update({ title: title.trim(), description }).eq('id', eventId);

      router.push(`/event/${eventId}`);
    } catch {
      showToast('保存中にエラーが発生しました', 'error');
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3 text-gray-500 dark:text-gray-400">
        <Loader2 size={34} className="animate-spin text-blue-600 dark:text-blue-400" />
        <p className="text-sm font-bold tracking-wide">読み込み中...</p>
      </div>
    );
  }

  if (notFound) {
    return <EventNotFoundCard />;
  }

  return (
    <div className="max-w-xl mx-auto px-4 space-y-5 pb-36 [overflow-anchor:none]">
      <ToastBanner toast={toast} />

      {/* 上部追従ナビゲーションバー */}
      <div className="sticky top-0 z-40 h-14 -mx-4 px-4 bg-white/95 dark:bg-[#0a0a0a]/95 backdrop-blur-md border-b border-gray-100 dark:border-gray-800/80 flex items-center justify-between">
        <button
          type="button"
          onClick={() => router.back()}
          className="inline-flex items-center gap-1.5 text-sm bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-200 px-3.5 py-2 rounded-lg font-bold hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors shadow-sm whitespace-nowrap"
        >
          <ArrowLeft size={16} /> 戻る
        </button>
        <h1 className="text-lg sm:text-xl font-extrabold text-gray-800 dark:text-gray-100 tracking-tight whitespace-nowrap">
          イベント編集
        </h1>
        <div className="w-16" />
      </div>

      {/* メイン編集カード（CreateEventTabとデザイン統一） */}
      <div className="bg-white dark:bg-gray-900 rounded-xl shadow-md px-4 sm:px-6 pb-6 relative">
        {/* 上部の青いアクセントバー（追従ヘッダー直下にSticky固定） */}
        <div className="sticky top-14 z-30 -mx-4 sm:-mx-6 bg-white dark:bg-[#0a0a0a]">
          <div className="h-3 bg-white dark:bg-gray-900 border-t-4 border-t-blue-500 dark:border-t-blue-500 rounded-t-xl" />
        </div>

        <div className="space-y-6 pt-3">
          {/* イベント名＆メモ */}
          <div className="space-y-4">
            <div>
              <label className="block text-base font-extrabold text-gray-800 dark:text-gray-100 mb-1.5">
                イベント名 <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={title}
                onChange={e => setTitle(e.target.value)}
                className="w-full p-2.5 border dark:border-gray-700 dark:bg-gray-800 dark:text-gray-100 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                placeholder="例: 新歓ごはん会 / ゼミ打ち合わせ"
              />
            </div>
            <div>
              <label className="block text-sm font-bold mb-1 dark:text-gray-300">メモ（任意）</label>
              <textarea
                value={description}
                onChange={e => setDescription(e.target.value)}
                className="w-full p-2 border dark:border-gray-700 dark:bg-gray-800 dark:text-gray-100 rounded focus:ring-2 focus:ring-blue-500 outline-none h-20 resize-none"
                placeholder="場所や持ち物、補足情報など"
              />
            </div>
          </div>

          {/* 一括追加（色味だけで上品に強調） */}
          <div className="bg-blue-50/70 dark:bg-blue-950/30 rounded-xl border border-blue-200/90 dark:border-blue-800/60 overflow-hidden transition-all">
            <button
              type="button"
              onClick={() => setIsBulkOpen(!isBulkOpen)}
              aria-expanded={isBulkOpen}
              className="w-full flex items-center justify-between gap-2 px-3.5 py-3 hover:bg-blue-100/50 dark:hover:bg-blue-950/50 transition-colors text-left"
            >
              <span className="text-sm font-extrabold text-blue-700 dark:text-blue-300 whitespace-nowrap">
                一括追加
              </span>
              <ChevronDown
                size={17}
                className={`text-blue-500 dark:text-blue-400 transition-transform duration-200 shrink-0 ${
                  isBulkOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {isBulkOpen && (
              <div className="p-3.5 sm:p-4 space-y-3.5 border-t border-blue-100 dark:border-blue-900/50 bg-white/85 dark:bg-gray-900/60">
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <div className="flex items-center gap-2 flex-1 min-w-0 bg-white dark:bg-gray-800 px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700">
                    <span className="text-[11px] font-bold text-gray-500 dark:text-gray-400 shrink-0 sm:hidden">開始</span>
                    <input
                      type="date"
                      value={bulkStartDate}
                      onChange={e => updateBulkStartDate(e.target.value)}
                      className="bg-transparent dark:text-gray-200 text-sm flex-1 min-w-0 outline-none"
                    />
                  </div>
                  <span className="text-gray-400 text-xs text-center hidden sm:inline shrink-0">〜</span>
                  <div className="flex items-center gap-2 flex-1 min-w-0 bg-white dark:bg-gray-800 px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700">
                    <span className="text-[11px] font-bold text-gray-500 dark:text-gray-400 shrink-0 sm:hidden">終了</span>
                    <input
                      type="date"
                      value={bulkEndDate}
                      onChange={e => setBulkEndDate(e.target.value)}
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
                        onClick={toggleWeekdays}
                        className={`px-2.5 py-1 rounded-full font-bold text-[11px] border transition-colors whitespace-nowrap ${
                          [1, 2, 3, 4, 5].every(d => selectedDows.includes(d)) && selectedDows.length === 5
                            ? 'bg-blue-600 text-white border-blue-600'
                            : 'bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700'
                        }`}
                      >
                        平日
                      </button>
                      <button
                        type="button"
                        onClick={toggleWeekends}
                        className={`px-2.5 py-1 rounded-full font-bold text-[11px] border transition-colors whitespace-nowrap ${
                          [0, 6].every(d => selectedDows.includes(d)) && selectedDows.length === 2
                            ? 'bg-blue-600 text-white border-blue-600'
                            : 'bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700'
                        }`}
                      >
                        土日
                      </button>
                      <button
                        type="button"
                        onClick={toggleEveryday}
                        className={`px-2.5 py-1 rounded-full font-bold text-[11px] border transition-colors whitespace-nowrap ${
                          selectedDows.length === 7
                            ? 'bg-blue-600 text-white border-blue-600'
                            : 'bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700'
                        }`}
                      >
                        毎日
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-7 gap-1.5">
                    {DOW_LABELS.map(dow => {
                      const selected = selectedDows.includes(dow.val);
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
                          onClick={() => toggleDow(dow.val)}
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
                {!bulkIsAllDay && (
                  <DurationPicker
                    totalMinutes={Number(bulkInterval) || 120}
                    onChange={m => updateBulkInterval(String(m))}
                  />
                )}

                {/* 終日ピル & 開始時刻 〜 終了時刻（枠の長さ刻みで選択） */}
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setBulkIsAllDay(!bulkIsAllDay)}
                      className={`inline-flex items-center gap-1.5 px-3 h-9 rounded-lg text-xs font-bold border transition whitespace-nowrap shrink-0 ${
                        bulkIsAllDay
                          ? 'bg-blue-600 text-white border-blue-600 dark:bg-blue-500/20 dark:text-blue-300 dark:border-blue-500/50'
                          : 'bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 border-gray-200 dark:border-gray-700 hover:border-blue-300 dark:hover:border-blue-500/60'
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
                        0:00 〜 23:59
                      </div>
                    ) : (
                      <div
                        className={`flex-1 min-w-0 flex items-center justify-between gap-1 bg-white dark:bg-gray-800 px-2.5 h-9 rounded-lg border ${
                          !useSteppedEndSelect && isInvalidTimeRange(bulkStart, bulkEnd)
                            ? 'border-red-300 dark:border-red-700'
                            : 'border-gray-200 dark:border-gray-700'
                        }`}
                      >
                        <input
                          type="time"
                          value={bulkStart}
                          onChange={e => updateBulkStart(e.target.value)}
                          className="bg-transparent dark:text-gray-200 text-sm font-semibold min-w-0 flex-1 outline-none text-center"
                        />
                        <span className="text-gray-400 text-xs shrink-0">〜</span>
                        {useSteppedEndSelect ? (
                          <select
                            aria-label="終了時刻"
                            value={bulkEnd}
                            onChange={e => setBulkEnd(e.target.value)}
                            className="bg-transparent dark:text-gray-200 text-xs sm:text-sm font-semibold min-w-0 flex-1 outline-none text-center cursor-pointer"
                          >
                            {bulkEndOptions.map(opt => (
                              <option key={opt.value} value={opt.value} className="bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-100">
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <>
                            {isOvernightTimeRange(bulkStart, bulkEnd) && (
                              <span className="text-[10px] font-bold text-blue-600 dark:text-blue-400 shrink-0 whitespace-nowrap">
                                {bulkEnd === '00:00' ? '24時' : '翌'}
                              </span>
                            )}
                            <input
                              type="time"
                              aria-label="終了時刻"
                              value={bulkEnd}
                              onChange={e => setBulkEnd(e.target.value)}
                              className="bg-transparent dark:text-gray-200 text-sm font-semibold min-w-0 flex-1 outline-none text-center"
                            />
                          </>
                        )}
                      </div>
                    )}
                  </div>
                  {!bulkIsAllDay && !useSteppedEndSelect && isInvalidTimeRange(bulkStart, bulkEnd) && (
                    <p className="text-[11px] font-bold text-red-600 dark:text-red-400 px-0.5">
                      ※終了時刻は開始時刻より後（または深夜 00:00〜06:00）にしてください
                    </p>
                  )}
                  {!bulkIsAllDay && isOvernightTimeRange(bulkStart, bulkEnd) && (
                    <p className="text-[11px] font-bold text-blue-700 dark:text-blue-300 px-0.5">
                      ※翌日 {bulkEnd === '00:00' ? '24:00' : bulkEnd} までの深夜枠として追加されます
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={requestGenerateBulkSlots}
                  className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold rounded-lg shadow-xs transition"
                >
                  条件に合う枠を一括追加
                </button>
              </div>
            )}
          </div>

          {/* Sticky見出し＋全クリアボタン */}
          <div>
            <div className="sticky top-[4.25rem] z-20 -mx-4 px-4 sm:-mx-6 sm:px-6 pt-1 pb-2.5 mb-4 bg-white dark:bg-gray-900 border-b border-b-gray-100 dark:border-b-gray-800 shadow-[0_2px_4px_-2px_rgba(0,0,0,0.06)] flex justify-between items-center gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <h2 className="font-bold text-base sm:text-lg dark:text-gray-100 whitespace-nowrap">日程候補</h2>
                <span className="text-xs font-medium text-gray-500 dark:text-gray-400 bg-gray-100 dark:bg-gray-800 px-2 py-0.5 rounded-full whitespace-nowrap">
                  {totalSlotsCount}枠
                </span>
              </div>
              {dayBlocks.length > 0 && (
                <button
                  type="button"
                  onClick={clearAllDayBlocks}
                  className="flex items-center gap-1 px-2.5 py-1 text-xs font-bold text-gray-500 dark:text-gray-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 border border-gray-200 dark:border-gray-700 hover:border-red-200 dark:hover:border-red-500/30 rounded-md transition whitespace-nowrap"
                >
                  <Trash2 size={13} />
                  <span>全クリア</span>
                </button>
              )}
            </div>

            {/* カレンダーから日付追加 */}
            <div className="mb-5">
              <button
                type="button"
                onClick={() => setShowCalendar(!showCalendar)}
                className={`w-full flex items-center justify-center gap-2 py-3 rounded-xl font-bold border transition-colors ${
                  showCalendar
                    ? 'bg-blue-50 dark:bg-blue-500/15 border-blue-300 dark:border-blue-500/50 text-blue-700 dark:text-blue-300'
                    : 'bg-white dark:bg-gray-900 border-blue-300 dark:border-blue-500/50 text-blue-600 dark:text-blue-400 hover:bg-blue-50/70 dark:hover:bg-blue-500/10'
                }`}
              >
                <CalendarIcon size={16} /> {showCalendar ? 'カレンダーを閉じる' : '日付を追加'}
              </button>

              {showCalendar && (
                <div className="mt-3 p-4 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-sm animate-fade-in">
                  <div className="flex justify-between items-center mb-4 px-2">
                    <button
                      type="button"
                      onClick={() => setCalendarMonth(subMonths(calendarMonth, 1))}
                      className="p-1 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-full dark:text-gray-200"
                    >
                      <ChevronLeft size={20} />
                    </button>
                    <span className="font-bold dark:text-gray-100">{format(calendarMonth, 'yyyy年 M月')}</span>
                    <button
                      type="button"
                      onClick={() => setCalendarMonth(addMonths(calendarMonth, 1))}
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
                    {paddingDays.map(d => (
                      <div key={`pad-${d}`} />
                    ))}
                    {calendarDays.map(d => {
                      const dateStr = format(d, 'yyyy-MM-dd');
                      const isSelected = dayBlocks.some(b => b.date === dateStr);
                      const isToday = isSameDay(d, new Date());
                      const holidayName = getJapaneseHolidayName(dateStr);
                      const dateColorClass = getDateTextColorClass(dateStr);
                      return (
                        <button
                          key={dateStr}
                          type="button"
                          title={holidayName || undefined}
                          onClick={() => toggleCalendarDate(dateStr)}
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

            {/* 日付ブロック一覧 */}
            <div className="space-y-3">
              {dayBlocks.map(block => {
                const dateColorClass = block.date ? getDateTextColorClass(block.date) : 'text-gray-800 dark:text-gray-100';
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
                          onClick={() => toggleDayExpanded(block.id)}
                          className="p-1 hover:bg-gray-200/60 dark:hover:bg-gray-700 rounded text-gray-400 dark:text-gray-500 shrink-0"
                        >
                          {block.isExpanded ? <ChevronDown size={17} /> : <ChevronRight size={17} />}
                        </button>
                      )}
                      <input
                        type="date"
                        value={block.date}
                        onChange={e => updateDayBlockDate(block.id, e.target.value)}
                        className={`w-auto max-w-[126px] sm:max-w-none min-w-0 font-bold text-sm sm:text-base bg-transparent border-none outline-none focus:ring-0 cursor-pointer shrink-0 ${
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
                        onClick={() => toggleDayAllDay(block.id, !block.isAllDay)}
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
                      {block.isAllDay && dayBlocks.length >= 2 && (
                        <button
                          type="button"
                          onClick={() => copyDayBlockToAll(block.id)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-bold text-gray-500 dark:text-gray-400 hover:text-blue-600 dark:hover:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-500/10 border border-gray-200 dark:border-gray-700 transition whitespace-nowrap"
                        >
                          <Copy size={11} />
                          <span>全日にコピー</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => removeDayBlock(block.id)}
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
                                    onChange={e => updateTimeSlot(block.id, time.id, 'start', e.target.value)}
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
                                    onChange={e => updateTimeSlot(block.id, time.id, 'end', e.target.value)}
                                    className="bg-transparent text-gray-800 dark:text-gray-100 text-sm font-semibold min-w-0 flex-1 outline-none text-center"
                                  />
                                </div>
                                <button
                                  type="button"
                                  onClick={() => removeTimeSlot(block.id, time.id)}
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
                          onClick={() => addTimeSlot(block.id)}
                          className="flex-1 py-2 text-xs sm:text-sm font-bold text-gray-600 dark:text-gray-300 bg-transparent hover:bg-gray-50 dark:hover:bg-gray-700/50 border border-dashed border-gray-300 dark:border-gray-600 rounded-lg transition-colors flex items-center justify-center gap-1"
                        >
                          <Plus size={14} /> 枠を追加
                        </button>
                        {dayBlocks.length >= 2 && hasValidTimes && (
                          <button
                            type="button"
                            onClick={() => copyDayBlockToAll(block.id)}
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

            {dayBlocks.length === 0 && (
              <div className="mt-4 text-center py-6 bg-gray-50 dark:bg-gray-800/70 rounded-xl border border-dashed border-gray-200 dark:border-gray-700 space-y-2.5">
                <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 font-bold">
                  候補日がありません
                </p>
                <button
                  type="button"
                  onClick={() => addDayBlock()}
                  className="px-4 py-2 bg-white dark:bg-gray-700 text-blue-600 dark:text-blue-300 text-xs sm:text-sm font-bold rounded-lg shadow-xs border border-gray-200 dark:border-gray-600 hover:bg-blue-50 dark:hover:bg-gray-600 transition"
                >
                  追加
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* トップへ戻るボタン */}
      <button
        type="button"
        onClick={scrollToTop}
        aria-hidden={!showScrollTop}
        tabIndex={showScrollTop ? 0 : -1}
        className={`fixed bottom-28 right-6 p-4 bg-blue-600 hover:bg-blue-700 text-white rounded-full shadow-lg transition-all duration-200 z-40 ${
          showScrollTop ? 'opacity-100 translate-y-0 pointer-events-auto' : 'opacity-0 translate-y-4 pointer-events-none'
        }`}
      >
        <ArrowUp size={24} />
      </button>

      {/* 下部固定の保存バー（セーフエリア対応 ＋ 変更差分プレビュー付き） */}
      <div className="fixed bottom-0 left-0 right-0 px-4 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] bg-white/95 dark:bg-gray-900/95 backdrop-blur-md border-t border-gray-200 dark:border-gray-700 shadow-[0_-4px_12px_rgba(0,0,0,0.12)] z-40">
        <div className="max-w-xl mx-auto space-y-2">
          {hasSlotChanges && (
            <div className="text-center text-[11px] sm:text-xs font-bold text-gray-600 dark:text-gray-300 bg-blue-50/80 dark:bg-blue-900/25 border border-blue-200/70 dark:border-blue-800/40 rounded-lg py-1.5 px-2.5">
              {diffSummary.addedCount > 0 && (
                <span className="text-green-700 dark:text-green-400">追加 +{diffSummary.addedCount}枠</span>
              )}
              {diffSummary.addedCount > 0 && diffSummary.removedCount > 0 && <span className="mx-1">/</span>}
              {diffSummary.removedCount > 0 && (
                <span className="text-red-600 dark:text-red-400">削除 -{diffSummary.removedCount}枠</span>
              )}
              <span className="text-gray-500 dark:text-gray-400 ml-1">
                （変更のない {diffSummary.keptCount}枠 の回答データは維持されます）
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={handleSave}
            disabled={saving || !isReady}
            className={`w-full py-3 px-6 font-bold text-base rounded-xl shadow-md transition-all flex items-center justify-center gap-2 ${
              isReady && !saving
                ? 'bg-blue-600 hover:bg-blue-700 text-white'
                : 'bg-gray-300 dark:bg-gray-700 text-gray-500 cursor-not-allowed'
            }`}
          >
            {saving && <Loader2 size={18} className="animate-spin" />}
            <span>{saving ? '保存中...' : '変更を保存'}</span>
          </button>
        </div>
      </div>

      {/* 既存枠があるときの一括追加方法選択モーダル */}
      {isBulkConfirmOpen && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4"
          onClick={() => setIsBulkConfirmOpen(false)}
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
                今の枠を残したまま追加しますか？それとも上書きして入れ替えますか？
              </p>
            </div>
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => generateBulkSlots('append')}
                className="w-full py-2.5 px-3 rounded-xl text-sm font-bold bg-blue-600 hover:bg-blue-700 text-white shadow-xs transition"
              >
                残して追加
              </button>
              <button
                type="button"
                onClick={() => generateBulkSlots('replace')}
                className="w-full py-2.5 px-3 rounded-xl text-sm font-bold bg-white dark:bg-gray-800 hover:bg-red-50 dark:hover:bg-red-500/10 text-red-600 dark:text-red-400 border border-gray-200 dark:border-gray-700 hover:border-red-200 dark:hover:border-red-500/30 transition"
              >
                上書きして入れ替え
              </button>
              <button
                type="button"
                onClick={() => setIsBulkConfirmOpen(false)}
                className="w-full py-2 px-3 rounded-xl text-xs font-bold text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 transition"
              >
                キャンセル
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
