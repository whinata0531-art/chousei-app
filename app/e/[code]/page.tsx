import { redirect } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { shortCodeToUuidRange } from '@/lib/utils';
import EventNotFoundCard from '@/app/components/EventNotFoundCard';

export const dynamic = 'force-dynamic';

export default async function ShortEventRedirectPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const range = shortCodeToUuidRange(code);

  if (!range) {
    return <EventNotFoundCard />;
  }

  const { data, error } = await supabase
    .from('events')
    .select('id')
    .gte('id', range.minUuid)
    .lte('id', range.maxUuid)
    .limit(1);

  if (error) {
    if (error.code === '22P02') {
      return <EventNotFoundCard />;
    }
    throw new Error('イベントの読み込みに失敗しました: ' + error.message);
  }

  if (!data || data.length === 0) {
    return <EventNotFoundCard />;
  }

  redirect(`/event/${data[0].id}`);
}
