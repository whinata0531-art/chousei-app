// 日本の祝日判定ユーティリティ（国民の祝日・振替休日・国民の休日を年単位キャッシュで高速判定）

const DATE_STR_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;
const yearCache = new Map<number, Map<string, string>>();

const pad2 = (n: number) => String(n).padStart(2, '0');
const formatKey = (y: number, m: number, d: number) => `${y}-${pad2(m)}-${pad2(d)}`;

// 第 nth 回目の指定曜日（targetDow: 0=日〜6=土）の日を返す
const getNthWeekdayOfMonth = (year: number, month: number, targetDow: number, nth: number): number => {
  const firstDow = new Date(year, month - 1, 1).getDay();
  const offset = (targetDow - firstDow + 7) % 7;
  return 1 + offset + (nth - 1) * 7;
};

// 春分の日（1980〜2099年対応）
const getVernalEquinoxDay = (year: number): number =>
  Math.floor(20.8431 + 0.242194 * (year - 1980) - Math.floor((year - 1980) / 4));

// 秋分の日（1980〜2099年対応）
const getAutumnalEquinoxDay = (year: number): number =>
  Math.floor(23.2488 + 0.242194 * (year - 1980) - Math.floor((year - 1980) / 4));

const buildHolidaysForYear = (year: number): Map<string, string> => {
  const base = new Map<string, string>();

  // 固定祝日
  base.set(formatKey(year, 1, 1), '元日');
  base.set(formatKey(year, 2, 11), '建国記念の日');
  if (year >= 2020) {
    base.set(formatKey(year, 2, 23), '天皇誕生日');
  }
  base.set(formatKey(year, 4, 29), '昭和の日');
  base.set(formatKey(year, 5, 3), '憲法記念日');
  base.set(formatKey(year, 5, 4), 'みどりの日');
  base.set(formatKey(year, 5, 5), 'こどもの日');
  base.set(formatKey(year, 8, 11), '山の日');
  base.set(formatKey(year, 11, 3), '文化の日');
  base.set(formatKey(year, 11, 23), '勤労感謝の日');

  // ハッピーマンデー
  base.set(formatKey(year, 1, getNthWeekdayOfMonth(year, 1, 1, 2)), '成人の日');
  base.set(formatKey(year, 7, getNthWeekdayOfMonth(year, 7, 1, 3)), '海の日');
  base.set(formatKey(year, 9, getNthWeekdayOfMonth(year, 9, 1, 3)), '敬老の日');
  base.set(formatKey(year, 10, getNthWeekdayOfMonth(year, 10, 1, 2)), 'スポーツの日');

  // 春分の日・秋分の日
  if (year >= 1980 && year <= 2099) {
    base.set(formatKey(year, 3, getVernalEquinoxDay(year)), '春分の日');
    base.set(formatKey(year, 9, getAutumnalEquinoxDay(year)), '秋分の日');
  }

  // 国民の休日（前日・翌日がともに国民の祝日に挟まれた平日）
  const withCitizens = new Map(base);
  const baseDates = Array.from(base.keys()).sort();
  for (const key of baseDates) {
    const [, yStr, mStr, dStr] = key.match(DATE_STR_REGEX)!;
    const d1 = new Date(Number(yStr), Number(mStr) - 1, Number(dStr) + 1);
    const d2 = new Date(Number(yStr), Number(mStr) - 1, Number(dStr) + 2);
    if (d1.getFullYear() !== year) continue;
    const k1 = formatKey(d1.getFullYear(), d1.getMonth() + 1, d1.getDate());
    const k2 = formatKey(d2.getFullYear(), d2.getMonth() + 1, d2.getDate());
    if (base.has(k2) && !base.has(k1) && d1.getDay() !== 0) {
      withCitizens.set(k1, '国民の休日');
    }
  }

  // 振替休日（国民の祝日が日曜の場合、その後の最初の祝日でない日）
  const all = new Map(withCitizens);
  for (const key of baseDates) {
    const [, yStr, mStr, dStr] = key.match(DATE_STR_REGEX)!;
    const dt = new Date(Number(yStr), Number(mStr) - 1, Number(dStr));
    if (dt.getDay() === 0) {
      const next = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate() + 1);
      while (all.has(formatKey(next.getFullYear(), next.getMonth() + 1, next.getDate()))) {
        next.setDate(next.getDate() + 1);
      }
      if (next.getFullYear() === year) {
        all.set(formatKey(next.getFullYear(), next.getMonth() + 1, next.getDate()), '振替休日');
      }
    }
  }

  return all;
};

export const getJapaneseHolidayName = (dateStr: string): string | null => {
  const m = dateStr.match(DATE_STR_REGEX);
  if (!m) return null;
  const year = Number(m[1]);
  let map = yearCache.get(year);
  if (!map) {
    map = buildHolidaysForYear(year);
    yearCache.set(year, map);
  }
  return map.get(dateStr) ?? null;
};

export const getDateTone = (dateStr: string): 'holiday' | 'sunday' | 'saturday' | 'weekday' => {
  const m = dateStr.match(DATE_STR_REGEX);
  if (!m) return 'weekday';
  if (getJapaneseHolidayName(dateStr)) return 'holiday';
  const dow = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).getDay();
  if (dow === 0) return 'sunday';
  if (dow === 6) return 'saturday';
  return 'weekday';
};

// 土曜は青文字、日曜・祝日は赤文字、平日は通常文字（枠は塗らず文字色のみ）
export const getDateTextColorClass = (dateStr: string): string => {
  const tone = getDateTone(dateStr);
  if (tone === 'holiday' || tone === 'sunday') return 'text-rose-600 dark:text-rose-400';
  if (tone === 'saturday') return 'text-blue-600 dark:text-blue-400';
  return 'text-gray-800 dark:text-gray-100';
};
