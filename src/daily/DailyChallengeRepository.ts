import type { SqliteAdapter } from '../srs/SrsRepository';

export const MAX_STREAK_FREEZES = 3;
export const FREEZE_MILESTONE_DAYS = 7;
export const DEFAULT_FREEZES = 1;

export interface DailyStreakRecord {
  currentStreak: number;
  longestStreak: number;
  freezesAvailable: number;
  lastCompletedDayKey: string | null;
}

export interface DailyStatusView {
  todayKey: string;
  dailyCardId: string;
  completedToday: boolean;
  currentStreak: number;
  longestStreak: number;
  freezesAvailable: number;
  freezeProtected: boolean;
  streakBroken: boolean;
  lastCompletedDayKey: string | null;
}

interface StreakRow {
  current_streak: number;
  longest_streak: number;
  freezes_available: number;
  last_completed_day_key: string | null;
}

export function createInitialStreakRecord(): DailyStreakRecord {
  return {
    currentStreak: 0,
    longestStreak: 0,
    freezesAvailable: DEFAULT_FREEZES,
    lastCompletedDayKey: null,
  };
}

export function toLocalDayKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseLocalDayKey(dayKey: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dayKey);
  if (!match) {
    throw new Error(`Invalid local day key "${dayKey}". Expected YYYY-MM-DD.`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  return new Date(year, month - 1, day, 12, 0, 0, 0);
}

/**
 * Computes integer calendar-day difference (toDayKey - fromDayKey) using
 * UTC midnights constructed from the local calendar date components so DST
 * transitions (23h / 25h days) never cause off-by-one streak errors.
 */
export function diffLocalDays(fromDayKey: string, toDayKey: string): number {
  const fromMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fromDayKey);
  const toMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(toDayKey);
  if (!fromMatch || !toMatch) {
    throw new Error(`Invalid day key passed to diffLocalDays: "${fromDayKey}", "${toDayKey}".`);
  }
  const fromUtc = Date.UTC(Number(fromMatch[1]), Number(fromMatch[2]) - 1, Number(fromMatch[3]));
  const toUtc = Date.UTC(Number(toMatch[1]), Number(toMatch[2]) - 1, Number(toMatch[3]));
  return Math.round((toUtc - fromUtc) / 86_400_000);
}

export function computeStreakOnRead(
  state: DailyStreakRecord,
  todayKey: string,
  dailyCardId: string
): DailyStatusView {
  if (!state.lastCompletedDayKey) {
    return {
      todayKey,
      dailyCardId,
      completedToday: false,
      currentStreak: 0,
      longestStreak: state.longestStreak,
      freezesAvailable: state.freezesAvailable,
      freezeProtected: false,
      streakBroken: false,
      lastCompletedDayKey: null,
    };
  }

  const diff = diffLocalDays(state.lastCompletedDayKey, todayKey);
  if (diff <= 0) {
    return {
      todayKey,
      dailyCardId,
      completedToday: diff === 0,
      currentStreak: state.currentStreak,
      longestStreak: state.longestStreak,
      freezesAvailable: state.freezesAvailable,
      freezeProtected: false,
      streakBroken: false,
      lastCompletedDayKey: state.lastCompletedDayKey,
    };
  }

  if (diff === 1) {
    return {
      todayKey,
      dailyCardId,
      completedToday: false,
      currentStreak: state.currentStreak,
      longestStreak: state.longestStreak,
      freezesAvailable: state.freezesAvailable,
      freezeProtected: false,
      streakBroken: false,
      lastCompletedDayKey: state.lastCompletedDayKey,
    };
  }

  if (diff === 2 && state.freezesAvailable > 0) {
    return {
      todayKey,
      dailyCardId,
      completedToday: false,
      currentStreak: state.currentStreak,
      longestStreak: state.longestStreak,
      freezesAvailable: state.freezesAvailable,
      freezeProtected: true,
      streakBroken: false,
      lastCompletedDayKey: state.lastCompletedDayKey,
    };
  }

  return {
    todayKey,
    dailyCardId,
    completedToday: false,
    currentStreak: 0,
    longestStreak: state.longestStreak,
    freezesAvailable: state.freezesAvailable,
    freezeProtected: false,
    streakBroken: true,
    lastCompletedDayKey: state.lastCompletedDayKey,
  };
}

