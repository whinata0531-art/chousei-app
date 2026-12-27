// lib/utils.ts

import { addDays, format } from 'date-fns';
// 💡 locale/ja が使われていない場合は消してもOKだけど、念のため入れておく！
import { ja } from 'date-fns/locale'; 

// 💡 データベースの文字列を正しい時間（Date型）に変換する関数
export const getFixedDate = (dbDateStr: string) => {
  return new Date(dbDateStr.substring(0, 16));
};

// 深夜枠として翌日終了扱いにする上限時刻（00:00〜06:00）
const HHMM_REGEX = /^\d{2}:\d{2}$/;
const OVERNIGHT_END_MAX = '06:00';

// 開始時刻より終了時刻が前で、かつ終了が 00:00〜06:00 なら深夜の日跨ぎ枠と判定する
export const isOvernightTimeRange = (startTime: string, endTime: string): boolean => {
  if (!HHMM_REGEX.test(startTime) || !HHMM_REGEX.test(endTime)) return false;
  return endTime < startTime && endTime <= OVERNIGHT_END_MAX;
};

// 深夜枠でもないのに終了時刻が開始時刻以下になっている誤入力を判定する
export const isInvalidTimeRange = (startTime: string, endTime: string): boolean => {
  if (!HHMM_REGEX.test(startTime) || !HHMM_REGEX.test(endTime)) return false;
  return endTime <= startTime && !isOvernightTimeRange(startTime, endTime);
};

// 候補枠の開始時刻を変更したとき、元の枠の長さ（分）を保ったまま終了時刻をスライドする
export const shiftEndTimeByDuration = (
  oldStart: string,
  oldEnd: string,
  newStart: string,
  defaultDurationMin = 120
): string => {
  if (!HHMM_REGEX.test(newStart)) return oldEnd;
  const toMin = (hhmm: string) => {
    const [h, m] = hhmm.split(':').map(Number);
    return h * 60 + m;
  };
  let duration = defaultDurationMin;
  if (HHMM_REGEX.test(oldStart) && HHMM_REGEX.test(oldEnd)) {
    const sMin = toMin(oldStart);
    const eMin = toMin(oldEnd);
    if (isOvernightTimeRange(oldStart, oldEnd)) {
      duration = eMin + 1440 - sMin;
    } else if (eMin > sMin) {
      duration = eMin - sMin;
    }
  }
  const nextEndMin = (toMin(newStart) + duration) % 1440;
  const hh = String(Math.floor(nextEndMin / 60)).padStart(2, '0');
  const mm = String(nextEndMin % 60).padStart(2, '0');
  return `${hh}:${mm}`;
};

// 開始時刻を変更したとき、1番頭の枠なら全枠を同じ差分だけ平行移動し、2番目以降は連続する後続枠を連鎖スライドする
export const updateTimeSlotsWithCascade = <T extends { id: string; start: string; end: string }>(
  times: T[],
  targetId: string,
  field: 'start' | 'end',
  value: string,
  defaultDurationMin = 120
): T[] => {
  if (field === 'end') {
    return times.map(t => (t.id === targetId ? { ...t, end: value } : t));
  }

  const next = times.map(t => ({ ...t }));
  const targetIdx = next.findIndex(t => t.id === targetId);
  if (targetIdx === -1) return times;

  const toMin = (hhmm: string) => {
    const [h, m] = hhmm.split(':').map(Number);
    return h * 60 + m;
  };
  const fromMin = (total: number) => {
    const mod = ((total % 1440) + 1440) % 1440;
    return `${String(Math.floor(mod / 60)).padStart(2, '0')}:${String(mod % 60).padStart(2, '0')}`;
  };

  const oldTargetStart = next[targetIdx].start;
  const oldTargetEnd = next[targetIdx].end;

  // 1番頭の枠を変更した場合は、重複枠も含めてその日の全枠を同じ差分だけ平行移動する
  if (targetIdx === 0 && HHMM_REGEX.test(oldTargetStart) && HHMM_REGEX.test(value)) {
    const deltaMin = toMin(value) - toMin(oldTargetStart);
    next[0].start = value;
    next[0].end = shiftEndTimeByDuration(oldTargetStart, oldTargetEnd, value, defaultDurationMin);

    for (let i = 1; i < next.length; i++) {
      const cur = next[i];
      if (HHMM_REGEX.test(cur.start)) {
        cur.start = fromMin(toMin(cur.start) + deltaMin);
      }
      if (HHMM_REGEX.test(cur.end)) {
        cur.end = fromMin(toMin(cur.end) + deltaMin);
      }
    }
    return next;
  }

  let prevOldEnd = oldTargetEnd;
  const newTargetEnd = shiftEndTimeByDuration(oldTargetStart, oldTargetEnd, value, defaultDurationMin);
  next[targetIdx].start = value;
  next[targetIdx].end = newTargetEnd;
  let prevNewEnd = newTargetEnd;

  for (let i = targetIdx + 1; i < next.length; i++) {
    const cur = next[i];
    if (!prevOldEnd || cur.start !== prevOldEnd) break;
    const oldStart = cur.start;
    const oldEnd = cur.end;
    const shiftedEnd = shiftEndTimeByDuration(oldStart, oldEnd, prevNewEnd, defaultDurationMin);
    cur.start = prevNewEnd;
    cur.end = shiftedEnd;
    prevOldEnd = oldEnd;
    prevNewEnd = shiftedEnd;
  }

  return next;
};

