'use client';

import { useEffect } from 'react';
import { supabase } from '@/lib/supabase';

const TEMP_GUEST_IDS_KEY = 'legacyTempGuestIdsToMerge';
const LEGACY_SINGLE_TEMP_KEY = 'legacyTempGuestIdToMerge';

// 移行時に非採用となった旧/仮/LINE側の deviceGuestId があれば、
// 閲覧履歴（user_recent_events）とスマートコピー・固定シフト（user_smart_copies）を
// 裏側で現在の本 deviceGuestId へ安全に合流させる。
export default function LegacyDataMerger() {
  useEffect(() => {
    const mergeGuestData = async (tempId: string, currentId: string) => {
      // 1) 閲覧履歴（user_recent_events）の合流
      const [
        { data: curEvents, error: curEvErr },
        { data: tempEvents, error: tempEvErr },
      ] = await Promise.all([
        supabase
          .from('user_recent_events')
          .select('event_id, accessed_at')
          .eq('guest_id', currentId)
          .limit(50),
        supabase
          .from('user_recent_events')
          .select('event_id, event_title, accessed_at')
          .eq('guest_id', tempId)
          .limit(20),
      ]);

      if (!curEvErr && !tempEvErr && tempEvents && tempEvents.length > 0) {
        const curEventMap = new Map<string, number>();
        (curEvents || []).forEach((r: any) => {
          curEventMap.set(r.event_id, Number(r.accessed_at) || 0);
        });
        const eventUpserts = tempEvents
          .filter((r: any) => {
            const curAt = curEventMap.get(r.event_id);
            return curAt === undefined || (Number(r.accessed_at) || 0) > curAt;
          })
          .map((r: any) => ({
            guest_id: currentId,
            event_id: r.event_id,
            event_title: r.event_title,
            accessed_at: r.accessed_at,
          }));

        if (eventUpserts.length > 0) {
          await supabase
            .from('user_recent_events')
            .upsert(eventUpserts, { onConflict: 'guest_id,event_id' });
        }
      }

      // 2) スマートコピー・固定シフトバックアップ（user_smart_copies）の合流
      const [
        { data: curCopies, error: curCpErr },
        { data: tempCopies, error: tempCpErr },
      ] = await Promise.all([
        supabase
          .from('user_smart_copies')
          .select('time_key, updated_at')
          .eq('guest_id', currentId)
          .limit(1000),
        supabase
          .from('user_smart_copies')
          .select('time_key, status, updated_at')
          .eq('guest_id', tempId)
          .limit(1000),
      ]);

      if (!curCpErr && !tempCpErr && tempCopies && tempCopies.length > 0) {
        const curCopyMap = new Map<string, number>();
        let curHasRoutine = false;
        (curCopies || []).forEach((r: any) => {
          if (typeof r.time_key === 'string') {
            curCopyMap.set(r.time_key, Number(r.updated_at) || 0);
            if (r.time_key.startsWith('ROUTINE::')) curHasRoutine = true;
          }
        });

        const copyUpserts = tempCopies
          .filter((r: any) => {
            if (typeof r.time_key !== 'string') return false;
            // 本ID側に既に固定シフトがある場合は混線防止のため ROUTINE:: 行はスキップ
            if (r.time_key.startsWith('ROUTINE::') && curHasRoutine) return false;
            const curAt = curCopyMap.get(r.time_key);
            return curAt === undefined || (Number(r.updated_at) || 0) > curAt;
          })
          .map((r: any) => ({
            guest_id: currentId,
            time_key: r.time_key,
            status: r.status,
            updated_at: r.updated_at,
          }));

        if (copyUpserts.length > 0) {
          await supabase
            .from('user_smart_copies')
            .upsert(copyUpserts, { onConflict: 'guest_id,time_key' });
        }
      }
    };

    const merge = async () => {
      try {
        const currentId = localStorage.getItem('deviceGuestId');
        const listRaw = localStorage.getItem(TEMP_GUEST_IDS_KEY);
        const singleId = localStorage.getItem(LEGACY_SINGLE_TEMP_KEY);

        // 二重実行を防ぐため先に削除する
        localStorage.removeItem(TEMP_GUEST_IDS_KEY);
        localStorage.removeItem(LEGACY_SINGLE_TEMP_KEY);

        if (!currentId) return;

        const idSet = new Set<string>();
        if (listRaw) {
          try {
            const parsed = JSON.parse(listRaw);
            if (Array.isArray(parsed)) {
              parsed.forEach(v => {
                if (typeof v === 'string' && v.length > 0 && v !== currentId) idSet.add(v);
              });
            }
          } catch {}
        }
        if (singleId && singleId !== currentId) {
          idSet.add(singleId);
        }

        if (idSet.size === 0) return;

        for (const tempId of idSet) {
          await mergeGuestData(tempId, currentId);
        }
      } catch {
        // バックグラウンド合流のため失敗時は静かに無視する
      }
    };

    void merge();
  }, []);

  return null;
}