export function computeStreakOnCompletion(
  state: DailyStreakRecord,
  todayKey: string
): DailyStreakRecord {
  if (!state.lastCompletedDayKey) {
    return {
      currentStreak: 1,
      longestStreak: Math.max(state.longestStreak, 1),
      freezesAvailable: state.freezesAvailable,
      lastCompletedDayKey: todayKey,
    };
  }

  const diff = diffLocalDays(state.lastCompletedDayKey, todayKey);

  // Same-day or clock-backwards guard: keep completion idempotent.
  if (diff <= 0) {
    return { ...state };
  }

  let currentStreak = 1;
  let freezesAvailable = state.freezesAvailable;

  if (diff === 1) {
    currentStreak = state.currentStreak + 1;
  } else if (diff === 2 && freezesAvailable > 0) {
    freezesAvailable -= 1;
    currentStreak = state.currentStreak + 1;
  } else {
    currentStreak = 1;
  }

  if (currentStreak > 0 && currentStreak % FREEZE_MILESTONE_DAYS === 0) {
    freezesAvailable = Math.min(MAX_STREAK_FREEZES, freezesAvailable + 1);
  }

  return {
    currentStreak,
    longestStreak: Math.max(state.longestStreak, currentStreak),
    freezesAvailable,
    lastCompletedDayKey: todayKey,
  };
}

export function pickDailyCardId(cardIds: string[], dayKey: string): string {
  if (cardIds.length === 0) {
    throw new Error('Cannot pick a daily card from an empty card list.');
  }
  let hash = 0;
  for (let i = 0; i < dayKey.length; i += 1) {
    hash = (hash * 31 + dayKey.charCodeAt(i)) >>> 0;
  }
  return cardIds[hash % cardIds.length];
}

export class DailyChallengeRepository {
  constructor(private readonly db: SqliteAdapter) {}

  async init(): Promise<void> {
    await this.db.execAsync(`
      CREATE TABLE IF NOT EXISTS daily_streak (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        current_streak INTEGER NOT NULL,
        longest_streak INTEGER NOT NULL,
        freezes_available INTEGER NOT NULL,
        last_completed_day_key TEXT
      );
      CREATE TABLE IF NOT EXISTS daily_completions (
        day_key TEXT PRIMARY KEY NOT NULL,
        card_id TEXT NOT NULL,
        completed_at_ms INTEGER NOT NULL
      );
    `);

    await this.db.runAsync(
      `INSERT OR IGNORE INTO daily_streak (
         id, current_streak, longest_streak, freezes_available, last_completed_day_key
       ) VALUES (1, 0, 0, ?, NULL)`,
      DEFAULT_FREEZES
    );
  }

  private async readStreakRecord(): Promise<DailyStreakRecord> {
    const row = await this.db.getFirstAsync<StreakRow>(
      `SELECT current_streak, longest_streak, freezes_available, last_completed_day_key
       FROM daily_streak
       WHERE id = 1`
    );
    if (!row) {
      return createInitialStreakRecord();
    }
    return {
      currentStreak: row.current_streak,
      longestStreak: row.longest_streak,
      freezesAvailable: row.freezes_available,
      lastCompletedDayKey: row.last_completed_day_key,
    };
  }

  private async writeStreakRecord(record: DailyStreakRecord): Promise<void> {
    await this.db.runAsync(
      `INSERT INTO daily_streak (
         id, current_streak, longest_streak, freezes_available, last_completed_day_key
       ) VALUES (1, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         current_streak = excluded.current_streak,
         longest_streak = excluded.longest_streak,
         freezes_available = excluded.freezes_available,
         last_completed_day_key = excluded.last_completed_day_key`,
      record.currentStreak,
      record.longestStreak,
      record.freezesAvailable,
      record.lastCompletedDayKey
    );
  }

  async getStatus(allCardIds: string[], now: Date = new Date()): Promise<DailyStatusView> {
    const todayKey = toLocalDayKey(now);
    const dailyCardId = pickDailyCardId(allCardIds, todayKey);
    const record = await this.readStreakRecord();
    const completion = await this.db.getFirstAsync<{ day_key: string }>(
      `SELECT day_key FROM daily_completions WHERE day_key = ?`,
      todayKey
    );
    const status = computeStreakOnRead(record, todayKey, dailyCardId);
    return {
      ...status,
      completedToday: Boolean(completion) || status.completedToday,
    };
  }

  async recordCompletion(
    cardId: string,
    allCardIds: string[],
    now: Date = new Date()
  ): Promise<DailyStatusView> {
    const todayKey = toLocalDayKey(now);
    const dailyCardId = pickDailyCardId(allCardIds, todayKey);
    const current = await this.readStreakRecord();
    const next = computeStreakOnCompletion(current, todayKey);

    await this.db.runAsync(
      `INSERT OR IGNORE INTO daily_completions (day_key, card_id, completed_at_ms)
       VALUES (?, ?, ?)`,
      todayKey,
      cardId,
      now.getTime()
    );
    await this.writeStreakRecord(next);

    const status = computeStreakOnRead(next, todayKey, dailyCardId);
    return {
      ...status,
      completedToday: true,
    };
  }
}
