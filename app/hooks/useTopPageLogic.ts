'use client';

import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { addMinutes, format, addDays, startOfMonth, endOfMonth, eachDayOfInterval, subMonths, addMonths, isSameDay } from 'date-fns';
import {
  getFixedDate,
  generateId,
  copyTextToClipboard,
  buildSlotDateRange,
  isOvernightTimeRange,
  isInvalidTimeRange,
} from '@/lib/utils';

// 💡 型定義（一旦ここにまとめておくね！）
export type HistoryItem = { title: string; slots: { startAt: string; endAt: string }[] };
export type ConfirmedSchedule = { id: string; event_id: string; start_at: string; end_at: string; eventTitle: string };
export type RecentEvent = { id: string; title: string; lastAccessed: number };
export type TimeSlot = { id: string; start: string; end: string };
export type DayBlock = { id: string; date: string; isAllDay: boolean; isExpanded: boolean; times: TimeSlot[] };

export function useTopPageLogic() {
  const [activeTab, setActiveTab] = useState<'create' | 'my-schedule'>('create');
  
  // 💡 ① ここに追加！エラー強制発動用のスイッチ
  const [serverError, setServerError] = useState<Error | null>(null);

  // 💡 ② ここに追加！スイッチがオンになったらドカンと爆発させる！💥
  if (serverError) {
    throw serverError;
  }

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  
  const [dayBlocks, setDayBlocks] = useState<DayBlock[]>([
    { id: generateId(), date: format(new Date(), 'yyyy-MM-dd'), isAllDay: false, isExpanded: true, times: [{ id: generateId(), start: '', end: '' }] }
  ]);

  const [dayMemory, setDayMemory] = useState<Record<string, { isAllDay: boolean; times: TimeSlot[] }>>({});
  const [showCalendar, setShowCalendar] = useState(false);
  const [calendarMonth, setCalendarMonth] = useState(startOfMonth(new Date()));

  const [createdEventId, setCreatedEventId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [hostHistory, setHostHistory] = useState<HistoryItem[]>([]);

  const [mySchedules, setMySchedules] = useState<ConfirmedSchedule[]>([]);
  const [fetchingSchedules, setFetchingSchedules] = useState(false);
  const [recentEvents, setRecentEvents] = useState<RecentEvent[]>([]);

  const [isBulkOpen, setIsBulkOpen] = useState(false);

  const [bulkStartDate, setBulkStartDate] = useState('');
  const [bulkEndDate, setBulkEndDate] = useState('');
  const [selectedDows, setSelectedDows] = useState<number[]>([]);
  const [bulkStart, setBulkStart] = useState('12:00');
  const [bulkEnd, setBulkEnd] = useState('18:00');
  const [bulkInterval, setBulkInterval] = useState('120');
  const [bulkIsAllDay, setBulkIsAllDay] = useState(false); 

  const [deviceGuestId, setDeviceGuestId] = useState('');
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'info' | 'error' } | null>(null);

  const showToast = (message: string, type: 'success' | 'info' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast(prev => (prev?.message === message ? null : prev));
    }, 3200);
  };

  const DOW_LABELS = [
    { label: '日', val: 0 }, { label: '月', val: 1 }, { label: '火', val: 2 },
    { label: '水', val: 3 }, { label: '木', val: 4 }, { label: '金', val: 5 }, { label: '土', val: 6 },
  ];

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('hostEventHistory');
      if (saved) setHostHistory(JSON.parse(saved));
      
      let currentGuestId = localStorage.getItem('deviceGuestId');
      if (!currentGuestId) {
        currentGuestId = generateId();
        localStorage.setItem('deviceGuestId', currentGuestId);
      }
      setDeviceGuestId(currentGuestId);
      
      fetchRecentEvents(currentGuestId);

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
    // 💡 dataだけでなく、errorも受け取るようにする！
    const { data, error } = await supabase.from('user_recent_events').select('*').eq('guest_id', guestId).order('accessed_at', { ascending: false }).limit(10);
    
    // 💡 もしエラーだったら、さっきのスイッチをオンにする！
    if (error) {
      setServerError(new Error('履歴の取得に失敗しました: ' + error.message));
      return; // ここで処理ストップ
    }

    if (data) setRecentEvents(data.map((d: any) => ({ id: d.event_id, title: d.event_title, lastAccessed: d.accessed_at })));
  };

  const fetchMySchedules = async (guestId: string) => {
    setFetchingSchedules(true);
    // 💡 resDataだけでなく、resErrorも受け取る！
    const { data: resData, error: resError } = await supabase.from('responses').select('id, event_id').eq('guest_id', guestId);

    // 💡 もしエラーだったら、スイッチをオン！
    if (resError) {
      setServerError(new Error('スケジュールの取得に失敗しました: ' + resError.message));
      setFetchingSchedules(false);
      return;
    }
    
    if (!resData || resData.length === 0) { setFetchingSchedules(false); return; }

    const resIds = resData.map(r => r.id);
    const candidateEventIds = [...new Set(resData.map(r => r.event_id))];

    // まず回答済みイベントの中から「仮確定（is_confirmed = true）」の日程だけを取得する（1000件制限＆URL長制限の回避）
    const { data: confirmedSlotsData } = await supabase
      .from('slots')
      .select('*')
      .in('event_id', candidateEventIds)
      .eq('is_confirmed', true);
    if (!confirmedSlotsData || confirmedSlotsData.length === 0) { setFetchingSchedules(false); return; }

    const confirmedSlotIds = confirmedSlotsData.map(s => s.id);
    const { data: avails } = await supabase
      .from('availabilities')
      .select('slot_id, status')
      .in('response_id', resIds)
      .in('slot_id', confirmedSlotIds)
      .in('status', ['maru', 'sankaku']);
    if (!avails || avails.length === 0) { setFetchingSchedules(false); return; }

    const participatingSlotIds = new Set(avails.map(a => a.slot_id));
    const slotsData = confirmedSlotsData.filter(s => participatingSlotIds.has(s.id));
    if (slotsData.length === 0) { setFetchingSchedules(false); return; }

    const eventIds = [...new Set(slotsData.map(s => s.event_id))];
    const { data: eventsData } = await supabase.from('events').select('id, title').in('id', eventIds);

    const schedules = slotsData.map(slot => {
      const event = eventsData?.find(e => e.id === slot.event_id);
      return { ...slot, eventTitle: event?.title || '不明なイベント' };
    });

    schedules.sort((a, b) => getFixedDate(a.start_at).getTime() - getFixedDate(b.start_at).getTime());
    setMySchedules(schedules);
    setFetchingSchedules(false);
  };

  const removeRecentEvent = async (e: React.MouseEvent, eventId: string) => {
    e.preventDefault();
    if (!confirm('このイベントを履歴から削除しますか？')) return;
    await supabase.from('user_recent_events').delete().eq('guest_id', deviceGuestId).eq('event_id', eventId);
    setRecentEvents(prev => prev.filter(re => re.id !== eventId));
  };

  const addDayBlock = (dateStr: string = format(new Date(), 'yyyy-MM-dd')) => {
    const mem = dayMemory[dateStr];
    const newBlock: DayBlock = { 
      id: generateId(), date: dateStr, 
      isAllDay: mem ? mem.isAllDay : false, isExpanded: true, 
      times: mem ? mem.times : [{ id: generateId(), start: '', end: '' }] 
    };
    setDayBlocks([...dayBlocks, newBlock].sort((a, b) => a.date.localeCompare(b.date)));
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
        let newStart = '12:00'; let newEnd = '14:00';
        if (lastTime && lastTime.end) {
          newStart = lastTime.end;
          try { newEnd = format(addMinutes(new Date(`2000-01-01T${newStart}`), 120), 'HH:mm'); } catch (e) { newEnd = '23:59'; }
        }
        return { ...b, times: [...b.times, { id: generateId(), start: newStart, end: newEnd }] };
      }
      return b;
    }));
  };

  const removeTimeSlot = (blockId: string, timeId: string) => {
    setDayBlocks(dayBlocks.map(b => b.id === blockId ? { ...b, times: b.times.filter(t => t.id !== timeId) } : b));
  };

  const updateTimeSlot = (blockId: string, timeId: string, field: keyof TimeSlot, value: any) => {
    setDayBlocks(dayBlocks.map(b => b.id === blockId ? { ...b, times: b.times.map(t => t.id === timeId ? { ...t, [field]: value } : t) } : b));
  };

  const toggleCalendarDate = (dateStr: string) => {
    const block = dayBlocks.find(b => b.date === dateStr);
    if (block) {
      setDayMemory(prev => ({ ...prev, [dateStr]: { isAllDay: block.isAllDay, times: block.times } }));
      setDayBlocks(dayBlocks.filter(b => b.date !== dateStr));
    } else {
      const mem = dayMemory[dateStr];
      const newBlock: DayBlock = {
        id: generateId(), date: dateStr,
        isAllDay: mem ? mem.isAllDay : false, isExpanded: true,
        times: mem ? mem.times : [{ id: generateId(), start: '', end: '' }]
      };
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
        times: grouped[date].times.length > 0 ? grouped[date].times : [{ id: generateId(), start: '', end: '' }]
      }));
      newBlocks.sort((a, b) => a.date.localeCompare(b.date));
      setDayBlocks(newBlocks);
      showToast(`「${item.title}」の日程構成をコピーしました`, 'success');
    }
  };

  const toggleDow = (val: number) => { setSelectedDows(prev => prev.includes(val) ? prev.filter(d => d !== val) : [...prev, val]); };
  const toggleEveryday = () => { if (selectedDows.length === 7) setSelectedDows([]); else setSelectedDows([0, 1, 2, 3, 4, 5, 6]); };

  const generateBulkSlots = () => {
    if (!bulkStartDate || !bulkEndDate || selectedDows.length === 0) {
      showToast('期間と曜日を指定してください', 'info');
      return;
    }
    if (!bulkIsAllDay && (!bulkStart || !bulkEnd)) {
      showToast('時間を指定するか、終日にチェックを入れてください', 'info');
      return;
    }
    if (!bulkIsAllDay && isInvalidTimeRange(bulkStart, bulkEnd)) {
      showToast('終了時刻は開始時刻より後（または深夜 00:00〜06:00）に設定してください', 'error');
      return;
    }
    
    const start = new Date(bulkStartDate);
    const end = new Date(bulkEndDate);
    if (start > end) {
      showToast('終了日は開始日より後に設定してください', 'error');
      return;
    }

    const interval = parseInt(bulkInterval);
    const newBlocks: DayBlock[] = dayBlocks.map(b => ({ ...b, times: [...b.times] }));
    let addedCount = 0;

    const appendTimesToDate = (targetDateStr: string, timesToAdd: TimeSlot[]) => {
      if (timesToAdd.length === 0) return;
      const existingBlock = newBlocks.find(b => b.date === targetDateStr);
      if (existingBlock) {
        const validExistingTimes = existingBlock.times.filter(t => t.start && t.end);
        existingBlock.times = [...validExistingTimes, ...timesToAdd];
        existingBlock.isAllDay = false;
      } else {
        const mem = dayMemory[targetDateStr];
        const baseTimes = mem ? mem.times.filter(t => t.start && t.end) : [];
        newBlocks.push({
          id: generateId(),
          date: targetDateStr,
          isAllDay: false,
          isExpanded: true,
          times: [...baseTimes, ...timesToAdd],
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
    setDayBlocks(newBlocks.filter(b => b.date !== format(new Date(), 'yyyy-MM-dd') || b.times.some(t => t.start && t.end) || b.isAllDay));
    setIsBulkOpen(false);
  };

  const handleCreate = async () => {
    // 🚀 【追加】ボタンを押した瞬間に、現在のURLから直接バンド名を引っこ抜く！！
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
    if (!title || flatSlotsToSubmit.length === 0) {
      showToast('タイトルと、少なくとも1つの有効な時間枠を入力してください', 'error');
      return;
    }
    setLoading(true);

    // 💡 ③ insertの中に `band_name` を追加！！
    const { data: eventData, error: eventError } = await supabase
      .from('events')
      .insert([{ 
        title, 
        description, 
        host_id: deviceGuestId,
        band_name: bandName // 👈 ここに受け取ったバンド名を入れる！！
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
    const updatedHistory = [{ title, slots: flatSlotsToSubmit }, ...hostHistory.filter(h => h.title !== title)].slice(0, 5);
    localStorage.setItem('hostEventHistory', JSON.stringify(updatedHistory));
    setHostHistory(updatedHistory);

    await supabase.from('user_recent_events').upsert({ guest_id: deviceGuestId, event_id: eventData.id, event_title: title, accessed_at: Date.now() }, { onConflict: 'guest_id,event_id' });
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
    activeTab, setActiveTab, title, setTitle, description, setDescription,
    dayBlocks, showCalendar, setShowCalendar, calendarMonth, setCalendarMonth,
    createdEventId, loading, hostHistory, mySchedules, fetchingSchedules, recentEvents,
    isBulkOpen, setIsBulkOpen, bulkStartDate, setBulkStartDate, bulkEndDate, setBulkEndDate,
    selectedDows, bulkStart, setBulkStart, bulkEnd, setBulkEnd, bulkInterval, setBulkInterval,
    bulkIsAllDay, setBulkIsAllDay, showScrollTop, DOW_LABELS, toast, showToast,
    calendarDays, paddingDays, totalSlotsCount,
    removeRecentEvent, addDayBlock, removeDayBlock, clearAllDayBlocks, updateDayBlockDate,
    toggleDayExpanded, toggleDayAllDay, addTimeSlot, removeTimeSlot, updateTimeSlot,
    toggleCalendarDate, loadFromHistory, toggleDow, toggleEveryday, generateBulkSlots,
    handleCreate, handleShare, scrollToTop
  };
}