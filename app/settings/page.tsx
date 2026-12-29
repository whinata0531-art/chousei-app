'use client';

import { useState, useEffect, useMemo, useRef } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { supabase } from '../../lib/supabase';
import {
  generateId,
  getOrCreateDeviceGuestId,
  hasAnyRoutineSlot,
  syncRoutineToSupabase,
  parseRoutineFromSmartCopyRows,
  isInvalidTimeRange,
  shiftEndTimeByDuration,
  updateTimeSlotsWithCascade,
  sortTimeSlotsChronologically,
} from '../../lib/utils';
import type { RoutineSlot, Status, WeeklyRoutine } from '../types';
import ToastBanner from '../components/ToastBanner';
import { useToast } from '../hooks/useToast';
import GoogleCalendarSection from './components/GoogleCalendarSection';
import FixedShiftSection, { DOW_LABELS } from './components/FixedShiftSection';

const EMPTY_ROUTINE: WeeklyRoutine = { 0: [], 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] };

const hasNonBatsuSlot = (r: WeeklyRoutine | null): boolean => {
  if (!r || typeof r !== 'object') return false;
  return Object.values(r).some(
    arr => Array.isArray(arr) && arr.some(s => s.status === 'maru' || s.status === 'sankaku')
  );
};

export default function SettingsPage() {
  const router = useRouter();
  const [deviceGuestId, setDeviceGuestId] = useState('');
  const [user, setUser] = useState<any>(null);
  const mergedUserIdRef = useRef<string | null>(null);

  const [routine, setRoutine] = useState<WeeklyRoutine>(EMPTY_ROUTINE);
  const [savedRoutine, setSavedRoutine] = useState<WeeklyRoutine>(EMPTY_ROUTINE);
  const [routineMemory, setRoutineMemory] = useState<Record<number, RoutineSlot[]>>({});
  const [isDetailedMode, setIsDetailedMode] = useState(false);
  const [isShiftOpen, setIsShiftOpen] = useState(false);
  const [isBulkOpen, setIsBulkOpen] = useState(false);
  const { toast, showToast } = useToast('success');

  // まとめてシフト追加用の状態
  const [bulkDows, setBulkDows] = useState<number[]>([]);
  const [bulkIsAllDay, setBulkIsAllDay] = useState(false);
  const [bulkStart, setBulkStart] = useState('09:00');
  const [bulkEnd, setBulkEnd] = useState('17:00');
  const [bulkStatus, setBulkStatus] = useState<Status>('batsu');

  const updateBulkStart = (val: string) => {
    setBulkStart(val);
    setBulkEnd(prev => shiftEndTimeByDuration(bulkStart, prev, val));
  };

  useEffect(() => {
    if (localStorage.getItem('openShiftAccordion') === 'true') {
      setIsShiftOpen(true);
      localStorage.removeItem('openShiftAccordion');
    }

    if (localStorage.getItem('routineDetailedMode') === 'true') {
      setIsDetailedMode(true);
    }

    let currentGuestId = getOrCreateDeviceGuestId();
    setDeviceGuestId(currentGuestId);

    // ローカルとSupabaseのシフト設定を同期する
    const loadAndSyncRoutine = async (guestId: string) => {
      let localRoutine: WeeklyRoutine | null = null;
      const savedRoutine = localStorage.getItem('weeklyRoutine');
      if (savedRoutine) {
        try {
          const parsed = JSON.parse(savedRoutine);
          if (typeof parsed[0] !== 'string') {
            localRoutine = parsed;
            setRoutine(parsed);
            setSavedRoutine(parsed);
          }
        } catch {}
      }

      const { data: rows } = await supabase
        .from('user_smart_copies')
        .select('time_key, status')
        .eq('guest_id', guestId)
        .like('time_key', 'ROUTINE::%');

      const remoteRoutine = rows && rows.length > 0 ? parseRoutineFromSmartCopyRows(rows) : null;
      let activeRoutine: WeeklyRoutine | null = null;

      if (hasAnyRoutineSlot(localRoutine)) {
        activeRoutine = localRoutine;
        if (!remoteRoutine) {
          await syncRoutineToSupabase(supabase, guestId, localRoutine);
        }
      } else if (remoteRoutine && hasAnyRoutineSlot(remoteRoutine)) {
        activeRoutine = remoteRoutine;
        setRoutine(remoteRoutine);
        setSavedRoutine(remoteRoutine);
        localStorage.setItem('weeklyRoutine', JSON.stringify(remoteRoutine));
      }

      if (activeRoutine && hasNonBatsuSlot(activeRoutine)) {
        setIsDetailedMode(true);
        localStorage.setItem('routineDetailedMode', 'true');
      }
    };

    // PWA等でローカルが空の項目をクラウドから補完する
    const restoreCloudProfileToLocal = async (targetUserId: string) => {
      try {
        const curName = localStorage.getItem('lastGuestName');
        if (!curName || curName.trim().length === 0) {
          const { data: latestRes } = await supabase
            .from('responses')
            .select('guest_name')
            .eq('guest_id', targetUserId)
            .order('updated_at', { ascending: false })
            .limit(1);
          const restoredName = latestRes?.[0]?.guest_name;
          if (typeof restoredName === 'string' && restoredName.trim().length > 0) {
            localStorage.setItem('lastGuestName', restoredName);
          }
        }
      } catch {}

      try {
        let hasHistory = false;
        const curHistoryRaw = localStorage.getItem('hostEventHistory');
        if (curHistoryRaw) {
          const parsed = JSON.parse(curHistoryRaw);
          hasHistory = Array.isArray(parsed) && parsed.length > 0;
        }
        if (!hasHistory) {
          const { data: recents } = await supabase
            .from('user_recent_events')
            .select('event_id')
            .eq('guest_id', targetUserId)
            .order('accessed_at', { ascending: false })
            .limit(20);
          const eventIds = (recents || []).map((r: any) => r.event_id).filter(Boolean);
          if (eventIds.length > 0) {
            const { data: hostEvents } = await supabase
              .from('events')
              .select('id, title')
              .eq('host_id', targetUserId)
              .in('id', eventIds);
            if (hostEvents && hostEvents.length > 0) {
              const hostEventMap = new Map<string, string>();
              hostEvents.forEach((ev: any) => hostEventMap.set(ev.id, ev.title));
              const orderedHostIds = eventIds.filter((id: string) => hostEventMap.has(id)).slice(0, 5);
              if (orderedHostIds.length > 0) {
                const { data: slotRows } = await supabase
                  .from('slots')
                  .select('event_id, start_at, end_at')
                  .in('event_id', orderedHostIds)
                  .order('start_at');
                const slotMap = new Map<string, { startAt: string; endAt: string }[]>();
                (slotRows || []).forEach((s: any) => {
                  const list = slotMap.get(s.event_id) || [];
                  list.push({
                    startAt: String(s.start_at).substring(0, 16),
                    endAt: String(s.end_at).substring(0, 16),
                  });
                  slotMap.set(s.event_id, list);
                });
                const seenTitles = new Set<string>();
                const restoredHistory: { title: string; slots: { startAt: string; endAt: string }[] }[] = [];
                for (const id of orderedHostIds) {
                  const evTitle = hostEventMap.get(id) || '';
                  if (!evTitle || seenTitles.has(evTitle)) continue;
                  seenTitles.add(evTitle);
                  restoredHistory.push({
                    title: evTitle,
                    slots: slotMap.get(id) || [],
                  });
                }
                if (restoredHistory.length > 0) {
                  localStorage.setItem('hostEventHistory', JSON.stringify(restoredHistory.slice(0, 5)));
                }
              }
            }
          }
        }
      } catch {}
    };

    const checkAuthAndMerge = async (session: any) => {
      if (session?.provider_token) {
        localStorage.setItem('google_provider_token', session.provider_token);
      }
      if (session?.provider_refresh_token) {
        localStorage.setItem('google_refresh_token', session.provider_refresh_token);
      }

      if (session?.user) {
        const targetUserId = session.user.id as string;
        setUser(session.user);

        if (mergedUserIdRef.current === targetUserId) return;
        mergedUserIdRef.current = targetUserId;

        if (currentGuestId && currentGuestId !== targetUserId) {
          try {
            // events はユニーク制約なしのためそのまま付替え
            await supabase.from('events').update({ host_id: targetUserId }).eq('host_id', currentGuestId);

            // responses: 複合ユニーク衝突(23505)を避けるため未重複の回答のみ付替え
            const [{ data: existingUserResponses }, { data: tempResponses }] = await Promise.all([
              supabase.from('responses').select('event_id').eq('guest_id', targetUserId),
              supabase.from('responses').select('id, event_id').eq('guest_id', currentGuestId),
            ]);
            const existingEventIds = new Set((existingUserResponses || []).map((r: any) => r.event_id));
            const responseIdsToMove = (tempResponses || [])
              .filter((r: any) => !existingEventIds.has(r.event_id))
              .map((r: any) => r.id);
            if (responseIdsToMove.length > 0) {
              await supabase.from('responses').update({ guest_id: targetUserId }).in('id', responseIdsToMove);
            }

            // user_recent_events: upsert後に仮ID行を削除
            const { data: tempRecents } = await supabase
              .from('user_recent_events')
              .select('event_id, event_title, accessed_at')
              .eq('guest_id', currentGuestId);
            if (tempRecents && tempRecents.length > 0) {
              const recentUpserts = tempRecents.map((r: any) => ({
                guest_id: targetUserId,
                event_id: r.event_id,
                event_title: r.event_title,
                accessed_at: r.accessed_at,
              }));
              await supabase
                .from('user_recent_events')
                .upsert(recentUpserts, { onConflict: 'guest_id,event_id' });
              await supabase.from('user_recent_events').delete().eq('guest_id', currentGuestId);
            }

            // user_smart_copies: 本ID側に既に ROUTINE:: があれば仮ID側 ROUTINE:: は除外し、upsert後に削除
            const [{ data: targetRoutineRows }, { data: tempCopies }] = await Promise.all([
              supabase
                .from('user_smart_copies')
                .select('time_key')
                .eq('guest_id', targetUserId)
                .like('time_key', 'ROUTINE::%')
                .limit(1),
              supabase
                .from('user_smart_copies')
                .select('time_key, status, updated_at')
                .eq('guest_id', currentGuestId)
                .limit(1000),
            ]);
            const targetHasRoutine = Array.isArray(targetRoutineRows) && targetRoutineRows.length > 0;
            if (tempCopies && tempCopies.length > 0) {
              const copyUpserts = tempCopies
                .filter((r: any) => {
                  if (typeof r.time_key !== 'string') return false;
                  if (r.time_key.startsWith('ROUTINE::') && targetHasRoutine) return false;
                  return true;
                })
                .map((r: any) => ({
                  guest_id: targetUserId,
                  time_key: r.time_key,
                  status: r.status,
                  updated_at: r.updated_at,
                }));
              if (copyUpserts.length > 0) {
                await supabase
                  .from('user_smart_copies')
                  .upsert(copyUpserts, { onConflict: 'guest_id,time_key' });
              }
              await supabase.from('user_smart_copies').delete().eq('guest_id', currentGuestId);
            }
          } catch (e) {
            console.error('データ統合に失敗:', e);
          }

          localStorage.setItem('deviceGuestId', targetUserId);
          setDeviceGuestId(targetUserId);
          currentGuestId = targetUserId;
          showToast('Googleアカウントとデータを同期しました', 'success');
        }

        await loadAndSyncRoutine(targetUserId);
        await restoreCloudProfileToLocal(targetUserId);
      }
    };

    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (session?.user) {
        await checkAuthAndMerge(session);
      } else {
        await loadAndSyncRoutine(currentGuestId);
      }
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (session?.provider_token) {
        localStorage.setItem('google_provider_token', session.provider_token);
      }
      if (session?.provider_refresh_token) {
        localStorage.setItem('google_refresh_token', session.provider_refresh_token);
      }

      if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'INITIAL_SESSION') {
        void checkAuthAndMerge(session);
      } else if (event === 'SIGNED_OUT') {
        mergedUserIdRef.current = null;
        setUser(null);
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const isDirty = useMemo(
    () => JSON.stringify(routine) !== JSON.stringify(savedRoutine),
    [routine, savedRoutine]
  );

  const handleSaveRoutine = () => {
    for (let dow = 0; dow <= 6; dow++) {
      const slots = routine[dow] || [];
      if (slots.some(s => !s.isAllDay && (!s.start || !s.end || isInvalidTimeRange(s.start, s.end)))) {
        showToast('終了時刻が開始時刻より前になっている枠があります', 'error');
        return;
      }
    }
    localStorage.setItem('weeklyRoutine', JSON.stringify(routine));
    const guestId = deviceGuestId || localStorage.getItem('deviceGuestId') || '';
    if (guestId) {
      void syncRoutineToSupabase(supabase, guestId, routine);
    }
    setSavedRoutine(routine);
    showToast('固定シフトを保存しました', 'success');
  };

  const handleModeChange = (nextDetailed: boolean) => {
    if (nextDetailed === isDetailedMode) return;
    if (nextDetailed) {
      setIsDetailedMode(true);
      localStorage.setItem('routineDetailedMode', 'true');
      return;
    }

    if (hasNonBatsuSlot(routine)) {
      if (
        !confirm(
          '現在「◯」や「△」で設定されている枠があります。\n「時間だけ入力」に切り替えると、登録済みの枠はすべて「×（予定あり）」に統一されます。よろしいですか？'
        )
      ) {
        return;
      }
      const normalized: WeeklyRoutine = { 0: [], 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] };
      for (let dow = 0; dow <= 6; dow++) {
        normalized[dow] = (routine[dow] || []).map(s => ({ ...s, status: 'batsu' }));
      }
      setRoutine(normalized);
      showToast('全枠を × に変更しました。「保存」を押すと確定します', 'info');
    }

    setBulkStatus('batsu');
    setIsDetailedMode(false);
    localStorage.setItem('routineDetailedMode', 'false');
  };

  const totalRoutineSlots = useMemo(
    () => Object.values(routine).reduce((acc, arr) => acc + (Array.isArray(arr) ? arr.length : 0), 0),
    [routine]
  );

  const isDowAllDay = (dow: number) => {
    const slots = routine[dow];
    return slots && slots.length === 1 && slots[0].isAllDay;
  };

  const toggleDowAllDay = (dow: number, checked: boolean) => {
    if (checked) {
      const currentTimes = (routine[dow] || []).filter(s => !s.isAllDay);
      setRoutineMemory(prev => ({ ...prev, [dow]: currentTimes }));
      const allDaySlot: RoutineSlot = { id: generateId(), isAllDay: true, start: '', end: '', status: 'batsu' };
      setRoutine({ ...routine, [dow]: [allDaySlot] });
    } else {
      const mem = routineMemory[dow];
      setRoutine({ ...routine, [dow]: mem && mem.length > 0 ? mem : [] });
    }
  };

  const addSlot = (dow: number) => {
    const current = (routine[dow] || []).filter(s => !s.isAllDay);
    let start = '19:00';
    let end = '21:00';
    if (current.length > 0) {
      const last = current[current.length - 1];
      if (last && last.end) {
        start = last.end;
        end = shiftEndTimeByDuration(last.start, last.end, start, 120);
      }
    }
    const newSlot: RoutineSlot = { id: generateId(), isAllDay: false, start, end, status: 'batsu' };
    setRoutine({ ...routine, [dow]: sortTimeSlotsChronologically([...current, newSlot]) });
  };

  const updateSlot = (dow: number, id: string, field: keyof RoutineSlot, value: any) => {
    const updatedSlots =
      field === 'start' || field === 'end'
        ? sortTimeSlotsChronologically(updateTimeSlotsWithCascade(routine[dow], id, field, value, 120))
        : routine[dow].map(s => (s.id === id ? { ...s, [field]: value } : s));
    setRoutine({ ...routine, [dow]: updatedSlots });
  };

  const removeSlot = (dow: number, id: string) => {
    setRoutine({ ...routine, [dow]: routine[dow].filter(s => s.id !== id) });
  };

  const clearAllRoutine = () => {
    if (totalRoutineSlots === 0) return;
    if (!confirm('登録されている固定シフトをすべてクリアしますか？')) return;
    setRoutineMemory({});
    setRoutine(EMPTY_ROUTINE);
    setSavedRoutine(EMPTY_ROUTINE);
    localStorage.setItem('weeklyRoutine', JSON.stringify(EMPTY_ROUTINE));
    const guestId = deviceGuestId || localStorage.getItem('deviceGuestId') || '';
    if (guestId) {
      void syncRoutineToSupabase(supabase, guestId, EMPTY_ROUTINE);
    }
    showToast('固定シフトをすべてクリアしました', 'info');
  };

  const toggleBulkDow = (val: number) => {
    setBulkDows(prev => (prev.includes(val) ? prev.filter(d => d !== val) : [...prev, val]));
  };

  const toggleWeekdays = () => {
    const weekdays = [1, 2, 3, 4, 5];
    const allSelected = weekdays.every(d => bulkDows.includes(d)) && bulkDows.length === 5;
    setBulkDows(allSelected ? [] : weekdays);
  };

  const handleBulkAddRoutine = () => {
    if (bulkDows.length === 0) {
      showToast('追加したい曜日を選択してください', 'info');
      return;
    }
    if (!bulkIsAllDay && (!bulkStart || !bulkEnd)) {
      showToast('開始時刻と終了時刻を入力してください', 'error');
      return;
    }
    if (!bulkIsAllDay && isInvalidTimeRange(bulkStart, bulkEnd)) {
      showToast('終了時刻は開始時刻より後（または深夜 00:00〜06:00）にしてください', 'error');
      return;
    }

    const targetStatus: Status = isDetailedMode ? bulkStatus : 'batsu';
    const nextRoutine: WeeklyRoutine = { ...routine };
    bulkDows.forEach(dow => {
      if (bulkIsAllDay) {
        nextRoutine[dow] = [{ id: generateId(), isAllDay: true, start: '', end: '', status: targetStatus }];
      } else {
        const current = (nextRoutine[dow] || []).filter(s => !s.isAllDay);
        nextRoutine[dow] = sortTimeSlotsChronologically([
          ...current,
          { id: generateId(), isAllDay: false, start: bulkStart, end: bulkEnd, status: targetStatus },
        ]);
      }
    });

    setRoutine(nextRoutine);
    const dowText = DOW_LABELS.filter(d => bulkDows.includes(d.val))
      .map(d => d.label)
      .join('・');
    showToast(`${dowText}曜日に追加しました`, 'success');
    setBulkDows([]);
  };

  const handleLogout = async () => {
    if (confirm('ログアウトしますか？（保存済みのシフトや回答データは消えません）')) {
      localStorage.removeItem('google_provider_token');
      localStorage.removeItem('google_refresh_token');
      await supabase.auth.signOut();
      window.location.reload();
    }
  };

  return (
    <div className="max-w-xl mx-auto px-4 pb-6 space-y-5 [overflow-anchor:none]">
      <ToastBanner toast={toast} />

      {/* 上部追従ナビゲーションバー */}
      <div className="sticky top-0 z-40 h-14 -mx-4 px-4 bg-white/95 dark:bg-[#0a0a0a]/95 backdrop-blur-md border-b border-gray-100 dark:border-gray-800/80 flex items-center justify-between">
        <button
          type="button"
          onClick={() => {
            if (isDirty && !confirm('保存されていないシフトの変更があります。保存せずに戻りますか？')) {
              return;
            }
            const returnPath = localStorage.getItem('returnPath') || '/';
            router.push(returnPath);
          }}
          className="inline-flex items-center gap-1.5 text-sm bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-200 px-3.5 py-2 rounded-lg font-bold hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors shadow-sm whitespace-nowrap"
        >
          <ArrowLeft size={16} /> 戻る
        </button>
        <h1 className="text-lg sm:text-xl font-extrabold text-gray-800 dark:text-gray-100 tracking-tight whitespace-nowrap">
          設定
        </h1>
        <div className="w-16" />
      </div>

      {/* カード1：Googleアカウント・カレンダー連携（常時表示） */}
      <GoogleCalendarSection user={user} onLogout={handleLogout} />

      {/* カード2：固定シフト（アコーディオン＆展開時は上部追従ヘッダー） */}
      <FixedShiftSection
        routine={routine}
        totalRoutineSlots={totalRoutineSlots}
        isShiftOpen={isShiftOpen}
        setIsShiftOpen={setIsShiftOpen}
        isDetailedMode={isDetailedMode}
        onModeChange={handleModeChange}
        isDirty={isDirty}
        onSave={handleSaveRoutine}
        onClearAll={clearAllRoutine}
        isBulkOpen={isBulkOpen}
        onToggleBulkOpen={() => setIsBulkOpen(prev => !prev)}
        bulkDows={bulkDows}
        onToggleBulkDow={toggleBulkDow}
        onToggleWeekdays={toggleWeekdays}
        bulkIsAllDay={bulkIsAllDay}
        onToggleBulkIsAllDay={() => setBulkIsAllDay(prev => !prev)}
        bulkStart={bulkStart}
        setBulkStart={updateBulkStart}
        bulkEnd={bulkEnd}
        setBulkEnd={setBulkEnd}
        bulkStatus={bulkStatus}
        setBulkStatus={setBulkStatus}
        onBulkAdd={handleBulkAddRoutine}
        isDowAllDay={isDowAllDay}
        onToggleDowAllDay={toggleDowAllDay}
        onAddSlot={addSlot}
        onUpdateSlot={updateSlot}
        onRemoveSlot={removeSlot}
      />
    </div>
  );
}
