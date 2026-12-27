'use client';

import { useEffect, useState, useMemo, useRef } from 'react';
import { addDays, format } from 'date-fns';
import { supabase } from '../../lib/supabase';
import {
  fetchGoogleCalendarEvents,
  getValidGoogleToken,
  reconnectGoogleHere,
} from '../../lib/googleCalendar';
import { buildEventStats, type AvailabilityRow } from '../../lib/eventStats';
import {
  getFixedDate,
  getFixedEndDate,
  isOvernightTimeRange,
  getOrCreateDeviceGuestId,
  hasAnyRoutineSlot,
  syncRoutineToSupabase,
  parseRoutineFromSmartCopyRows,
} from '../../lib/utils';
import { useToast } from './useToast';
import { useRecentEvents } from './useRecentEvents';
import { Slot, Status, PastAvailability, AggregatedSlot, MatrixData, WeeklyRoutine } from '@/app/types';

export function useEventLogic(eventId: string) {
  const [activeTab, setActiveTab] = useState<'response' | 'result'>('response');
  const [event, setEvent] = useState<any>(null);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [loading, setLoading] = useState(true);

  const [serverError, setServerError] = useState<Error | null>(null);
  if (serverError) {
    throw serverError;
  }

  const [deviceGuestId, setDeviceGuestId] = useState('');
  const [guestName, setGuestName] = useState('');
  const [answers, setAnswers] = useState<Record<string, Status>>({});
  const [pastAvailabilities, setPastAvailabilities] = useState<Record<string, PastAvailability>>({});

  const [aggregated, setAggregated] = useState<AggregatedSlot[]>([]);
  const [matrix, setMatrix] = useState<MatrixData[]>([]);
  const [sortType, setSortType] = useState('time');
  const [hideBatsu, setHideBatsu] = useState(false);
  const [isSummaryOpen, setIsSummaryOpen] = useState(true);
  const [isShareSelectMode, setIsShareSelectMode] = useState(false);

  const [showScrollTop, setShowScrollTop] = useState(false);
  const [isGoogleLoggedIn, setIsGoogleLoggedIn] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [isShiftPromptOpen, setIsShiftPromptOpen] = useState(false);

  const { toast, setToast, showToast } = useToast('success');
  const {
    recentEvents,
    setRecentEvents,
    fetchRecentEvents,
    removeRecentEvent: removeRecentEventByGuest,
  } = useRecentEvents();

  const requestGenRef = useRef(0);

  const fetchStats = async (currentSlots: Slot[], expectedGen?: number) => {
    const { data: responses, error: resError } = await supabase
      .from('responses')
      .select('id, guest_id, guest_name')
      .eq('event_id', eventId)
      .order('created_at');

    if (expectedGen !== undefined && expectedGen !== requestGenRef.current) return;
    if (resError) {
      console.error('回答者の取得エラー:', resError);
      return;
    }

    if (!responses || responses.length === 0) {
      const { aggregated: emptyAgg, matrix: emptyMatrix } = buildEventStats(currentSlots, [], []);
      setAggregated(emptyAgg);
      setMatrix(emptyMatrix);
      return;
    }

    // Supabase の 1 リクエスト最大 1000 件制限に対応するためページネーションで必要カラムのみ全件取得
    const resIds = responses.map(r => r.id);
    const PAGE_SIZE = 1000;
    const allAvails: AvailabilityRow[] = [];
    let from = 0;

    while (true) {
      const { data: pageData, error } = await supabase
        .from('availabilities')
        .select('response_id, slot_id, status')
        .in('response_id', resIds)
        .order('response_id')
        .order('slot_id')
        .range(from, from + PAGE_SIZE - 1);

      if (expectedGen !== undefined && expectedGen !== requestGenRef.current) return;
      if (error) {
        console.error('回答データの取得エラー:', error);
        break;
      }
      if (!pageData || pageData.length === 0) break;

      for (let i = 0; i < pageData.length; i++) {
        allAvails.push(pageData[i] as AvailabilityRow);
      }
      if (pageData.length < PAGE_SIZE) break;
      from += PAGE_SIZE;
    }

    if (expectedGen !== undefined && expectedGen !== requestGenRef.current) return;
    const { aggregated: stats, matrix: matrixData } = buildEventStats(currentSlots, responses, allAvails);
    setAggregated(stats);
    setMatrix(matrixData);
  };

  const fetchSmartCopiesInBackground = async (guestId: string, nowMs: number, expectedGen: number) => {
    const todayDateStr = format(new Date(), 'yyyy-MM-dd');
    const allCopies: any[] = [];
    let copyFrom = 0;

    while (true) {
      const { data: copyPage, error: copyErr } = await supabase
        .from('user_smart_copies')
        .select('time_key, status, updated_at')
        .eq('guest_id', guestId)
        .or(`time_key.like.ROUTINE::%,time_key.gte.${todayDateStr}`)
        .order('time_key')
        .range(copyFrom, copyFrom + 999);

      if (expectedGen !== requestGenRef.current) return;
      if (copyErr || !copyPage || copyPage.length === 0) break;
      allCopies.push(...copyPage);
      if (copyPage.length < 1000) break;
      copyFrom += 1000;
    }

    // 固定シフト（ROUTINE::*）の自動バックアップ＆自動復元
    const routineRows = allCopies.filter(
      (c: any) => typeof c.time_key === 'string' && c.time_key.startsWith('ROUTINE::')
    );
    const remoteRoutine = routineRows.length > 0 ? parseRoutineFromSmartCopyRows(routineRows) : null;
    let localRoutine: any = null;
    const savedRoutineStr = localStorage.getItem('weeklyRoutine');
    if (savedRoutineStr) {
      try {
        const parsedRoutine = JSON.parse(savedRoutineStr);
        if (typeof parsedRoutine[0] !== 'string') localRoutine = parsedRoutine;
      } catch {}
    }

    if (hasAnyRoutineSlot(localRoutine)) {
      if (!remoteRoutine) {
        void syncRoutineToSupabase(supabase, guestId, localRoutine);
      }
    } else if (remoteRoutine && hasAnyRoutineSlot(remoteRoutine)) {
      localStorage.setItem('weeklyRoutine', JSON.stringify(remoteRoutine));
    }

    // 現在時刻以降に終了する予定のみをスマートコピー対象として保持
    const parsed: Record<string, PastAvailability> = {};
    for (let i = 0; i < allCopies.length; i++) {
      const c = allCopies[i];
      if (typeof c.time_key !== 'string' || c.time_key.startsWith('ROUTINE::')) continue;
      const parts = c.time_key.split('_');
      if (parts.length >= 2 && getFixedEndDate(parts[0], parts[1]).getTime() >= nowMs) {
        parsed[c.time_key] = { status: c.status as Status, updated: c.updated_at };
      }
    }
    if (expectedGen === requestGenRef.current) {
      setPastAvailabilities(parsed);
    }
  };

  // 第1段階：必須データのみ Promise.all で並列取得して即画面表示
  // 第2段階：履歴保存・スマートコピー・集計は裏で並列実行
  const fetchAll = async () => {
    const gen = ++requestGenRef.current;
    setLoading(true);
    setEvent(null);

    const currentGuestId = getOrCreateDeviceGuestId();
    setDeviceGuestId(currentGuestId);

    const [
      { data: { session } },
      { data: eData, error: eError },
      { data: sData, error: sError },
      { data: existingResponses },
    ] = await Promise.all([
      supabase.auth.getSession(),
      supabase.from('events').select('*').eq('id', eventId).maybeSingle(),
      supabase
        .from('slots')
        .select('id, start_at, end_at, is_confirmed')
        .eq('event_id', eventId)
        .order('start_at'),
      supabase
        .from('responses')
        .select('id, guest_name')
        .eq('event_id', eventId)
        .eq('guest_id', currentGuestId)
        .order('updated_at', { ascending: false })
        .limit(1),
    ]);

    if (gen !== requestGenRef.current) return;

    if (session?.provider_token) {
      localStorage.setItem('google_provider_token', session.provider_token);
    }
    if (session?.provider_refresh_token) {
      localStorage.setItem('google_refresh_token', session.provider_refresh_token);
    }
    if (session?.user) setIsGoogleLoggedIn(true);

    // UUID形式不正(22P02)や該当なし(PGRST116 / null)は「不存在」として扱う
    if (eError) {
      if (eError.code === '22P02' || eError.code === 'PGRST116') {
        setEvent(null);
        setLoading(false);
        return;
      }
      setServerError(new Error('イベント情報の取得に失敗しました: ' + eError.message));
      return;
    }

    if (!eData) {
      setEvent(null);
      setLoading(false);
      return;
    }

    if (sError) {
      setServerError(new Error('日程データの取得に失敗しました: ' + sError.message));
      return;
    }

    setEvent(eData);

    const safeSlots = (sData || []) as Slot[];
    setSlots(safeSlots);

    const nowMs = Date.now();
    const initialAnswers: Record<string, Status> = {};
    safeSlots.forEach(s => {
      initialAnswers[s.id] = getFixedEndDate(s.start_at, s.end_at).getTime() < nowMs ? 'batsu' : 'maru';
    });

    const existingResponse = existingResponses?.[0];
    if (existingResponse) {
      setGuestName(existingResponse.guest_name);
      const { data: aData } = await supabase
        .from('availabilities')
        .select('slot_id, status')
        .eq('response_id', existingResponse.id)
        .limit(1000);
      if (gen !== requestGenRef.current) return;
      const loadedAnswers = { ...initialAnswers };
      if (aData) {
        aData.forEach(a => {
          loadedAnswers[a.slot_id] = a.status as Status;
        });
      }
      setAnswers(loadedAnswers);
    } else {
      const savedName = localStorage.getItem('lastGuestName');
      if (savedName) setGuestName(savedName);
      setAnswers(initialAnswers);
    }

    // 必須データが揃った時点で即座に画面を表示する
    setLoading(false);

    // 履歴保存・スマートコピー・集計は裏で並列実行（初期表示をブロックしない）
    void Promise.all([
      (async () => {
        await supabase
          .from('user_recent_events')
          .upsert(
            {
              guest_id: currentGuestId,
              event_id: eventId,
              event_title: eData.title,
              accessed_at: Date.now(),
            },
            { onConflict: 'guest_id,event_id' }
          );
        if (gen === requestGenRef.current) {
          await fetchRecentEvents(currentGuestId);
        }
      })(),
      fetchSmartCopiesInBackground(currentGuestId, nowMs, gen),
      fetchStats(safeSlots, gen),
    ]);
  };

  useEffect(() => {
    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.provider_token) {
        localStorage.setItem('google_provider_token', session.provider_token);
      }
      if (session?.provider_refresh_token) {
        localStorage.setItem('google_refresh_token', session.provider_refresh_token);
      }
    });

    void fetchAll();

    const scrollContainer = document.getElementById('app-scroll-container');
    if (scrollContainer) scrollContainer.scrollTop = 0;

    const handleScroll = () =>
      setShowScrollTop(prev => {
        const y = scrollContainer ? scrollContainer.scrollTop : window.scrollY;
        const next = y > 300;
        return prev !== next ? next : prev;
      });
    const target: HTMLElement | Window = scrollContainer || window;
    target.addEventListener('scroll', handleScroll, { passive: true });

    return () => {
      target.removeEventListener('scroll', handleScroll);
      authListener?.subscription?.unsubscribe();
    };
  }, [eventId]);

  const removeRecentEvent = async (e: React.MouseEvent, targetEventId: string) => {
    await removeRecentEventByGuest(e, targetEventId, deviceGuestId);
  };

  const applyWeeklyRoutine = () => {
    const savedRoutine = localStorage.getItem('weeklyRoutine');
    if (!savedRoutine) {
      setIsShiftPromptOpen(true);
      return;
    }
    const routine: WeeklyRoutine = JSON.parse(savedRoutine);
    const hasAnySlot = Object.values(routine).some(arr => Array.isArray(arr) && arr.length > 0);
    if (!hasAnySlot) {
      setIsShiftPromptOpen(true);
      return;
    }
    const newAnswers = { ...answers };
    const nowMs = Date.now();
    let appliedCount = 0;

    slots.forEach(slot => {
      const slotDate = getFixedDate(slot.start_at);
      const sStart = slotDate.getTime();
      const sEnd = getFixedEndDate(slot.start_at, slot.end_at).getTime();

      if (sEnd < nowMs) {
        newAnswers[slot.id] = 'batsu';
        return;
      }

      const dow = slotDate.getDay();
      const prevDow = (dow + 6) % 7;
      const rSlots = routine[dow] || [];
      const prevNightSlots = (routine[prevDow] || []).filter(
        rs => !rs.isAllDay && isOvernightTimeRange(rs.start, rs.end)
      );
      if (rSlots.length === 0 && prevNightSlots.length === 0) return;

      const baseDateStr = slot.start_at.substring(0, 10);
      const prevDateStr = format(addDays(new Date(`${baseDateStr}T00:00:00`), -1), 'yyyy-MM-dd');

      const overlaps: { start: number; end: number; status: Status }[] = [];

      rSlots.forEach(rs => {
        const pStart = rs.isAllDay
          ? new Date(`${baseDateStr}T00:00:00`).getTime()
          : new Date(`${baseDateStr}T${rs.start}:00`).getTime();
        let pEnd = rs.isAllDay
          ? new Date(`${baseDateStr}T00:00:00`).getTime() + 86400000
          : new Date(`${baseDateStr}T${rs.end}:00`).getTime();
        if (!rs.isAllDay && isOvernightTimeRange(rs.start, rs.end)) {
          pEnd += 86400000;
        }
        if (pEnd > pStart && Math.max(sStart, pStart) < Math.min(sEnd, pEnd)) {
          overlaps.push({ start: pStart, end: pEnd, status: rs.status });
        }
      });

      // 前日からの深夜シフト（例：金曜 22:00〜翌02:00）が土曜 00:00〜02:00 の枠に重なる場合も判定
      prevNightSlots.forEach(rs => {
        const pStart = new Date(`${prevDateStr}T${rs.start}:00`).getTime();
        const pEnd = new Date(`${baseDateStr}T${rs.end}:00`).getTime();
        if (pEnd > pStart && Math.max(sStart, pStart) < Math.min(sEnd, pEnd)) {
          overlaps.push({ start: pStart, end: pEnd, status: rs.status });
        }
      });

      if (overlaps.length > 0) {
        let hasBatsu = false;
        let hasSankaku = false;
        let allCovered = true;
        let anyCovered = false;
        for (let t = sStart; t < sEnd; t += 60000) {
          const coveringPast = overlaps.find(o => o.start <= t && t < o.end);
          if (coveringPast) {
            anyCovered = true;
            if (coveringPast.status === 'batsu') hasBatsu = true;
            if (coveringPast.status === 'sankaku') hasSankaku = true;
          } else {
            allCovered = false;
          }
        }
        if (anyCovered) {
          if (hasBatsu) {
            newAnswers[slot.id] = 'batsu';
            appliedCount++;
          } else if (hasSankaku) {
            newAnswers[slot.id] = 'sankaku';
            appliedCount++;
          } else if (allCovered) {
            newAnswers[slot.id] = 'maru';
            appliedCount++;
          }
        }
      }
    });

    if (appliedCount === 0) showToast('候補日程に合致するシフト設定がありませんでした', 'info');
    else {
      setAnswers(newAnswers);
      showToast(`設定したシフトを ${appliedCount} 件の日程に反映しました`, 'success');
    }
  };

  const applySmartCopy = () => {
    const newAnswers = { ...answers };
    const nowMs = Date.now();
    let appliedCount = 0;

    slots.forEach(slot => {
      const sStart = getFixedDate(slot.start_at).getTime();
      const sEnd = getFixedEndDate(slot.start_at, slot.end_at).getTime();

      if (sEnd < nowMs) {
        newAnswers[slot.id] = 'batsu';
        return;
      }

      const overlaps: { start: number; end: number; status: Status; updated: number }[] = [];
      Object.entries(pastAvailabilities).forEach(([key, past]) => {
        const [pStartStr, pEndStr] = key.split('_');
        const pStart = getFixedDate(pStartStr).getTime();
        const pEnd = getFixedEndDate(pStartStr, pEndStr).getTime();
        if (Math.max(sStart, pStart) < Math.min(sEnd, pEnd)) {
          overlaps.push({ start: pStart, end: pEnd, status: past.status, updated: past.updated });
        }
      });

      if (overlaps.length > 0) {
        overlaps.sort((a, b) => b.updated - a.updated);
        let hasBatsu = false;
        let hasSankaku = false;
        let allCovered = true;
        let anyCovered = false;
        for (let t = sStart; t < sEnd; t += 60000) {
          const coveringPast = overlaps.find(o => o.start <= t && t < o.end);
          if (coveringPast) {
            anyCovered = true;
            if (coveringPast.status === 'batsu') hasBatsu = true;
            if (coveringPast.status === 'sankaku') hasSankaku = true;
          } else {
            allCovered = false;
          }
        }
        if (anyCovered) {
          if (hasBatsu) {
            newAnswers[slot.id] = 'batsu';
            appliedCount++;
          } else if (hasSankaku) {
            newAnswers[slot.id] = 'sankaku';
            appliedCount++;
          } else if (allCovered) {
            newAnswers[slot.id] = 'maru';
            appliedCount++;
          }
        }
      }
    });

    setAnswers(newAnswers);
    showToast(`過去の予定から ${appliedCount} 件の回答を反映しました`, 'success');
  };

  const applyGoogleCalendar = async () => {
    const providerToken = await getValidGoogleToken(supabase);

    if (!providerToken) {
      showToast('Googleカレンダーの連携を更新します...', 'info');
      await reconnectGoogleHere(supabase);
      return;
    }
    if (slots.length === 0) return;
    setSubmitting(true);

    try {
      const startDates = slots.map(s => getFixedDate(s.start_at).getTime());
      const endDates = slots.map(s => getFixedEndDate(s.start_at, s.end_at).getTime());
      const minDate = new Date(Math.min(...startDates)).toISOString();
      const maxDate = new Date(Math.max(...endDates)).toISOString();

      const gEvents = await fetchGoogleCalendarEvents(providerToken, minDate, maxDate);

      if (gEvents.length === 0) {
        setSubmitting(false);
        return showToast('カレンダーの予定と被っている時間はありませんでした', 'info');
      }

      let appliedCount = 0;
      const newAnswers = { ...answers };

      slots.forEach(slot => {
        const sStart = getFixedDate(slot.start_at).getTime();
        const sEnd = getFixedEndDate(slot.start_at, slot.end_at).getTime();
        const hasConflict = gEvents.some((ge: any) => {
          const gStart = new Date(ge.start).getTime();
          const gEnd = new Date(ge.end).getTime();
          return Math.max(sStart, gStart) < Math.min(sEnd, gEnd);
        });

        if (hasConflict) {
          newAnswers[slot.id] = 'batsu';
          appliedCount++;
        }
      });

      if (appliedCount > 0) {
        setAnswers(newAnswers);
        showToast(`予定が被っている ${appliedCount} 枠を自動で「×」にしました`, 'success');
      } else {
        showToast('候補日程とGoogleカレンダーの予定は被っていませんでした', 'info');
      }
    } catch {
      showToast('カレンダーの同期中にエラーが発生しました', 'error');
    }
    setSubmitting(false);
  };

  const handleSubmit = async () => {
    if (!guestName) return showToast('お名前を入力してください！', 'error');
    setSubmitting(true);

    const [{ data: { session } }, { data: existingUsers }] = await Promise.all([
      supabase.auth.getSession(),
      supabase
        .from('responses')
        .select('id, guest_id')
        .eq('event_id', eventId)
        .eq('guest_name', guestName)
        .order('updated_at', { ascending: false })
        .limit(1),
    ]);
    const userEmail = session?.user?.email || null;
    const existingUser = existingUsers?.[0];

    const previousGuestId = deviceGuestId;
    const targetGuestId = existingUser ? existingUser.guest_id : deviceGuestId;

    if (existingUser && existingUser.guest_id !== previousGuestId) {
      localStorage.setItem('deviceGuestId', existingUser.guest_id);
      setDeviceGuestId(existingUser.guest_id);
    }

    const { data: resData, error } = await supabase
      .from('responses')
      .upsert(
        {
          event_id: eventId,
          guest_id: targetGuestId,
          guest_name: guestName,
          email: userEmail,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'event_id,guest_id' }
      )
      .select('id')
      .single();

    if (error || !resData) {
      showToast('保存に失敗しました', 'error');
      setSubmitting(false);
      return;
    }

    if (existingUser && existingUser.guest_id !== previousGuestId) {
      if (event && event.host_id === previousGuestId) {
        await supabase.from('events').update({ host_id: existingUser.guest_id }).eq('id', eventId);
        setEvent({ ...event, host_id: existingUser.guest_id });
      }

      const { data: mergedRoutineRows } = await supabase
        .from('user_smart_copies')
        .select('time_key, status')
        .eq('guest_id', existingUser.guest_id)
        .like('time_key', 'ROUTINE::%');
      const mergedRemoteRoutine =
        mergedRoutineRows && mergedRoutineRows.length > 0
          ? parseRoutineFromSmartCopyRows(mergedRoutineRows)
          : null;
      const savedRoutineStr = localStorage.getItem('weeklyRoutine');
      let currentLocalRoutine: any = null;
      if (savedRoutineStr) {
        try {
          currentLocalRoutine = JSON.parse(savedRoutineStr);
        } catch {}
      }
      if (!hasAnyRoutineSlot(currentLocalRoutine) && mergedRemoteRoutine && hasAnyRoutineSlot(mergedRemoteRoutine)) {
        localStorage.setItem('weeklyRoutine', JSON.stringify(mergedRemoteRoutine));
      } else if (hasAnyRoutineSlot(currentLocalRoutine) && !mergedRemoteRoutine) {
        void syncRoutineToSupabase(supabase, existingUser.guest_id, currentLocalRoutine);
      }
    }

    await supabase.from('availabilities').delete().eq('response_id', resData.id);
    const avails = Object.entries(answers).map(([slotId, status]) => ({
      response_id: resData.id,
      slot_id: slotId,
      status,
    }));
    await supabase.from('availabilities').insert(avails);

    // スマートコピー保存と古い不要データの整理は裏で実行し、送信後の画面切替を待たせない
    const now = Date.now();
    const todayDateStr = format(new Date(), 'yyyy-MM-dd');
    const copyUpserts = slots
      .filter(slot => getFixedEndDate(slot.start_at, slot.end_at).getTime() >= now)
      .map(slot => ({
        guest_id: targetGuestId,
        time_key: `${slot.start_at}_${slot.end_at}`,
        status: answers[slot.id],
        updated_at: now,
      }));
    void Promise.all([
      copyUpserts.length > 0
        ? supabase.from('user_smart_copies').upsert(copyUpserts, { onConflict: 'guest_id,time_key' })
        : Promise.resolve(),
      supabase
        .from('user_smart_copies')
        .delete()
        .eq('guest_id', targetGuestId)
        .lt('time_key', todayDateStr)
        .not('time_key', 'like', 'ROUTINE::%'),
    ]).catch(err => console.error('スマートコピー更新エラー:', err));

    localStorage.setItem('lastGuestName', guestName);
    await fetchStats(slots);
    setSubmitting(false);
    setActiveTab('result');
    scrollToTop();
    showToast('回答を保存しました', 'success');
  };

  const scrollToTop = () => {
    const scrollContainer = document.getElementById('app-scroll-container');
    if (scrollContainer) scrollContainer.scrollTo({ top: 0, behavior: 'smooth' });
    else window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const sortedAndFilteredSlots = useMemo(() => {
    let result = [...aggregated];
    if (hideBatsu) result = result.filter(s => s.batsu === 0);
    result.sort((a, b) => {
      if (sortType === 'time') return getFixedDate(a.start_at).getTime() - getFixedDate(b.start_at).getTime();
      if (sortType === 'maru') {
        if (b.maru !== a.maru) return b.maru - a.maru;
        if (b.sankaku !== a.sankaku) return b.sankaku - a.sankaku;
        return getFixedDate(a.start_at).getTime() - getFixedDate(b.start_at).getTime();
      }
      if (sortType === 'batsu') {
        if (a.batsu !== b.batsu) return a.batsu - b.batsu;
        if (b.maru !== a.maru) return b.maru - a.maru;
        return getFixedDate(a.start_at).getTime() - getFixedDate(b.start_at).getTime();
      }
      return 0;
    });
    return result;
  }, [aggregated, hideBatsu, sortType]);

  const validAggregated = aggregated.filter(s => s.total > 0);
  const maxMaru = validAggregated.length > 0 ? Math.max(...validAggregated.map(s => s.maru)) : 0;

  const getSlotTier = (slot: AggregatedSlot) => {
    if (slot.total === 0) return 0;
    if (slot.batsu === 0 && slot.maru > 0 && slot.maru === maxMaru) return 1;
    if (slot.batsu === 0) return 2;
    return 0;
  };

  const confirmedSlots = slots.filter(s => s.is_confirmed);
  const isEventConfirmed = confirmedSlots.length > 0;
  const isHost = event ? event.host_id === deviceGuestId : false;

  return {
    activeTab, setActiveTab, event, setEvent, slots, loading, submitting,
    isShiftPromptOpen, setIsShiftPromptOpen,
    toast, setToast, showToast,
    deviceGuestId, guestName, setGuestName, answers, setAnswers,
    pastAvailabilities, aggregated, matrix, sortType, setSortType,
    hideBatsu, setHideBatsu, isSummaryOpen, setIsSummaryOpen,
    isShareSelectMode, setIsShareSelectMode,
    recentEvents, setRecentEvents,
    showScrollTop, isGoogleLoggedIn,
    removeRecentEvent, fetchStats,
    applyWeeklyRoutine, applySmartCopy, applyGoogleCalendar,
    handleSubmit, scrollToTop,
    sortedAndFilteredSlots, maxMaru, getSlotTier, confirmedSlots,
    isEventConfirmed, isHost,
  };
}
