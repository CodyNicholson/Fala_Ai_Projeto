export type SpeechQuality = 0 | 1 | 2 | 3 | 4 | 5;

export interface PhraseScoreOptions {
  passThreshold?: number;
}

export interface PhraseScoreResult {
  score: number;
  passed: boolean;
  quality: SpeechQuality;
  matchedPhrase: string;
  normalizedSpoken: string;
  normalizedExpected: string;
  missingWords: string[];
  extraWords: string[];
  shortPhraseGuardTriggered: boolean;
  feedback: string;
}

export function normalizePtBr(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function tokenizePtBr(input: string): string[] {
  const normalized = normalizePtBr(input);
  return normalized.length === 0 ? [] : normalized.split(' ');
}

export function levenshteinDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  let prev = new Array<number>(b.length + 1);
  let curr = new Array<number>(b.length + 1);

  for (let j = 0; j <= b.length; j += 1) {
    prev[j] = j;
  }

  for (let i = 1; i <= a.length; i += 1) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(
        prev[j] + 1,
        curr[j - 1] + 1,
        prev[j - 1] + cost
      );
    }
    [prev, curr] = [curr, prev];
  }

  return prev[b.length];
}

export function characterSimilarity(a: string, b: string): number {
  if (a.length === 0 && b.length === 0) return 1;
  if (a.length === 0 || b.length === 0) return 0;
  const maxLen = Math.max(a.length, b.length);
  const dist = levenshteinDistance(a, b);
  return Math.max(0, 1 - dist / maxLen);
}

function tokensLooselyMatch(spokenToken: string, targetToken: string): boolean {
  if (spokenToken === targetToken) return true;
  if (targetToken.length >= 5) {
    const dist = levenshteinDistance(spokenToken, targetToken);
    if (dist <= 1) return true;
  }
  if (targetToken.length >= 8 && characterSimilarity(spokenToken, targetToken) >= 0.85) {
    return true;
  }
  return false;
}

function matchTokens(
  spokenTokens: string[],
  targetTokens: string[]
): {
  matchedTargetCount: number;
  matchedSpokenCount: number;
  missingWords: string[];
  extraWords: string[];
} {
  const usedSpoken = new Array<boolean>(spokenTokens.length).fill(false);
  const missingWords: string[] = [];
  let matchedTargetCount = 0;

  for (const target of targetTokens) {
    let matchIndex = spokenTokens.findIndex(
      (token, idx) => !usedSpoken[idx] && token === target
    );
    if (matchIndex === -1) {
      matchIndex = spokenTokens.findIndex(
        (token, idx) => !usedSpoken[idx] && tokensLooselyMatch(token, target)
      );
    }
    if (matchIndex !== -1) {
      usedSpoken[matchIndex] = true;
      matchedTargetCount += 1;
    } else {
      missingWords.push(target);
    }
  }

  const extraWords: string[] = [];
  let matchedSpokenCount = 0;
  for (let i = 0; i < spokenTokens.length; i += 1) {
    if (usedSpoken[i]) {
      matchedSpokenCount += 1;
    } else {
      extraWords.push(spokenTokens[i]);
    }
  }

  return {
    matchedTargetCount,
    matchedSpokenCount,
    missingWords,
    extraWords,
  };
}

function mapScoreToQuality(score: number, passed: boolean): SpeechQuality {
  if (!passed) {
    if (score >= 0.5) return 2;
    if (score >= 0.25) return 1;
    return 0;
  }
  if (score >= 0.95) return 5;
  if (score >= 0.86) return 4;
  return 3;
}

function buildFeedback(
  score: number,
  passed: boolean,
  missingWords: string[],
  shortPhraseGuardTriggered: boolean
): string {
  if (passed && score >= 0.95) {
    return 'Perfeito! Sua pronúncia soou super natural.';
  }
  if (passed && score >= 0.86) {
    return 'Mandou muito bem! Quase idêntico à frase alvo.';
  }
  if (passed) {
    return missingWords.length > 0
      ? `Passou! Tente incluir também: ${missingWords.slice(0, 3).join(', ')}.`
      : 'Bom trabalho! Você transmitiu a ideia certinha.';
  }
  if (shortPhraseGuardTriggered) {
    return 'Resposta muito curta — diga a frase completa para destravar a pontuação.';
  }
  if (missingWords.length > 0) {
    return `Quase lá! Faltaram palavras como: ${missingWords.slice(0, 3).join(', ')}.`;
  }
  return 'Tente ouvir o áudio em 0.75x e repetir no ritmo da frase.';
}

