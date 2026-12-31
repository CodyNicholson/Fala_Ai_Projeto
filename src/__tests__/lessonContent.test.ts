import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { AUDIO_ASSET_KEYS, getAllCards, getAllDecks } from '../content/DeckRegistry';
import { scorePhraseAttempt, tokenizePtBr } from '../speech/ptBrScoring';

const AUDIO_DIR = join(process.cwd(), 'assets', 'audio');

describe('lesson content', () => {
  it('bundles exactly one recording per card', () => {
    const cardKeys = getAllCards().map((card) => card.audioKey);
    expect([...cardKeys].sort()).toEqual([...AUDIO_ASSET_KEYS].sort());
    expect(new Set(cardKeys).size).toBe(cardKeys.length);

    const missing = AUDIO_ASSET_KEYS.filter((key) => !existsSync(join(AUDIO_DIR, `${key}.mp3`)));
    expect(missing).toEqual([]);
    expect(readdirSync(AUDIO_DIR).length).toBe(AUDIO_ASSET_KEYS.length);
  });

  it('keeps card ids unique across decks, since review history is stored by card id', () => {
    const ids = getAllCards().map((card) => card.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('places each curveball right after its opener, so jumping to it never skips a card', () => {
    for (const deck of getAllDecks()) {
      deck.cards.forEach((card, index) => {
        const next = deck.cards[index + 1];
        expect(card.curveballNextId, card.id).toBe(next?.isCurveball ? next.id : undefined);
      });
    }
  });

  it('accepts every listed answer, and keeps answers short enough to say in one breath', () => {
    for (const card of getAllCards()) {
      const answers = [card.targetPt, ...card.acceptedVariants];
      for (const answer of answers) {
        expect(scorePhraseAttempt(answer, answers).passed, `${card.id}: ${answer}`).toBe(true);
      }
      expect(tokenizePtBr(card.targetPt).length, card.id).toBeLessThanOrEqual(11);
    }
  });
});
