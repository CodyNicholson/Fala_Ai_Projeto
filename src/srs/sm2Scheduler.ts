export type SrsQuality = 0 | 1 | 2 | 3 | 4 | 5;

export interface SrsCardState {
  cardId: string;
  repetitions: number;
  intervalDays: number;
  easeFactor: number;
  lapses: number;
  dueAtMs: number;
  lastReviewedAtMs: number | null;
  lastQuality: SrsQuality | null;
}

export const DAY_MS = 86_400_000;
export const DEFAULT_EASE_FACTOR = 2.5;
export const MIN_EASE_FACTOR = 1.3;

export function createInitialSrsState(cardId: string, nowMs: number = Date.now()): SrsCardState {
  return {
    cardId,
    repetitions: 0,
    intervalDays: 0,
    easeFactor: DEFAULT_EASE_FACTOR,
    lapses: 0,
    dueAtMs: nowMs,
    lastReviewedAtMs: null,
    lastQuality: null,
  };
}

export function computeNextSrsState(
  prev: SrsCardState,
  quality: SrsQuality,
  nowMs: number = Date.now()
): SrsCardState {
  const clampedQuality = Math.max(0, Math.min(5, Math.round(quality))) as SrsQuality;

  let repetitions = prev.repetitions;
  let intervalDays = prev.intervalDays;
  let lapses = prev.lapses;

  // Classic SM-2 ease-factor update with 1.3 floor.
  const delta = 5 - clampedQuality;
  const rawEaseFactor = prev.easeFactor + (0.1 - delta * (0.08 + delta * 0.02));
  const easeFactor = Number(Math.max(MIN_EASE_FACTOR, rawEaseFactor).toFixed(4));

  if (clampedQuality < 3) {
    repetitions = 0;
    intervalDays = 1;
    lapses = prev.lapses + 1;
  } else {
    if (prev.repetitions === 0) {
      intervalDays = 1;
    } else if (prev.repetitions === 1) {
      intervalDays = 6;
    } else {
      intervalDays = Math.max(1, Math.round(prev.intervalDays * easeFactor));
    }
    repetitions = prev.repetitions + 1;
  }

  return {
    cardId: prev.cardId,
    repetitions,
    intervalDays,
    easeFactor,
    lapses,
    dueAtMs: nowMs + intervalDays * DAY_MS,
    lastReviewedAtMs: nowMs,
    lastQuality: clampedQuality,
  };
}

export function isCardDue(state: SrsCardState, nowMs: number = Date.now()): boolean {
  return state.dueAtMs <= nowMs;
}