export type BulkEndTimeOption = {
  value: string;
  label: string;
  count: number;
  totalMinutes: number;
};

// 一括作成で開始時刻から「1枠の長さ」ごとに割り切れる終了時刻の選択肢を作る（翌06:00上限）
export const buildBulkEndTimeOptions = (
  startTime: string,
  intervalMinutes: number
): BulkEndTimeOption[] => {
  if (!HHMM_REGEX.test(startTime) || !intervalMinutes || intervalMinutes <= 0) {
    return [];
  }
  const [sh, sm] = startTime.split(':').map(Number);
  const startMin = sh * 60 + sm;
  const maxEndMin = 1440 + 360; // 翌06:00
  const options: BulkEndTimeOption[] = [];

  for (let count = 1; ; count++) {
    const totalMinutes = count * intervalMinutes;
    if (totalMinutes >= 1440) break; // value(HH:mm) が開始時刻と衝突しないように24時間未満まで
    const endMin = startMin + totalMinutes;
    if (endMin > maxEndMin) break;

    const modMin = endMin % 1440;
    const hhmm = `${String(Math.floor(modMin / 60)).padStart(2, '0')}:${String(modMin % 60).padStart(2, '0')}`;
    const label =
      endMin < 1440
        ? `${hhmm}（${count}枠）`
        : endMin === 1440
        ? `24:00（${count}枠）`
        : `翌${hhmm}（${count}枠）`;
    options.push({ value: hhmm, label, count, totalMinutes });
  }
  return options;
};

// 現在の終了時刻が選択肢に無ければ、3枠目（なければ末尾）を安全な既定値として選ぶ
export const pickClosestBulkEndTime = (
  options: BulkEndTimeOption[],
  currentEnd: string
): string => {
  if (options.length === 0) return currentEnd;
  if (options.some(o => o.value === currentEnd)) return currentEnd;
  return options[Math.min(2, options.length - 1)].value;
};

// 候補時間枠を常に時系列順（空の開始時刻は末尾）へ並べる
export const sortTimeSlotsChronologically = <T extends { start: string; end: string }>(
  times: T[]
): T[] => {
  return [...times].sort((a, b) => {
    const aEmpty = !HHMM_REGEX.test(a.start);
    const bEmpty = !HHMM_REGEX.test(b.start);
    if (aEmpty && bEmpty) return 0;
    if (aEmpty) return 1;
    if (bEmpty) return -1;
    if (a.start !== b.start) return a.start.localeCompare(b.start);
    return (a.end || '').localeCompare(b.end || '');
  });
};

// 日付と開始・終了時刻から DB 保存用の ISO 風日時ペアを組み立てる（深夜枠は終了日を翌日にする）
export const buildSlotDateRange = (
  dateStr: string,
  startTime: string,
  endTime: string
): { startAt: string; endAt: string } => {
  if (isOvernightTimeRange(startTime, endTime)) {
    const nextDateStr = format(addDays(new Date(`${dateStr}T00:00:00`), 1), 'yyyy-MM-dd');
    return { startAt: `${dateStr}T${startTime}`, endAt: `${nextDateStr}T${endTime}` };
  }
  return { startAt: `${dateStr}T${startTime}`, endAt: `${dateStr}T${endTime}` };
};

