import { Circle, Triangle, X } from 'lucide-react';
import { Status } from '@/app/types';

type Props = {
  status: Status;
  size?: number;
  className?: string;
};

export default function StatusMark({ status, size = 16, className = '' }: Props) {
  if (status === 'maru') {
    return (
      <Circle
        size={size}
        strokeWidth={2.6}
        aria-label="参加可能"
        className={`inline-block shrink-0 text-emerald-600 dark:text-emerald-400 ${className}`}
      />
    );
  }
  if (status === 'sankaku') {
    return (
      <Triangle
        size={size}
        strokeWidth={2.5}
        aria-label="調整可"
        className={`inline-block shrink-0 text-amber-500 dark:text-amber-400 ${className}`}
      />
    );
  }
  return (
    <X
      size={size}
      strokeWidth={2.8}
      aria-label="参加不可"
      className={`inline-block shrink-0 text-rose-500 dark:text-rose-400 ${className}`}
    />
  );
}
