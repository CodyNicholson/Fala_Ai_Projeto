import { describe, expect, it } from 'vitest';
import {
  AUDIO_ASSET_KEYS,
  AUDIO_ASSET_KEY_SET,
  getAllCards,
  getAllDecks,
  getCardById,
  getCurveballCard,
  getMissingAudioKeys,
  validateAllRegisteredDecks,
} from '../content/DeckRegistry';
import { type ScenarioDeck, validateScenarioDeck } from '../content/scenarioValidator';
import {
  type DailyStreakRecord,
  computeStreakOnCompletion,
  computeStreakOnRead,
  createInitialStreakRecord,
  diffLocalDays,
  pickDailyCardId,
  toLocalDayKey,
} from '../daily/DailyChallengeRepository';
import { normalizePtBr, scorePhraseAttempt } from '../speech/ptBrScoring';
import {
  DAY_MS,
  MIN_EASE_FACTOR,
  computeNextSrsState,
  createInitialSrsState,
  isCardDue,
} from '../srs/sm2Scheduler';

describe('ptBrScoring', () => {
  it('normalizes diacritics, cedilla, punctuation, hyphens, casing, and whitespace', () => {
    expect(normalizePtBr('  Café-com-leite, pães de queijo?!  ')).toBe(
      'cafe com leite paes de queijo'
    );
    expect(normalizePtBr('Ação — coração; NÃO!')).toBe('acao coracao nao');
  });

  it('scores exact and diacritic-insensitive matches as passing with quality 5', () => {
    const result = scorePhraseAttempt('um cafe com leite e dois paes de queijo por favor', [
      'Um café com leite e dois pães de queijo, por favor',
    ]);
    expect(result.passed).toBe(true);
    expect(result.score).toBe(1);
    expect(result.quality).toBe(5);
    expect(result.shortPhraseGuardTriggered).toBe(false);
    expect(result.missingWords).toEqual([]);
  });

  it('accepts the best matching variant among acceptedVariants', () => {
    const result = scorePhraseAttempt('me ve um cafe com leite e dois paes de queijo por favor', [
      'Um café com leite e dois pães de queijo, por favor',
      'Me vê um café com leite e dois pães de queijo, por favor',
    ]);
    expect(result.passed).toBe(true);
    expect(result.score).toBe(1);
    expect(result.matchedPhrase).toBe('Me vê um café com leite e dois pães de queijo, por favor');
  });

  it('enforces the 1-word target guard', () => {
    const exact = scorePhraseAttempt('obrigado', ['obrigado']);
    expect(exact.passed).toBe(true);
    expect(exact.score).toBe(1);
    expect(exact.shortPhraseGuardTriggered).toBe(false);

    const fuzzyLong = scorePhraseAttempt('obrigada', ['obrigado']);
    expect(fuzzyLong.passed).toBe(true);
    expect(fuzzyLong.shortPhraseGuardTriggered).toBe(false);

    const extraWord = scorePhraseAttempt('obrigado meu amigo', ['obrigado']);
    expect(extraWord.passed).toBe(false);
    expect(extraWord.shortPhraseGuardTriggered).toBe(true);

    const wrongShortWord = scorePhraseAttempt('si', ['sim']);
    expect(wrongShortWord.passed).toBe(false);
    expect(wrongShortWord.shortPhraseGuardTriggered).toBe(true);
  });

  it('enforces the 2-word target guard (saying "bom" must not pass "bom dia")', () => {
    const partial = scorePhraseAttempt('bom', ['bom dia']);
    expect(partial.passed).toBe(false);
    expect(partial.shortPhraseGuardTriggered).toBe(true);
    expect(partial.score).toBeLessThan(0.78);

    const complete = scorePhraseAttempt('Bom dia!', ['bom dia']);
    expect(complete.passed).toBe(true);
    expect(complete.score).toBe(1);
    expect(complete.shortPhraseGuardTriggered).toBe(false);
  });

  it('blocks 1–2 word fragments from passing longer sentences', () => {
    const result = scorePhraseAttempt('por favor', [
      'Um café com leite e dois pães de queijo, por favor',
    ]);
    expect(result.passed).toBe(false);
    expect(result.shortPhraseGuardTriggered).toBe(true);
    expect(result.score).toBeLessThan(0.78);
    expect(result.quality).toBeLessThan(3);
  });

  it('maps partial and failing attempts to SM-2 qualities below 3', () => {
    const empty = scorePhraseAttempt('   ', ['Tudo bem, eu levo um pão na chapa então']);
    expect(empty.passed).toBe(false);
    expect(empty.score).toBe(0);
    expect(empty.quality).toBe(0);

    const partial = scorePhraseAttempt('um cafe com leite', [
      'Um café com leite e dois pães de queijo, por favor',
    ]);
    expect(partial.passed).toBe(false);
    expect(partial.quality).toBeLessThan(3);
    expect(partial.missingWords.length).toBeGreaterThan(0);
  });
});