// 終了時刻を正しい Date に変換する（既存 DB の「23:00〜同日00:00」等の逆転データも後方互換で翌日補正）
export const getFixedEndDate = (startStr: string, endStr: string): Date => {
  const sDate = getFixedDate(startStr);
  const eDate = getFixedDate(endStr);
  const eTime = format(eDate, 'HH:mm');
  if (eDate.getTime() <= sDate.getTime() && eTime <= OVERNIGHT_END_MAX) {
    return addDays(eDate, 1);
  }
  return eDate;
};

// 編集画面の差分比較など、既存データと新データを同じ基準で突き合わせるための正規化キー
export const getNormalizedSlotKey = (startStr: string, endStr: string): string => {
  const s = getFixedDate(startStr);
  const e = getFixedEndDate(startStr, endStr);
  return `${format(s, "yyyy-MM-dd'T'HH:mm")}_${format(e, "yyyy-MM-dd'T'HH:mm")}`;
};

// 開始時間と終了時間から「12:00 〜 14:00」「23:00 〜 24:00」「23:00 〜 翌01:00」「終日」の文字列を作る関数
export const formatSlotTime = (startStr: string, endStr: string) => {
  const sDate = getFixedDate(startStr);
  const eDate = getFixedEndDate(startStr, endStr);
  const sTime = format(sDate, 'HH:mm');
  const eTime = format(eDate, 'HH:mm');
  const isNextDay = format(eDate, 'yyyy-MM-dd') !== format(sDate, 'yyyy-MM-dd');
  if (!isNextDay && sTime === '00:00' && eTime === '23:59') return '終日';
  if (isNextDay) {
    if (eTime === '00:00') return `${sTime} 〜 24:00`;
    return `${sTime} 〜 翌${eTime}`;
  }
  return `${sTime} 〜 ${eTime}`;
};

// HTTPS環境なら本物を、HTTP環境（スマホテスト等）なら代用品を使う自家製IDツール
export const generateId = () => {
  return (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function')
    ? crypto.randomUUID()
    : Math.random().toString(36).substring(2) + Date.now().toString(36);
};

// localStorage から端末ゲストIDを取得し、未発行なら生成して保存する
export const getOrCreateDeviceGuestId = (): string => {
  if (typeof window === 'undefined') return '';
  let currentGuestId = localStorage.getItem('deviceGuestId');
  if (!currentGuestId) {
    currentGuestId = generateId();
    localStorage.setItem('deviceGuestId', currentGuestId);
  }
  return currentGuestId;
};

// 💡 曜日ごとの固定シフトが1件以上設定されているか判定
export const hasAnyRoutineSlot = (routine: any): boolean => {
  if (!routine || typeof routine !== 'object') return false;
  return Object.values(routine).some(arr => Array.isArray(arr) && arr.length > 0);
};

// 💡 曜日ごとの固定シフトを Supabase (user_smart_copies) に保存・同期する
export const syncRoutineToSupabase = async (supabase: any, guestId: string, routine: any) => {
  if (!guestId || !routine) return;
  try {
    // 既存の ROUTINE::* レコードを一旦クリア
    await supabase
      .from('user_smart_copies')
      .delete()
      .eq('guest_id', guestId)
      .like('time_key', 'ROUTINE::%');

    const rows: { guest_id: string; time_key: string; status: string; updated_at: number }[] = [];
    const now = Date.now();
    for (let dow = 0; dow <= 6; dow++) {
      const slots = routine[dow] || [];
      if (!Array.isArray(slots)) continue;
      for (const s of slots) {
        const rangeStr = s.isAllDay ? 'ALLDAY' : `${s.start}-${s.end}`;
        rows.push({
          guest_id: guestId,
          time_key: `ROUTINE::${dow}::${rangeStr}::${s.id || generateId()}`,
          status: s.status,
          updated_at: now,
        });
      }
    }
    if (rows.length > 0) {
      await supabase
        .from('user_smart_copies')
        .upsert(rows, { onConflict: 'guest_id,time_key' });
    }
  } catch (e) {
    console.error('シフトのクラウド保存に失敗:', e);
  }
};

// 💡 Supabase の user_smart_copies の行配列から ROUTINE::* を復元する
export const parseRoutineFromSmartCopyRows = (rows: any[]) => {
  const routine: Record<number, any[]> = { 0: [], 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] };
  let found = false;
  for (const r of rows) {
    if (typeof r.time_key !== 'string' || !r.time_key.startsWith('ROUTINE::')) continue;
    const parts = r.time_key.split('::');
    if (parts.length < 4) continue;
    const dow = Number(parts[1]);
    if (isNaN(dow) || dow < 0 || dow > 6) continue;
    const rangeStr = parts[2];
    const slotId = parts.slice(3).join('::');
    const isAllDay = rangeStr === 'ALLDAY';
    let start = '12:00';
    let end = '18:00';
    if (!isAllDay && rangeStr.includes('-')) {
      const [s, e] = rangeStr.split('-');
      start = s;
      end = e;
    }
    routine[dow].push({
      id: slotId,
      isAllDay,
      start: isAllDay ? '' : start,
      end: isAllDay ? '' : end,
      status: r.status,
    });
    found = true;
  }
  return found ? routine : null;
};

