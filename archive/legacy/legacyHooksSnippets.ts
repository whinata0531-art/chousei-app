/**
 * 避難された過去のフック処理スニペット（現在は未使用）
 * 元の場所:
 * - app/hooks/useEventLogic.ts
 * - app/hooks/useTopPageLogic.ts
 *
 * 日程確定（is_confirmed） / マイスケジュール機能は現在 LINE での確定連絡に統一したため、
 * およびイベントタイトル・説明編集は /event/[id]/edit ページへ分離したため退避。
 */

export const LEGACY_EVENT_LOGIC_NOTES = `
--- app/hooks/useEventLogic.ts から退避したコード ---

// state
const [mySchedules, setMySchedules] = useState<ConfirmedSchedule[]>([]);
const [fetchingSchedules, setFetchingSchedules] = useState(false);
const [isEditingTitle, setIsEditingTitle] = useState(false);
const [editTitleStr, setEditTitleStr] = useState('');
const [editDescStr, setEditDescStr] = useState('');

// handleSaveEventInfo
const handleSaveEventInfo = async () => {
  if (!editTitleStr.trim()) return showToast('タイトルを入力してください', 'error');
  setSubmitting(true);
  await supabase.from('events').update({ title: editTitleStr, description: editDescStr }).eq('id', eventId);
  setEvent({ ...event, title: editTitleStr, description: editDescStr });
  setIsEditingTitle(false);
  setSubmitting(false);
  showToast('イベント情報を更新しました', 'success');
};

// fetchMySchedules
const fetchMySchedules = async (guestId: string) => {
  setFetchingSchedules(true);
  const { data: resData } = await supabase.from('responses').select('id, event_id').eq('guest_id', guestId);
  if (!resData || resData.length === 0) { setFetchingSchedules(false); return; }

  const resIds = resData.map(r => r.id);
  const candidateEventIds = [...new Set(resData.map(r => r.event_id))];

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

// handleDeleteEvent（現在は /event/[id]/edit 側で管理）
const handleDeleteEvent = async () => {
  if (!confirm('【警告】\\n本当にこのイベントを完全に削除しますか？\\n全員の回答データも消滅し、二度と復元できません！！')) return;
  setSubmitting(true);
  await supabase.from('events').delete().eq('id', eventId);
  window.location.href = '/';
};
`;

export const LEGACY_TOP_PAGE_LOGIC_NOTES = `
--- app/hooks/useTopPageLogic.ts から退避したコード ---

// state
const [activeTab, setActiveTab] = useState<'create' | 'my-schedule'>('create');
const [mySchedules, setMySchedules] = useState<ConfirmedSchedule[]>([]);
const [fetchingSchedules, setFetchingSchedules] = useState(false);

// fetchMySchedules
const fetchMySchedules = async (guestId: string) => {
  setFetchingSchedules(true);
  const { data: resData, error: resError } = await supabase.from('responses').select('id, event_id').eq('guest_id', guestId);
  if (resError) {
    setServerError(new Error('スケジュールの取得に失敗しました: ' + resError.message));
    setFetchingSchedules(false);
    return;
  }
  if (!resData || resData.length === 0) { setFetchingSchedules(false); return; }

  const resIds = resData.map(r => r.id);
  const candidateEventIds = [...new Set(resData.map(r => r.event_id))];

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
`;