describe('sm2Scheduler', () => {
  it('advances intervals 1 -> 6 -> round(6 * easeFactor) on successful reviews', () => {
    const t0 = 1_700_000_000_000;
    const initial = createInitialSrsState('padaria_01', t0);
    expect(isCardDue(initial, t0)).toBe(true);

    const r1 = computeNextSrsState(initial, 4, t0);
    expect(r1.repetitions).toBe(1);
    expect(r1.intervalDays).toBe(1);
    expect(r1.lapses).toBe(0);
    expect(r1.dueAtMs).toBe(t0 + DAY_MS);
    expect(isCardDue(r1, t0 + DAY_MS - 1)).toBe(false);
    expect(isCardDue(r1, t0 + DAY_MS)).toBe(true);

    const r2 = computeNextSrsState(r1, 4, t0 + DAY_MS);
    expect(r2.repetitions).toBe(2);
    expect(r2.intervalDays).toBe(6);

    const r3 = computeNextSrsState(r2, 5, t0 + 7 * DAY_MS);
    expect(r3.repetitions).toBe(3);
    expect(r3.intervalDays).toBe(Math.round(6 * r3.easeFactor));
  });

  it('resets repetitions and increments lapses on failure', () => {
    const t0 = 1_700_000_000_000;
    let state = createInitialSrsState('uber_01', t0);
    state = computeNextSrsState(state, 5, t0);
    state = computeNextSrsState(state, 5, t0 + DAY_MS);
    expect(state.repetitions).toBe(2);

    const failed = computeNextSrsState(state, 1, t0 + 7 * DAY_MS);
    expect(failed.repetitions).toBe(0);
    expect(failed.intervalDays).toBe(1);
    expect(failed.lapses).toBe(1);
    expect(failed.lastQuality).toBe(1);
  });

  it('never drops easeFactor below 1.3', () => {
    const t0 = 1_700_000_000_000;
    let state = createInitialSrsState('farmacia_01', t0);
    for (let i = 0; i < 15; i += 1) {
      state = computeNextSrsState(state, 0, t0 + i * DAY_MS);
    }
    expect(state.easeFactor).toBe(MIN_EASE_FACTOR);
  });
});

describe('scenarioValidator & DeckRegistry', () => {
  it('validates every registered deck and audio key', () => {
    const decks = getAllDecks();
    expect(decks).toHaveLength(12);
    expect(getAllCards()).toHaveLength(75);
    expect(AUDIO_ASSET_KEYS).toHaveLength(75);

    const results = validateAllRegisteredDecks(AUDIO_ASSET_KEY_SET);
    for (const [deckId, result] of Object.entries(results)) {
      expect(result.valid, `Deck ${deckId} errors: ${result.errors.join('; ')}`).toBe(true);
    }

    const firstPadaria = getCardById('padaria_01');
    expect(firstPadaria && getCurveballCard(firstPadaria)?.id).toBe('padaria_02');

    const fullAssetMap = Object.fromEntries(AUDIO_ASSET_KEYS.map((key) => [key, 1]));
    expect(getMissingAudioKeys(fullAssetMap)).toEqual([]);
    expect(getMissingAudioKeys({ padaria_01_prompt: 1 })).toHaveLength(
      AUDIO_ASSET_KEYS.length - 1
    );
  });

  it('rejects duplicate ids, broken curveballNextId, self-loops, cycles, missing audio, and mismatched chunks', () => {
    const badDeck: ScenarioDeck = {
      id: 'bad_deck',
      title: 'Bad',
      subtitle: 'Bad deck',
      context: 'Invalid',
      emoji: '⚠️',
      cards: [
        {
          id: 'c1',
          deckId: 'bad_deck',
          speaker: 'A',
          promptPt: 'Oi',
          promptEn: 'Hi',
          audioKey: 'missing_audio',
          targetPt: 'Tudo bem com você',
          acceptedVariants: [],
          tapToBuildChunks: ['Tudo', 'errado'],
          hintEn: 'Say hi',
          difficulty: 1,
          curveballNextId: 'c1',
        },
        {
          id: 'c2',
          deckId: 'bad_deck',
          speaker: 'A',
          promptPt: 'Oi',
          promptEn: 'Hi',
          audioKey: 'padaria_01_prompt',
          targetPt: 'Sim por favor',
          acceptedVariants: [],
          tapToBuildChunks: ['Sim', 'por favor'],
          hintEn: 'Say yes',
          difficulty: 1,
          curveballNextId: 'non_existent',
        },
        {
          id: 'c2',
          deckId: 'bad_deck',
          speaker: 'A',
          promptPt: 'Oi',
          promptEn: 'Hi',
          audioKey: 'padaria_01_prompt',
          targetPt: 'Sim por favor',
          acceptedVariants: [],
          tapToBuildChunks: ['Sim', 'por favor'],
          hintEn: 'Say yes',
          difficulty: 1,
        },
      ],
    };

    const result = validateScenarioDeck(badDeck, AUDIO_ASSET_KEY_SET);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.includes('Duplicate card id'))).toBe(true);
    expect(result.errors.some((e) => e.includes('unknown audioKey'))).toBe(true);
    expect(result.errors.some((e) => e.includes('tapToBuildChunks'))).toBe(true);
    expect(result.errors.some((e) => e.includes('to itself'))).toBe(true);
    expect(result.errors.some((e) => e.includes('missing curveballNextId'))).toBe(true);
  });

  it('rejects a 2-node curveball cycle', () => {
    const cycleDeck: ScenarioDeck = {
      id: 'cycle_deck',
      title: 'Cycle',
      subtitle: 'Cycle deck',
      context: 'Cycle test',
      emoji: '🔁',
      cards: [
        {
          id: 'a',
          deckId: 'cycle_deck',
          speaker: 'A',
          promptPt: 'Um',
          promptEn: 'One',
          audioKey: 'padaria_01_prompt',
          targetPt: 'Um dois',
          acceptedVariants: [],
          tapToBuildChunks: ['Um', 'dois'],
          hintEn: 'One two',
          difficulty: 1,
          curveballNextId: 'b',
        },
        {
          id: 'b',
          deckId: 'cycle_deck',
          speaker: 'B',
          promptPt: 'Dois',
          promptEn: 'Two',
          audioKey: 'padaria_02_curveball',
          targetPt: 'Três quatro',
          acceptedVariants: [],
          tapToBuildChunks: ['Três', 'quatro'],
          hintEn: 'Three four',
          difficulty: 1,
          curveballNextId: 'a',
        },
      ],
    };

    const result = validateScenarioDeck(cycleDeck, AUDIO_ASSET_KEY_SET);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.includes('cycle'))).toBe(true);
  });
});

