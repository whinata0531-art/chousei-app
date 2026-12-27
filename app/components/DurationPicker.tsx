'use client';

type Props = {
  totalMinutes: number;
  onChange: (minutes: number) => void;
};

const HOUR_OPTIONS = Array.from({ length: 13 }, (_, i) => i);
const BASE_MIN_OPTIONS = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];

export default function DurationPicker({ totalMinutes, onChange }: Props) {
  const safeTotal = totalMinutes > 0 ? totalMinutes : 120;
  const hours = Math.floor(safeTotal / 60);
  const mins = safeTotal % 60;
  const minOptions = BASE_MIN_OPTIONS.includes(mins)
    ? BASE_MIN_OPTIONS
    : [...BASE_MIN_OPTIONS, mins].sort((a, b) => a - b);

  const handleHourChange = (nextHours: number) => {
    if (nextHours === 0 && mins === 0) {
      onChange(30);
      return;
    }
    onChange(nextHours * 60 + mins);
  };

  const handleMinChange = (nextMins: number) => {
    if (hours === 0 && nextMins === 0) {
      onChange(60);
      return;
    }
    onChange(hours * 60 + nextMins);
  };

  return (
    <div className="flex items-center justify-between gap-2 bg-white dark:bg-gray-800 px-3 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700">
      <span className="text-xs font-bold text-gray-600 dark:text-gray-300 whitespace-nowrap shrink-0">
        1枠の長さ
      </span>
      <div className="flex items-center gap-1.5 shrink-0">
        <select
          aria-label="時間"
          value={hours}
          onChange={e => handleHourChange(Number(e.target.value))}
          className="bg-gray-50 dark:bg-gray-700/80 border border-gray-200 dark:border-gray-600 rounded-md px-2 py-1 text-sm font-bold text-gray-800 dark:text-gray-100 outline-none focus:ring-1 focus:ring-blue-500 text-center"
        >
          {HOUR_OPTIONS.map(h => (
            <option key={h} value={h}>
              {h}
            </option>
          ))}
        </select>
        <span className="text-xs font-bold text-gray-500 dark:text-gray-400">時間</span>
        <select
          aria-label="分"
          value={mins}
          onChange={e => handleMinChange(Number(e.target.value))}
          className="bg-gray-50 dark:bg-gray-700/80 border border-gray-200 dark:border-gray-600 rounded-md px-2 py-1 text-sm font-bold text-gray-800 dark:text-gray-100 outline-none focus:ring-1 focus:ring-blue-500 text-center"
        >
          {minOptions.map(m => (
            <option key={m} value={m}>
              {String(m).padStart(2, '0')}
            </option>
          ))}
        </select>
        <span className="text-xs font-bold text-gray-500 dark:text-gray-400">分</span>
      </div>
    </div>
  );
}
