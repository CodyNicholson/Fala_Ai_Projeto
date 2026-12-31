import {
  type SrsCardState,
  type SrsQuality,
  computeNextSrsState,
  createInitialSrsState,
} from './sm2Scheduler';

export type SqliteBindValue = string | number | null | boolean | Uint8Array;

export interface SqliteAdapter {
  execAsync(source: string): Promise<void>;
  runAsync(source: string, ...params: SqliteBindValue[]): Promise<unknown>;
  getFirstAsync<T>(source: string, ...params: SqliteBindValue[]): Promise<T | null>;
  getAllAsync<T>(source: string, ...params: SqliteBindValue[]): Promise<T[]>;
}

interface SrsRow {
  card_id: string;
  repetitions: number;
  interval_days: number;
  ease_factor: number;
  lapses: number;
  due_at_ms: number;
  last_reviewed_at_ms: number | null;
  last_quality: number | null;
}

function mapRowToState(row: SrsRow): SrsCardState {
  return {
    cardId: row.card_id,
    repetitions: row.repetitions,
    intervalDays: row.interval_days,
    easeFactor: row.ease_factor,
    lapses: row.lapses,
    dueAtMs: row.due_at_ms,
    lastReviewedAtMs: row.last_reviewed_at_ms,
    lastQuality: row.last_quality === null ? null : (row.last_quality as SrsQuality),
  };
}

export class SrsRepository {
  constructor(private readonly db: SqliteAdapter) {}

  async init(): Promise<void> {
    await this.db.execAsync(`
      CREATE TABLE IF NOT EXISTS srs_cards (
        card_id TEXT PRIMARY KEY NOT NULL,
        repetitions INTEGER NOT NULL,
        interval_days INTEGER NOT NULL,
        ease_factor REAL NOT NULL,
        lapses INTEGER NOT NULL,
        due_at_ms INTEGER NOT NULL,
        last_reviewed_at_ms INTEGER,
        last_quality INTEGER
      );
      CREATE INDEX IF NOT EXISTS idx_srs_cards_due_at ON srs_cards(due_at_ms);
    `);
  }

  async getCardState(cardId: string): Promise<SrsCardState | null> {
    const row = await this.db.getFirstAsync<SrsRow>(
      `SELECT card_id, repetitions, interval_days, ease_factor, lapses, due_at_ms, last_reviewed_at_ms, last_quality
       FROM srs_cards
       WHERE card_id = ?`,
      cardId
    );
    return row ? mapRowToState(row) : null;
  }

  async saveCardState(state: SrsCardState): Promise<void> {
    await this.db.runAsync(
      `INSERT INTO srs_cards (
         card_id, repetitions, interval_days, ease_factor, lapses, due_at_ms, last_reviewed_at_ms, last_quality
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(card_id) DO UPDATE SET
         repetitions = excluded.repetitions,
         interval_days = excluded.interval_days,
         ease_factor = excluded.ease_factor,
         lapses = excluded.lapses,
         due_at_ms = excluded.due_at_ms,
         last_reviewed_at_ms = excluded.last_reviewed_at_ms,
         last_quality = excluded.last_quality`,
      state.cardId,
      state.repetitions,
      state.intervalDays,
      state.easeFactor,
      state.lapses,
      state.dueAtMs,
      state.lastReviewedAtMs,
      state.lastQuality
    );
  }

  async recordReview(
    cardId: string,
    quality: SrsQuality,
    nowMs: number = Date.now()
  ): Promise<SrsCardState> {
    const current = (await this.getCardState(cardId)) ?? createInitialSrsState(cardId, nowMs);
    const next = computeNextSrsState(current, quality, nowMs);
    await this.saveCardState(next);
    return next;
  }

  async getDueCards(nowMs: number = Date.now()): Promise<SrsCardState[]> {
    const rows = await this.db.getAllAsync<SrsRow>(
      `SELECT card_id, repetitions, interval_days, ease_factor, lapses, due_at_ms, last_reviewed_at_ms, last_quality
       FROM srs_cards
       WHERE due_at_ms <= ?
       ORDER BY due_at_ms ASC`,
      nowMs
    );
    return rows.map(mapRowToState);
  }

  async getDueCount(nowMs: number = Date.now()): Promise<number> {
    const row = await this.db.getFirstAsync<{ count: number }>(
      `SELECT COUNT(*) AS count FROM srs_cards WHERE due_at_ms <= ?`,
      nowMs
    );
    return row?.count ?? 0;
  }

  async getAllStates(): Promise<SrsCardState[]> {
    const rows = await this.db.getAllAsync<SrsRow>(
      `SELECT card_id, repetitions, interval_days, ease_factor, lapses, due_at_ms, last_reviewed_at_ms, last_quality
       FROM srs_cards
       ORDER BY card_id ASC`
    );
    return rows.map(mapRowToState);
  }
}
