'use client';

import { useEffect } from 'react';
import { supabase } from '@/lib/supabase';

const TEMP_GUEST_MERGE_KEY = 'legacyTempGuestIdToMerge';

// 旧ドメインから本物の deviceGuestId を引き継ぐ前に新ドメインで仮生成された ID があれば、
// その仮 ID に紐付いている閲覧履歴（user_recent_events）を裏側で本 ID へ合流させる。
export default function LegacyDataMerger() {
  useEffect(() => {
    const merge = async () => {
      try {
        const tempId = localStorage.getItem(TEMP_GUEST_MERGE_KEY);
        const currentId = localStorage.getItem('deviceGuestId');
        if (!tempId) return;

        // 二重実行を防ぐため先に削除する
        localStorage.removeItem(TEMP_GUEST_MERGE_KEY);

        if (!currentId || tempId === currentId) return;

        const { data: rows, error } = await supabase
          .from('user_recent_events')
          .select('event_id, event_title, accessed_at')
          .eq('guest_id', tempId)
          .limit(20);

        if (error || !rows || rows.length === 0) return;

        const upserts = rows.map(row => ({
          guest_id: currentId,
          event_id: row.event_id,
          event_title: row.event_title,
          accessed_at: row.accessed_at,
        }));

        await supabase
          .from('user_recent_events')
          .upsert(upserts, { onConflict: 'guest_id,event_id' });
      } catch {
        // バックグラウンド合流のため失敗時は静かに無視する
      }
    };

    void merge();
  }, []);

  return null;
}
