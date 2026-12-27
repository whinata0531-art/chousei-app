'use client';

import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { addMinutes, format, addDays, startOfMonth, endOfMonth, eachDayOfInterval, subMonths, addMonths, isSameDay } from 'date-fns';
import {
  generateId,
  getOrCreateDeviceGuestId,
  copyTextToClipboard,
  buildSlotDateRange,
  isOvernightTimeRange,
  isInvalidTimeRange,
  shiftEndTimeByDuration,
  updateTimeSlotsWithCascade,
  buildBulkEndTimeOptions,
  pickClosestBulkEndTime,
  sortTimeSlotsChronologically,
} from '@/lib/utils';
import { useToast } from './useToast';
import { useRecentEvents } from './useRecentEvents';

export type HistoryItem = { title: string; slots: { startAt: string; endAt: string }[] };
export type RecentEvent = { id: string; title: string; lastAccessed: number };
export type TimeSlot = { id: string; start: string; end: string };
export type DayBlock = { id: string; date: string; isAllDay: boolean; isExpanded: boolean; times: TimeSlot[] };

export function useTopPageLogic() {
  const [serverError, setServerError] = useState<Error | null>(null);

  // 💡 ② ここに追加！スイッチがオンになったらドカンと爆発させる！💥
  if (serverError) {
    throw serverError;
  }

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  
  const [dayBlocks, setDayBlocks] = useState<DayBlock[]>([]);

  const [dayMemory, setDayMemory] = useState<Record<string, { isAllDay: boolean; times: TimeSlot[] }>>({});
  const [showCalendar, setShowCalendar] = useState(false);
  const [calendarMonth, setCalendarMonth] = useState(startOfMonth(new Date()));

  const [createdEventId, setCreatedEventId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [hostHistory, setHostHistory] = useState<HistoryItem[]>([]);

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

  const [deviceGuestId, setDeviceGuestId] = useState('');
  const [showScrollTop, setShowScrollTop] = useState(false);
  const { toast, showToast } = useToast('success');
  const {
    recentEvents,
    fetchRecentEvents: fetchRecentEventsBase,
    removeRecentEvent: removeRecentEventByGuest,
  } = useRecentEvents();

  const DOW_LABELS = [
    { label: '日', val: 0 }, { label: '月', val: 1 }, { label: '火', val: 2 },
    { label: '水', val: 3 }, { label: '木', val: 4 }, { label: '金', val: 5 }, { label: '土', val: 6 },
  ];

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('hostEventHistory');
      if (saved) setHostHistory(JSON.parse(saved));
      
      const currentGuestId = getOrCreateDeviceGuestId();
      setDeviceGuestId(currentGuestId);

      void fetchRecentEventsBase(currentGuestId, setServerError);

      const scrollContainer = document.getElementById('app-scroll-container');
      if (scrollContainer) scrollContainer.scrollTop = 0;

      const handleScroll = () => setShowScrollTop(prev => {
        const y = scrollContainer ? scrollContainer.scrollTop : window.scrollY;
        const next = y > 300;
        return prev !== next ? next : prev;
      });
      const target: HTMLElement | Window = scrollContainer || window;
      target.addEventListener('scroll', handleScroll, { passive: true });
      return () => target.removeEventListener('scroll', handleScroll);
    }
  }, []);

  const fetchRecentEvents = async (guestId: string) => {
    await fetchRecentEventsBase(guestId, setServerError);
  };

  const removeRecentEvent = async (e: React.MouseEvent, eventId: string) => {
    await removeRecentEventByGuest(e, eventId, deviceGuestId);
  };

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
    if (!confirm('追加した日程をすべてクリアしますか？')) return;
    setDayBlocks([]);
    setDayMemory({});
  };

  const updateDayBlockDate = (blockId: string, newDate: string) => {
    setDayBlocks(dayBlocks.map(b => b.id === blockId ? { ...b, date: newDate } : b).sort((a, b) => a.date.localeCompare(b.date)));
  };

  const toggleDayExpanded = (blockId: string) => {
    setDayBlocks(dayBlocks.map(b => b.id === blockId ? { ...b, isExpanded: !b.isExpanded } : b));
  };

  const toggleDayAllDay = (blockId: string, checked: boolean) => {
    setDayBlocks(dayBlocks.map(b => b.id === blockId ? { ...b, isAllDay: checked } : b));
  };

  const addTimeSlot = (blockId: string) => {
    setDayBlocks(dayBlocks.map(b => {
      if (b.id === blockId) {
        const lastTime = b.times[b.times.length - 1];
        let newStart = '19:00'; let newEnd = '21:00';
        if (lastTime && lastTime.end) {
          newStart = lastTime.end;
          newEnd = shiftEndTimeByDuration(lastTime.start, lastTime.end, newStart, 120);
        }
        return { ...b, times: sortTimeSlotsChronologically([...b.times, { id: generateId(), start: newStart, end: newEnd }]) };
      }
      return b;
    }));
  };

  const removeTimeSlot = (blockId: string, timeId: string) => {
    setDayBlocks(dayBlocks.map(b => b.id === blockId ? { ...b, times: b.times.filter(t => t.id !== timeId) } : b));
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
      const newBlocks = [...dayBlocks, newBlock];
      newBlocks.sort((a, b) => a.date.localeCompare(b.date));
      setDayBlocks(newBlocks);
    }
  };

  const loadFromHistory = (index: string) => {
    if (index === '') return;
    const item = hostHistory[Number(index)];
    if (item) {
      const grouped: Record<string, { isAllDay: boolean, times: TimeSlot[] }> = {};
      item.slots.forEach(s => {
        const date = s.startAt.split('T')[0];
        const start = s.startAt.split('T')[1].substring(0, 5);
        const end = s.endAt.split('T')[1].substring(0, 5);
        const isAllDay =
          s.startAt.split('T')[0] === s.endAt.split('T')[0] && start === '00:00' && end === '23:59';
        
        if (!grouped[date]) grouped[date] = { isAllDay: false, times: [] };
        if (isAllDay) grouped[date].isAllDay = true;
        else grouped[date].times.push({ id: generateId(), start, end });
      });

      const newBlocks = Object.keys(grouped).map(date => ({
        id: generateId(), date, isAllDay: grouped[date].isAllDay, isExpanded: true,
        times: grouped[date].times.length > 0 ? sortTimeSlotsChronologically(grouped[date].times) : [{ id: generateId(), start: '', end: '' }]
      }));
      newBlocks.sort((a, b) => a.date.localeCompare(b.date));
      setDayBlocks(newBlocks);
      showToast(`「${item.title}」の日程構成をコピーしました`, 'success');
    }
  };

  const toggleDow = (val: number) => { setSelectedDows(prev => prev.includes(val) ? prev.filter(d => d !== val) : [...prev, val]); };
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
  const toggleEveryday = () => { if (selectedDows.length === 7) setSelectedDows([]); else setSelectedDows([0, 1, 2, 3, 4, 5, 6]); };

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
          if (existingBlock) { existingBlock.isAllDay = true; }
          else { newBlocks.push({ id: generateId(), date: dateStr, isAllDay: true, isExpanded: true, times: [{ id: generateId(), start: '', end: '' }] }); }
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
    showToast(mode === 'replace' ? '条件に合う枠で作り直しました' : '条件に合う枠を追加しました', 'success');
  };

  const handleCreate = async (overrideTitle?: string) => {
    const effectiveTitle = (overrideTitle ?? title).trim();
    const urlParams = new URLSearchParams(window.location.search);
    const bandName = urlParams.get('band');
    const flatSlotsToSubmit: { startAt: string, endAt: string }[] = [];
    let hasInvalidSlot = false;
    
    dayBlocks.forEach(block => {
      if (block.isAllDay) {
        flatSlotsToSubmit.push({ startAt: `${block.date}T00:00`, endAt: `${block.date}T23:59` });
      } else {
        block.times.forEach(t => {
          if (t.start && t.end) {
            if (isInvalidTimeRange(t.start, t.end)) {
              hasInvalidSlot = true;
              return;
            }
            flatSlotsToSubmit.push(buildSlotDateRange(block.date, t.start, t.end));
          }
        });
      }
    });

    if (hasInvalidSlot) {
      showToast('開始時刻より終了時刻が前になっている枠があります。時刻を確認してください', 'error');
      return;
    }
    if (!effectiveTitle || flatSlotsToSubmit.length === 0) {
      showToast('タイトルと、少なくとも1つの有効な時間枠を入力してください', 'error');
      return;
    }
    setLoading(true);

    const { data: eventData, error: eventError } = await supabase
      .from('events')
      .insert([{ 
        title: effectiveTitle, 
        description, 
        host_id: deviceGuestId,
        band_name: bandName
     }])
     .select('id')
     .single();
     
      if (eventError || !eventData) {
        showToast('エラーが発生しました', 'error');
        setLoading(false);
        return;
      }

    const slotsToInsert = flatSlotsToSubmit.map(s => ({ event_id: eventData.id, start_at: `${s.startAt}:00+00:00`, end_at: `${s.endAt}:00+00:00` }));

    await supabase.from('slots').insert(slotsToInsert);
    const updatedHistory = [{ title: effectiveTitle, slots: flatSlotsToSubmit }, ...hostHistory.filter(h => h.title !== effectiveTitle)].slice(0, 5);
    localStorage.setItem('hostEventHistory', JSON.stringify(updatedHistory));
    setHostHistory(updatedHistory);

    await supabase.from('user_recent_events').upsert({ guest_id: deviceGuestId, event_id: eventData.id, event_title: effectiveTitle, accessed_at: Date.now() }, { onConflict: 'guest_id,event_id' });
    await fetchRecentEvents(deviceGuestId);

    setCreatedEventId(eventData.id);
    setLoading(false);
  };

  const handleShare = async (url: string) => {
    const isMobile = typeof navigator !== 'undefined' && /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
    if (isMobile && typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({ title: title || '日程調整', text: `${title} の日程調整をお願いします！`, url });
        return;
      } catch (error: any) {
        if (error?.name === 'AbortError') return;
      }
    }
    const ok = await copyTextToClipboard(url);
    showToast(ok ? '共有用の短縮URLをコピーしました' : 'URLのコピーに失敗しました', ok ? 'success' : 'error');
  };

  const scrollToTop = () => {
    const scrollContainer = document.getElementById('app-scroll-container');
    if (scrollContainer) scrollContainer.scrollTo({ top: 0, behavior: 'smooth' });
    else window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // UI描画用の計算値
  const calendarDays = eachDayOfInterval({ start: startOfMonth(calendarMonth), end: endOfMonth(calendarMonth) });
  const firstDayOfWeek = calendarDays[0].getDay();
  const paddingDays = Array.from({ length: firstDayOfWeek }).map((_, i) => i);
  const totalSlotsCount = dayBlocks.reduce((acc, block) => acc + (block.isAllDay ? 1 : block.times.filter(t => t.start && t.end).length), 0);

  return {
    title, setTitle, description, setDescription,
    dayBlocks, showCalendar, setShowCalendar, calendarMonth, setCalendarMonth,
    createdEventId, loading, hostHistory, recentEvents,
    isBulkOpen, setIsBulkOpen, isBulkConfirmOpen, setIsBulkConfirmOpen,
    bulkStartDate, setBulkStartDate, updateBulkStartDate, bulkEndDate, setBulkEndDate,
    selectedDows, bulkStart, setBulkStart, updateBulkStart, bulkEnd, setBulkEnd, bulkEndOptions,
    bulkInterval, setBulkInterval, updateBulkInterval,
    bulkIsAllDay, setBulkIsAllDay, showScrollTop, DOW_LABELS, toast, showToast,
    calendarDays, paddingDays, totalSlotsCount,
    removeRecentEvent, addDayBlock, removeDayBlock, clearAllDayBlocks, updateDayBlockDate,
    copyDayBlockToAll, toggleDayExpanded, toggleDayAllDay, addTimeSlot, removeTimeSlot, updateTimeSlot,
    toggleCalendarDate, loadFromHistory, toggleDow, toggleWeekdays, toggleWeekends, toggleEveryday,
    requestGenerateBulkSlots, generateBulkSlots,
    handleCreate, handleShare, scrollToTop,
  };
}