// lib/googleCalendar.ts
import type { SupabaseClient } from '@supabase/supabase-js';

export async function fetchGoogleCalendarEvents(providerToken: string, timeMin: string, timeMax: string) {
  try {
    const response = await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/primary/events?timeMin=${timeMin}&timeMax=${timeMax}&singleEvents=true&orderBy=startTime`,
      {
        headers: {
          Authorization: `Bearer ${providerToken}`,
          'Content-Type': 'application/json',
        },
      }
    );

    if (!response.ok) {
      console.error('カレンダーの取得に失敗しました:', await response.text());
      return [];
    }

    const data = await response.json();
    const items = Array.isArray(data.items) ? data.items : [];

    return items.map((item: any) => ({
      title: item.summary || '予定あり',
      start: item.start.dateTime || item.start.date,
      end: item.end.dateTime || item.end.date,
      isAllDay: !item.start.dateTime,
    }));
  } catch (error) {
    console.error('Googleカレンダー通信エラー:', error);
    return [];
  }
}

/**
 * 有効な Google アクセストークンを取得する（期限切れ時はリフレッシュトークンで自動更新）
 */
export async function getValidGoogleToken(supabaseClient: SupabaseClient): Promise<string | null> {
  const { data: { session } } = await supabaseClient.auth.getSession();
  if (session?.provider_token) {
    localStorage.setItem('google_provider_token', session.provider_token);
  }
  if (session?.provider_refresh_token) {
    localStorage.setItem('google_refresh_token', session.provider_refresh_token);
  }

  let accessToken = localStorage.getItem('google_provider_token');
  const refreshToken = localStorage.getItem('google_refresh_token');

  if (!accessToken && !refreshToken) return null;

  let needsRefresh = !accessToken;
  if (accessToken) {
    const testRes = await fetch(
      'https://www.googleapis.com/calendar/v3/calendars/primary/events?maxResults=1',
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );
    if (testRes.status === 401) {
      needsRefresh = true;
    }
  }

  if (needsRefresh) {
    if (!refreshToken) return null;

    const refreshRes = await fetch('/api/refresh-token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });

    if (refreshRes.ok) {
      const data = await refreshRes.json();
      accessToken = data.accessToken;
      localStorage.setItem('google_provider_token', accessToken as string);
    } else {
      console.error('リフレッシュトークンでの更新に失敗しました。再ログインが必要です。');
      return null;
    }
  }

  return accessToken;
}

/**
 * トークン失効時に現在のページへ戻ってくる形で Google カレンダーを再連携する
 */
export async function reconnectGoogleHere(supabaseClient: SupabaseClient): Promise<void> {
  const { data: { session } } = await supabaseClient.auth.getSession();
  const queryParams: Record<string, string> = {
    access_type: 'offline',
    prompt: 'consent',
  };
  if (session?.user?.email) {
    queryParams.login_hint = session.user.email;
  }
  await supabaseClient.auth.signInWithOAuth({
    provider: 'google',
    options: {
      scopes: 'https://www.googleapis.com/auth/calendar.events.readonly',
      queryParams,
      redirectTo: `${window.location.origin}${window.location.pathname}`,
    },
  });
}