function evaluateCandidate(
  spoken: string,
  candidate: string,
  passThreshold: number
): PhraseScoreResult {
  const normalizedSpoken = normalizePtBr(spoken);
  const normalizedExpected = normalizePtBr(candidate);
  const spokenTokens = normalizedSpoken ? normalizedSpoken.split(' ') : [];
  const targetTokens = normalizedExpected ? normalizedExpected.split(' ') : [];

  if (spokenTokens.length === 0 || targetTokens.length === 0) {
    return {
      score: 0,
      passed: false,
      quality: 0,
      matchedPhrase: candidate,
      normalizedSpoken,
      normalizedExpected,
      missingWords: targetTokens,
      extraWords: spokenTokens,
      shortPhraseGuardTriggered: false,
      feedback: 'Não consegui ouvir nada. Segure o botão para falar ou use Montar Frase.',
    };
  }

  const { matchedTargetCount, matchedSpokenCount, missingWords, extraWords } = matchTokens(
    spokenTokens,
    targetTokens
  );

  const recall = matchedTargetCount / targetTokens.length;
  const precision = matchedSpokenCount / spokenTokens.length;
  const tokenF1 = precision + recall === 0 ? 0 : (2 * precision * recall) / (precision + recall);
  const charSim = characterSimilarity(normalizedSpoken, normalizedExpected);

  let rawScore = normalizedSpoken === normalizedExpected ? 1 : 0.6 * tokenF1 + 0.4 * charSim;
  let shortPhraseGuardTriggered = false;
  let passed = rawScore >= passThreshold;
  const capBelowPass = Math.max(0, Number((passThreshold - 0.05).toFixed(4)));

  if (targetTokens.length === 1) {
    const exactMatch = normalizedSpoken === normalizedExpected;
    const singleWordFuzzy =
      spokenTokens.length === 1 &&
      targetTokens[0].length >= 5 &&
      levenshteinDistance(spokenTokens[0], targetTokens[0]) <= 1;

    if (!exactMatch && !singleWordFuzzy) {
      shortPhraseGuardTriggered = true;
      rawScore = Math.min(rawScore, capBelowPass);
      passed = false;
    } else if (exactMatch) {
      rawScore = 1;
      passed = true;
    } else {
      rawScore = Math.max(rawScore, 0.88);
      passed = true;
    }
  } else if (targetTokens.length === 2) {
    const bothTokensExactOrVeryClose =
      spokenTokens.length === 2 &&
      charSim >= 0.9 &&
      characterSimilarity(spokenTokens[0], targetTokens[0]) >= 0.85 &&
      characterSimilarity(spokenTokens[1], targetTokens[1]) >= 0.85;

    if (!bothTokensExactOrVeryClose) {
      shortPhraseGuardTriggered = true;
      rawScore = Math.min(rawScore, capBelowPass, recall);
      passed = false;
    } else if (normalizedSpoken === normalizedExpected) {
      rawScore = 1;
      passed = true;
    }
  } else if (spokenTokens.length <= 2) {
    shortPhraseGuardTriggered = true;
    rawScore = Math.min(rawScore, recall, capBelowPass);
    passed = false;
  }

  const score = Math.max(0, Math.min(1, Number(rawScore.toFixed(4))));
  const quality = mapScoreToQuality(score, passed);

  return {
    score,
    passed,
    quality,
    matchedPhrase: candidate,
    normalizedSpoken,
    normalizedExpected,
    missingWords,
    extraWords,
    shortPhraseGuardTriggered,
    feedback: buildFeedback(score, passed, missingWords, shortPhraseGuardTriggered),
  };
}

export function scorePhraseAttempt(
  spoken: string,
  expectedPhrases: string[],
  options: PhraseScoreOptions = {}
): PhraseScoreResult {
  const passThreshold = options.passThreshold ?? 0.78;
  const candidates = expectedPhrases.filter((phrase) => phrase.trim().length > 0);

  if (candidates.length === 0) {
    return {
      score: 0,
      passed: false,
      quality: 0,
      matchedPhrase: '',
      normalizedSpoken: normalizePtBr(spoken),
      normalizedExpected: '',
      missingWords: [],
      extraWords: tokenizePtBr(spoken),
      shortPhraseGuardTriggered: false,
      feedback: 'Nenhuma frase esperada configurada para este cartão.',
    };
  }

  let best = evaluateCandidate(spoken, candidates[0], passThreshold);

  for (let i = 1; i < candidates.length; i += 1) {
    const result = evaluateCandidate(spoken, candidates[i], passThreshold);
    const isBetter =
      (result.passed && !best.passed) ||
      (result.passed === best.passed && result.score > best.score);
    if (isBetter) {
      best = result;
    }
  }

  return best;
}
