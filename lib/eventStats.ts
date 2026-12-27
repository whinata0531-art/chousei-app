import type { AggregatedSlot, MatrixData, Slot } from '@/app/types';

export type ResponseSummaryRow = {
  id: string;
  guest_id: string;
  guest_name: string;
};

export type AvailabilityRow = {
  response_id: string;
  slot_id: string;
  status: string;
};

/**
 * 回答データから枠ごとの集計と回答者マトリックスを 1 パス（O(N + M)）で構築する
 */
export function buildEventStats(
  slots: Slot[],
  responses: ResponseSummaryRow[],
  avails: AvailabilityRow[]
): { aggregated: AggregatedSlot[]; matrix: MatrixData[] } {
  const slotCounts = new Map<string, { maru: number; sankaku: number; batsu: number; total: number }>();
  const answersByResponse = new Map<string, Record<string, string>>();

  for (let i = 0; i < avails.length; i++) {
    const a = avails[i];

    let count = slotCounts.get(a.slot_id);
    if (!count) {
      count = { maru: 0, sankaku: 0, batsu: 0, total: 0 };
      slotCounts.set(a.slot_id, count);
    }
    count.total += 1;
    if (a.status === 'maru') count.maru += 1;
    else if (a.status === 'sankaku') count.sankaku += 1;
    else if (a.status === 'batsu') count.batsu += 1;

    let userAnswers = answersByResponse.get(a.response_id);
    if (!userAnswers) {
      userAnswers = {};
      answersByResponse.set(a.response_id, userAnswers);
    }
    userAnswers[a.slot_id] = a.status;
  }

  const aggregated: AggregatedSlot[] = slots.map((slot, index) => {
    const count = slotCounts.get(slot.id);
    return {
      ...slot,
      maru: count?.maru ?? 0,
      sankaku: count?.sankaku ?? 0,
      batsu: count?.batsu ?? 0,
      total: count?.total ?? 0,
      originalIndex: index,
    };
  });

  const matrix: MatrixData[] = responses.map(res => ({
    guestId: res.guest_id,
    guestName: res.guest_name,
    answers: answersByResponse.get(res.id) ?? {},
  }));

  return { aggregated, matrix };
}
