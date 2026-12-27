'use client';

import { useState, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import type { RecentEvent } from '@/app/types';

export function useRecentEvents() {
  const [recentEvents, setRecentEvents] = useState<RecentEvent[]>([]);

  const fetchRecentEvents = useCallback(
    async (guestId: string, onError?: (err: Error) => void) => {
      if (!guestId) return;
      const { data, error } = await supabase
        .from('user_recent_events')
        .select('event_id, event_title, accessed_at')
        .eq('guest_id', guestId)
        .order('accessed_at', { ascending: false })
        .limit(10);

      if (error) {
        if (onError) onError(new Error('履歴の取得に失敗しました: ' + error.message));
        return;
      }

      if (data) {
        setRecentEvents(
          data.map((d: any) => ({
            id: d.event_id,
            title: d.event_title,
            lastAccessed: d.accessed_at,
          }))
        );
      }
    },
    []
  );

  const removeRecentEvent = useCallback(
    async (e: React.MouseEvent, targetEventId: string, guestId: string) => {
      e.preventDefault();
      if (!confirm('このイベントを履歴から削除しますか？')) return;
      await supabase
        .from('user_recent_events')
        .delete()
        .eq('guest_id', guestId)
        .eq('event_id', targetEventId);
      setRecentEvents(prev => prev.filter(re => re.id !== targetEventId));
    },
    []
  );

  return { recentEvents, setRecentEvents, fetchRecentEvents, removeRecentEvent };
}