describe('DailyChallengeRepository pure local-day & streak logic', () => {
  it('formats local day keys without UTC drift and diffs calendar days cleanly across DST', () => {
    const lateLocal = new Date(2026, 2, 7, 23, 45, 0);
    expect(toLocalDayKey(lateLocal)).toBe('2026-03-07');
    expect(diffLocalDays('2026-03-07', '2026-03-09')).toBe(2);
    expect(diffLocalDays('2026-10-31', '2026-11-02')).toBe(2);
  });

  it('tracks same-day idempotency, consecutive increments, freezes, resets, and 7-day freeze cap', () => {
    let record = createInitialStreakRecord();

    // First completion starts streak at 1.
    record = computeStreakOnCompletion(record, '2026-05-01');
    expect(record.currentStreak).toBe(1);
    expect(record.freezesAvailable).toBe(1);

    // Same-day completion is idempotent.
    record = computeStreakOnCompletion(record, '2026-05-01');
    expect(record.currentStreak).toBe(1);

    // Consecutive day increments.
    record = computeStreakOnCompletion(record, '2026-05-02');
    expect(record.currentStreak).toBe(2);

    // Missed 1 day (diff === 2) with freeze available: preview shows protected, completion consumes freeze.
    const previewProtected = computeStreakOnRead(record, '2026-05-04', 'padaria_01');
    expect(previewProtected.freezeProtected).toBe(true);
    expect(previewProtected.currentStreak).toBe(2);

    record = computeStreakOnCompletion(record, '2026-05-04');
    expect(record.currentStreak).toBe(3);
    expect(record.freezesAvailable).toBe(0);

    // Missed 1 day with 0 freezes resets streak on read and completion.
    const previewBroken = computeStreakOnRead(record, '2026-05-06', 'padaria_01');
    expect(previewBroken.streakBroken).toBe(true);
    expect(previewBroken.currentStreak).toBe(0);

    record = computeStreakOnCompletion(record, '2026-05-06');
    expect(record.currentStreak).toBe(1);
    expect(record.longestStreak).toBe(3);

    // Reaching a 7-day streak earns +1 freeze, capped at 3.
    let milestoneRecord: DailyStreakRecord = {
      currentStreak: 6,
      longestStreak: 6,
      freezesAvailable: 2,
      lastCompletedDayKey: '2026-06-06',
    };
    milestoneRecord = computeStreakOnCompletion(milestoneRecord, '2026-06-07');
    expect(milestoneRecord.currentStreak).toBe(7);
    expect(milestoneRecord.freezesAvailable).toBe(3);

    let cappedRecord: DailyStreakRecord = {
      currentStreak: 13,
      longestStreak: 13,
      freezesAvailable: 3,
      lastCompletedDayKey: '2026-06-13',
    };
    cappedRecord = computeStreakOnCompletion(cappedRecord, '2026-06-14');
    expect(cappedRecord.currentStreak).toBe(14);
    expect(cappedRecord.freezesAvailable).toBe(3);
  });

  it('picks daily card deterministically per day key', () => {
    const ids = ['padaria_01', 'padaria_02', 'uber_01', 'uber_02'];
    expect(pickDailyCardId(ids, '2026-12-29')).toBe(pickDailyCardId(ids, '2026-12-29'));
    expect(ids).toContain(pickDailyCardId(ids, '2026-12-29'));
  });
});
