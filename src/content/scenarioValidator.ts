import { normalizePtBr } from '../speech/ptBrScoring';

export interface ScenarioCard {
  id: string;
  deckId: string;
  speaker: string;
  promptPt: string;
  promptEn: string;
  audioKey: string;
  targetPt: string;
  acceptedVariants: string[];
  tapToBuildChunks: string[];
  distractorChunks?: string[];
  hintEn: string;
  difficulty: 1 | 2 | 3;
  isCurveball?: boolean;
  curveballNextId?: string;
}

export interface ScenarioDeck {
  id: string;
  title: string;
  subtitle: string;
  context: string;
  emoji: string;
  cards: ScenarioCard[];
}

export interface DeckValidationResult {
  valid: boolean;
  errors: string[];
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => isNonEmptyString(item));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function validateScenarioDeck(
  deck: unknown,
  availableAudioKeys?: ReadonlySet<string>
): DeckValidationResult {
  const errors: string[] = [];

  if (!isRecord(deck)) {
    return { valid: false, errors: ['Deck must be a non-null object.'] };
  }

  const requiredDeckFields = ['id', 'title', 'subtitle', 'context', 'emoji'] as const;
  for (const field of requiredDeckFields) {
    if (!isNonEmptyString(deck[field])) {
      errors.push(`Deck is missing non-empty string field "${field}".`);
    }
  }

  if (!Array.isArray(deck.cards) || deck.cards.length === 0) {
    errors.push('Deck "cards" must be a non-empty array.');
    return { valid: false, errors };
  }

  const deckId = isNonEmptyString(deck.id) ? deck.id : '';
  const seenIds = new Set<string>();
  const curveballEdges = new Map<string, string>();

  deck.cards.forEach((rawCard, index) => {
    const label = `cards[${index}]`;
    if (!isRecord(rawCard)) {
      errors.push(`${label} must be an object.`);
      return;
    }

    const requiredCardStrings = [
      'id',
      'deckId',
      'speaker',
      'promptPt',
      'promptEn',
      'audioKey',
      'targetPt',
      'hintEn',
    ] as const;

    for (const field of requiredCardStrings) {
      if (!isNonEmptyString(rawCard[field])) {
        errors.push(`${label} is missing non-empty string field "${field}".`);
      }
    }

    const cardId = isNonEmptyString(rawCard.id) ? rawCard.id : label;
    if (isNonEmptyString(rawCard.id)) {
      if (seenIds.has(rawCard.id)) {
        errors.push(`Duplicate card id "${rawCard.id}" found in deck "${deckId}".`);
      } else {
        seenIds.add(rawCard.id);
      }
    }

    if (deckId && isNonEmptyString(rawCard.deckId) && rawCard.deckId !== deckId) {
      errors.push(`Card "${cardId}" has deckId "${rawCard.deckId}" which does not match deck id "${deckId}".`);
    }

    if (rawCard.difficulty !== 1 && rawCard.difficulty !== 2 && rawCard.difficulty !== 3) {
      errors.push(`Card "${cardId}" must have difficulty 1, 2, or 3.`);
    }

    if (!isStringArray(rawCard.acceptedVariants)) {
      errors.push(`Card "${cardId}" must have "acceptedVariants" as an array of non-empty strings.`);
    }

    if (!isStringArray(rawCard.tapToBuildChunks) || rawCard.tapToBuildChunks.length === 0) {
      errors.push(`Card "${cardId}" must have "tapToBuildChunks" as a non-empty array of non-empty strings.`);
    } else if (isNonEmptyString(rawCard.targetPt)) {
      const builtNormalized = normalizePtBr(rawCard.tapToBuildChunks.join(' '));
      const allowedNormalized = new Set<string>([normalizePtBr(rawCard.targetPt)]);
      if (isStringArray(rawCard.acceptedVariants)) {
        for (const variant of rawCard.acceptedVariants) {
          allowedNormalized.add(normalizePtBr(variant));
        }
      }
      if (!allowedNormalized.has(builtNormalized)) {
        errors.push(
          `Card "${cardId}" tapToBuildChunks join ("${rawCard.tapToBuildChunks.join(' ')}") does not match targetPt or acceptedVariants.`
        );
      }
    }

    if (rawCard.distractorChunks !== undefined && !isStringArray(rawCard.distractorChunks)) {
      errors.push(`Card "${cardId}" "distractorChunks" must be an array of non-empty strings when provided.`);
    }

    if (rawCard.isCurveball !== undefined && typeof rawCard.isCurveball !== 'boolean') {
      errors.push(`Card "${cardId}" "isCurveball" must be a boolean when provided.`);
    }

    if (availableAudioKeys && isNonEmptyString(rawCard.audioKey) && !availableAudioKeys.has(rawCard.audioKey)) {
      errors.push(`Card "${cardId}" references unknown audioKey "${rawCard.audioKey}".`);
    }

    if (rawCard.curveballNextId !== undefined) {
      if (!isNonEmptyString(rawCard.curveballNextId)) {
        errors.push(`Card "${cardId}" "curveballNextId" must be a non-empty string when provided.`);
      } else if (isNonEmptyString(rawCard.id)) {
        if (rawCard.curveballNextId === rawCard.id) {
          errors.push(`Card "${cardId}" cannot link curveballNextId to itself.`);
        } else {
          curveballEdges.set(rawCard.id, rawCard.curveballNextId);
        }
      }
    }
  });

  // Validate curveball targets exist within the same deck.
  for (const [fromId, toId] of curveballEdges.entries()) {
    if (!seenIds.has(toId)) {
      errors.push(`Card "${fromId}" references missing curveballNextId "${toId}".`);
    }
  }

  // Detect cycles across curveball chains.
  const visiting = new Set<string>();
  const visited = new Set<string>();

  const hasCycle = (nodeId: string): boolean => {
    if (visiting.has(nodeId)) return true;
    if (visited.has(nodeId)) return false;

    visiting.add(nodeId);
    const nextId = curveballEdges.get(nodeId);
    if (nextId && seenIds.has(nextId) && hasCycle(nextId)) {
      return true;
    }
    visiting.delete(nodeId);
    visited.add(nodeId);
    return false;
  };

  for (const cardId of curveballEdges.keys()) {
    if (hasCycle(cardId)) {
      errors.push(`Curveball cycle detected involving card "${cardId}".`);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}
