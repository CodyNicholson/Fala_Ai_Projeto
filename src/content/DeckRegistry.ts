import padariaDeck from './decks/padaria_botafogo.json';
import uberDeck from './decks/uber_transit.json';
import farmaciaDeck from './decks/farmacia_saude.json';
import {
  type DeckValidationResult,
  type ScenarioCard,
  type ScenarioDeck,
  validateScenarioDeck,
} from './scenarioValidator';

export const AUDIO_ASSET_KEYS = [
  'padaria_01_prompt',
  'padaria_02_curveball',
  'uber_01_prompt',
  'uber_02_curveball',
  'farmacia_01_prompt',
  'farmacia_02_curveball',
] as const;

export type AudioAssetKey = (typeof AUDIO_ASSET_KEYS)[number];

export const AUDIO_ASSET_KEY_SET: ReadonlySet<string> = new Set<string>(AUDIO_ASSET_KEYS);

const REGISTERED_DECKS: ScenarioDeck[] = [
  padariaDeck as ScenarioDeck,
  uberDeck as ScenarioDeck,
  farmaciaDeck as ScenarioDeck,
];

export function getAllDecks(): ScenarioDeck[] {
  return REGISTERED_DECKS;
}

export function getDeckById(deckId: string): ScenarioDeck | undefined {
  return REGISTERED_DECKS.find((deck) => deck.id === deckId);
}

export function getAllCards(): ScenarioCard[] {
  return REGISTERED_DECKS.flatMap((deck) => deck.cards);
}

export function getCardById(cardId: string): ScenarioCard | undefined {
  for (const deck of REGISTERED_DECKS) {
    const match = deck.cards.find((card) => card.id === cardId);
    if (match) return match;
  }
  return undefined;
}

export function getCurveballCard(card: ScenarioCard): ScenarioCard | undefined {
  if (!card.curveballNextId) return undefined;
  const deck = getDeckById(card.deckId);
  return deck?.cards.find((candidate) => candidate.id === card.curveballNextId);
}

export function getMissingAudioKeys(assetMap: Record<string, unknown>): string[] {
  return AUDIO_ASSET_KEYS.filter((key) => !(key in assetMap) || assetMap[key] == null);
}

export function validateAllRegisteredDecks(
  availableAudioKeys: ReadonlySet<string> = AUDIO_ASSET_KEY_SET
): Record<string, DeckValidationResult> {
  const results: Record<string, DeckValidationResult> = {};
  for (const deck of REGISTERED_DECKS) {
    results[deck.id] = validateScenarioDeck(deck, availableAudioKeys);
  }
  return results;
}
