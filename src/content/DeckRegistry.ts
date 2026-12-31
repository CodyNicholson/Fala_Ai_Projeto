import cumprimentosDeck from './decks/cumprimentos.json';
import naoEntendiDeck from './decks/nao_entendi.json';
import reacoesDeck from './decks/reacoes.json';
import padariaBotafogoDeck from './decks/padaria_botafogo.json';
import mercadoPixDeck from './decks/mercado_pix.json';
import restauranteBarDeck from './decks/restaurante_bar.json';
import whatsappPlanosDeck from './decks/whatsapp_planos.json';
import papoDiaADiaDeck from './decks/papo_dia_a_dia.json';
import ruaOnibusDeck from './decks/rua_onibus.json';
import uberTransitDeck from './decks/uber_transit.json';
import casaPortariaDeck from './decks/casa_portaria.json';
import farmaciaSaudeDeck from './decks/farmacia_saude.json';
import {
  type DeckValidationResult,
  type ScenarioCard,
  type ScenarioDeck,
  validateScenarioDeck,
} from './scenarioValidator';

export const AUDIO_ASSET_KEYS = [
  'cumprimentos_01_prompt',
  'cumprimentos_02_prompt',
  'cumprimentos_03_prompt',
  'cumprimentos_04_prompt',
  'cumprimentos_05_curveball',
  'cumprimentos_06_prompt',
  'cumprimentos_07_prompt',
  'nao_entendi_01_prompt',
  'nao_entendi_02_curveball',
  'nao_entendi_03_prompt',
  'nao_entendi_04_prompt',
  'nao_entendi_05_prompt',
  'nao_entendi_06_curveball',
  'reacoes_01_prompt',
  'reacoes_02_curveball',
  'reacoes_03_prompt',
  'reacoes_04_curveball',
  'reacoes_05_prompt',
  'reacoes_06_prompt',
  'reacoes_07_prompt',
  'reacoes_08_prompt',
  'padaria_01_prompt',
  'padaria_02_curveball',
  'padaria_03_prompt',
  'padaria_04_prompt',
  'padaria_05_prompt',
  'padaria_06_curveball',
  'mercado_01_prompt',
  'mercado_02_prompt',
  'mercado_03_prompt',
  'mercado_04_prompt',
  'mercado_05_curveball',
  'mercado_06_prompt',
  'restaurante_01_prompt',
  'restaurante_02_prompt',
  'restaurante_03_prompt',
  'restaurante_04_curveball',
  'restaurante_05_prompt',
  'restaurante_06_prompt',
  'whatsapp_01_prompt',
  'whatsapp_02_prompt',
  'whatsapp_03_prompt',
  'whatsapp_04_curveball',
  'whatsapp_05_prompt',
  'whatsapp_06_prompt',
  'papo_01_prompt',
  'papo_02_prompt',
  'papo_03_curveball',
  'papo_04_prompt',
  'papo_05_prompt',
  'papo_06_curveball',
  'rua_01_prompt',
  'rua_02_curveball',
  'rua_03_prompt',
  'rua_04_prompt',
  'rua_05_curveball',
  'rua_06_prompt',
  'uber_01_prompt',
  'uber_02_curveball',
  'uber_03_prompt',
  'uber_04_prompt',
  'uber_05_curveball',
  'uber_06_prompt',
  'casa_01_prompt',
  'casa_02_curveball',
  'casa_03_prompt',
  'casa_04_prompt',
  'casa_05_prompt',
  'casa_06_prompt',
  'farmacia_01_prompt',
  'farmacia_02_curveball',
  'farmacia_03_prompt',
  'farmacia_04_prompt',
  'farmacia_05_prompt',
  'farmacia_06_curveball',
] as const;

export type AudioAssetKey = (typeof AUDIO_ASSET_KEYS)[number];

export const AUDIO_ASSET_KEY_SET: ReadonlySet<string> = new Set<string>(AUDIO_ASSET_KEYS);

/** Shown on the home screen in this order: the most frequent everyday situations first. */
const REGISTERED_DECKS: ScenarioDeck[] = [
  cumprimentosDeck as ScenarioDeck,
  naoEntendiDeck as ScenarioDeck,
  reacoesDeck as ScenarioDeck,
  padariaBotafogoDeck as ScenarioDeck,
  mercadoPixDeck as ScenarioDeck,
  restauranteBarDeck as ScenarioDeck,
  whatsappPlanosDeck as ScenarioDeck,
  papoDiaADiaDeck as ScenarioDeck,
  ruaOnibusDeck as ScenarioDeck,
  uberTransitDeck as ScenarioDeck,
  casaPortariaDeck as ScenarioDeck,
  farmaciaSaudeDeck as ScenarioDeck,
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