// 💡 UUID形式のイベントIDから自前短縮URL（/e/<先頭8文字>）を生成する
const FULL_UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const buildShortEventUrl = (origin: string, eventId: string): string => {
  if (FULL_UUID_REGEX.test(eventId)) {
    return `${origin}/e/${eventId.slice(0, 8).toLowerCase()}`;
  }
  return `${origin}/event/${eventId}`;
};

// 💡 短縮コード（8〜32桁の16進数）を検索用のUUID最小〜最大範囲へ変換する
export const shortCodeToUuidRange = (code: string): { minUuid: string; maxUuid: string } | null => {
  const cleaned = (code || '').replace(/-/g, '').toLowerCase();
  if (!/^[0-9a-f]{8,32}$/.test(cleaned)) return null;

  const formatUuid = (hex32: string) =>
    `${hex32.slice(0, 8)}-${hex32.slice(8, 12)}-${hex32.slice(12, 16)}-${hex32.slice(16, 20)}-${hex32.slice(20, 32)}`;

  return {
    minUuid: formatUuid(cleaned.padEnd(32, '0')),
    maxUuid: formatUuid(cleaned.padEnd(32, 'f')),
  };
};

// 💡 クリップボードへテキストをコピーする共通ヘルパー
export const copyTextToClipboard = async (text: string): Promise<boolean> => {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // フォールバックへ進む
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
};

// 💡 プライバシーポリシー／利用規約の「戻る」で元のページへ一発復帰するための記録管理
const LEGAL_RETURN_PATH_KEY = 'legalReturnPath';

export const isLegalPath = (path: string) =>
  path === '/privacy' ||
  path.startsWith('/privacy?') ||
  path === '/terms' ||
  path.startsWith('/terms?') ||
  path === '/contact' ||
  path.startsWith('/contact?');

const getSavedLegalReturnPath = (): string | null => {
  if (typeof window === 'undefined') return null;
  try {
    const saved = sessionStorage.getItem(LEGAL_RETURN_PATH_KEY);
    if (saved && saved.startsWith('/') && !isLegalPath(saved)) {
      return saved;
    }
  } catch {}
  return null;
};

export const saveLegalReturnPath = (path?: string) => {
  if (typeof window === 'undefined') return;
  const target = path ?? `${window.location.pathname}${window.location.search}`;
  if (!target || !target.startsWith('/') || isLegalPath(target)) return;
  try {
    sessionStorage.setItem(LEGAL_RETURN_PATH_KEY, target);
  } catch {}
};

export const syncLegalReturnPathFromReferrer = () => {
  if (typeof window === 'undefined' || !document.referrer) return;
  if (getSavedLegalReturnPath()) return;
  try {
    const ref = new URL(document.referrer);
    if (ref.origin === window.location.origin) {
      saveLegalReturnPath(`${ref.pathname}${ref.search}`);
    }
  } catch {}
};

export const consumeLegalReturnPath = (): string => {
  if (typeof window === 'undefined') return '/';
  const saved = getSavedLegalReturnPath();
  try {
    sessionStorage.removeItem(LEGAL_RETURN_PATH_KEY);
  } catch {}
  return saved || '/';
};