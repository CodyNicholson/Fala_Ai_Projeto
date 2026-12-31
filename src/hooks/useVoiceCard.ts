import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AudioPlayerService, type PlaybackRate } from '../audio/AudioPlayerService';
import type { ScenarioCard } from '../content/scenarioValidator';
import { type PhraseScoreResult, scorePhraseAttempt } from '../speech/ptBrScoring';
import type {
  SpeechPermissionStatus,
  SpeechRecognizerService,
} from '../speech/SpeechRecognizerService';

export type CardInputMode = 'voice' | 'tap_to_build';

export interface WordChunkItem {
  id: string;
  label: string;
  isDistractor: boolean;
}

export interface UseVoiceCardOptions {
  card: ScenarioCard;
  audioPlayer: AudioPlayerService;
  speechRecognizer: SpeechRecognizerService;
  onScored?: (card: ScenarioCard, result: PhraseScoreResult, mode: CardInputMode) => void;
}

function deterministicShuffle(items: WordChunkItem[], seedKey: string): WordChunkItem[] {
  const copy = [...items];
  let seed = 0;
  for (let i = 0; i < seedKey.length; i += 1) {
    seed = (seed * 31 + seedKey.charCodeAt(i)) >>> 0;
  }
  for (let i = copy.length - 1; i > 0; i -= 1) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const j = seed % (i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildChunkBank(card: ScenarioCard): WordChunkItem[] {
  const correct: WordChunkItem[] = card.tapToBuildChunks.map((label, idx) => ({
    id: `${card.id}-ok-${idx}`,
    label,
    isDistractor: false,
  }));
  const distractors: WordChunkItem[] = (card.distractorChunks ?? []).map((label, idx) => ({
    id: `${card.id}-dist-${idx}`,
    label,
    isDistractor: true,
  }));
  return deterministicShuffle([...correct, ...distractors], card.id);
}

export function useVoiceCard({
  card,
  audioPlayer,
  speechRecognizer,
  onScored,
}: UseVoiceCardOptions) {
  const [inputMode, setInputMode] = useState<CardInputMode>('voice');
  const [permissionStatus, setPermissionStatus] =
    useState<SpeechPermissionStatus>('undetermined');
  const [isListening, setIsListening] = useState(false);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [playbackRate, setPlaybackRate] = useState<PlaybackRate>(1.0);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [finalTranscript, setFinalTranscript] = useState('');
  const [scoreResult, setScoreResult] = useState<PhraseScoreResult | null>(null);
  const [selectedChunks, setSelectedChunks] = useState<WordChunkItem[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fallbackReason, setFallbackReason] = useState<string | null>(null);

  const holdSeqRef = useRef(0);
  const activeHoldRef = useRef(false);
  const latestTranscriptRef = useRef('');
  const hasScoredCurrentHoldRef = useRef(false);
  const cardRef = useRef(card);
  const onScoredRef = useRef(onScored);

  cardRef.current = card;
  onScoredRef.current = onScored;

  const expectedPhrases = useMemo(
    () => [card.targetPt, ...card.acceptedVariants],
    [card.targetPt, card.acceptedVariants]
  );
  const expectedPhrasesRef = useRef(expectedPhrases);
  expectedPhrasesRef.current = expectedPhrases;

  const chunkBank = useMemo(() => buildChunkBank(card), [card]);

  const availableChunks = useMemo(() => {
    const selectedIds = new Set(selectedChunks.map((chunk) => chunk.id));
    return chunkBank.filter((chunk) => !selectedIds.has(chunk.id));
  }, [chunkBank, selectedChunks]);

  const commitSpeechScore = useCallback((transcript: string) => {
    const cleaned = transcript.trim();
    if (!cleaned || hasScoredCurrentHoldRef.current) return;
    hasScoredCurrentHoldRef.current = true;
    const result = scorePhraseAttempt(cleaned, expectedPhrasesRef.current);
    setFinalTranscript(cleaned);
    setScoreResult(result);
    onScoredRef.current?.(cardRef.current, result, 'voice');
  }, []);

  // Reset attempt state cleanly whenever the active card changes (e.g., curveballNextId chaining).
  useEffect(() => {
    holdSeqRef.current += 1;
    activeHoldRef.current = false;
    latestTranscriptRef.current = '';
    hasScoredCurrentHoldRef.current = false;
    setIsListening(false);
    setIsPlayingAudio(false);
    setInterimTranscript('');
    setFinalTranscript('');
    setScoreResult(null);
    setSelectedChunks([]);
    setErrorMessage(null);
    void audioPlayer.stop();
    void speechRecognizer.abort().catch(() => undefined);
  }, [card.id, audioPlayer, speechRecognizer]);

  // Subscribe once to speech recognizer events for this hook instance.
  useEffect(() => {
    const unsubscribe = speechRecognizer.subscribe({
      onStart: () => {
        setIsListening(true);
        setErrorMessage(null);
      },
      onResult: (event) => {
        latestTranscriptRef.current = event.transcript;
        if (event.isFinal) {
          setInterimTranscript('');
          commitSpeechScore(event.transcript);
        } else {
          setInterimTranscript(event.transcript);
        }
      },
      onEnd: () => {
        setIsListening(false);
        activeHoldRef.current = false;
        if (latestTranscriptRef.current && !hasScoredCurrentHoldRef.current) {
          commitSpeechScore(latestTranscriptRef.current);
        }
      },
      onError: (event) => {
        setIsListening(false);
        activeHoldRef.current = false;
        if (event.code === 'aborted') {
          return;
        }
        if (event.code === 'not-allowed' || event.code === 'service-not-allowed') {
          setPermissionStatus(event.code === 'not-allowed' ? 'denied' : 'unavailable');
          setInputMode('tap_to_build');
          setFallbackReason(
            event.code === 'not-allowed'
              ? 'Permissão de microfone negada. Modo Montar Frase ativado.'
              : 'Reconhecimento de voz indisponível neste aparelho. Modo Montar Frase ativado.'
          );
          return;
        }
        if (event.code === 'no-speech' || event.code === 'speech-timeout') {
          setErrorMessage('Não ouvi nenhuma fala. Segure o botão enquanto fala a frase.');
          return;
        }
        setErrorMessage(event.message || 'Erro no reconhecimento de voz. Tente novamente.');
      },
    });

    return () => {
      unsubscribe();
      void speechRecognizer.abort().catch(() => undefined);
      void audioPlayer.stop().catch(() => undefined);
    };
  }, [audioPlayer, speechRecognizer, commitSpeechScore]);

  // Check initial permission status without prompting.
  useEffect(() => {
    let mounted = true;
    speechRecognizer
      .getPermissions()
      .then((status) => {
        if (!mounted) return;
        setPermissionStatus(status);
        if (status === 'denied' || status === 'unavailable') {
          setInputMode('tap_to_build');
          setFallbackReason(
            status === 'denied'
              ? 'Microfone sem permissão — use Montar Frase ou libere nos Ajustes.'
              : 'Reconhecimento de voz indisponível — usando Montar Frase.'
          );
        }
      })
      .catch(() => undefined);
    return () => {
      mounted = false;
    };
  }, [speechRecognizer]);

  const playPrompt = useCallback(
    async (rate: PlaybackRate = 1.0) => {
      holdSeqRef.current += 1;
      activeHoldRef.current = false;
      setErrorMessage(null);
      setPlaybackRate(rate);
      setIsListening(false);
      await speechRecognizer.abort().catch(() => undefined);

      setIsPlayingAudio(true);
      try {
        await audioPlayer.play(cardRef.current.audioKey, rate, () => {
          setIsPlayingAudio(false);
        });
      } catch (error) {
        setIsPlayingAudio(false);
        const message =
          error instanceof Error ? error.message : 'Não foi possível reproduzir o áudio.';
        setErrorMessage(message);
      }
    },
    [audioPlayer, speechRecognizer]
  );

  const startHoldToSpeak = useCallback(async () => {
    const seq = ++holdSeqRef.current;
    activeHoldRef.current = true;
    latestTranscriptRef.current = '';
    hasScoredCurrentHoldRef.current = false;
    setErrorMessage(null);
    setInterimTranscript('');
    setFinalTranscript('');
    setScoreResult(null);
    setIsPlayingAudio(false);

    try {
      await audioPlayer.prepareForRecording();
      if (seq !== holdSeqRef.current || !activeHoldRef.current) return;

      let status = await speechRecognizer.getPermissions();
      if (seq !== holdSeqRef.current || !activeHoldRef.current) return;

      if (status === 'undetermined') {
        status = await speechRecognizer.requestPermissions();
        if (seq !== holdSeqRef.current || !activeHoldRef.current) return;
      }

      setPermissionStatus(status);

      if (status !== 'granted') {
        activeHoldRef.current = false;
        setInputMode('tap_to_build');
        setFallbackReason(
          status === 'denied'
            ? 'Permissão de microfone negada. Alternamos automaticamente para Montar Frase.'
            : 'Reconhecimento de voz indisponível. Alternamos automaticamente para Montar Frase.'
        );
        return;
      }

      setFallbackReason(null);
      setInputMode('voice');

      await speechRecognizer.startListening({
        lang: 'pt-BR',
        interimResults: true,
        contextualStrings: [cardRef.current.targetPt, ...cardRef.current.acceptedVariants],
      });

      // If the user released before startListening resolved, abort immediately so mic never sticks.
      if (seq !== holdSeqRef.current || !activeHoldRef.current) {
        await speechRecognizer.abort().catch(() => undefined);
      }
    } catch (error) {
      activeHoldRef.current = false;
      setIsListening(false);
      const message =
        error instanceof Error ? error.message : 'Falha ao iniciar o microfone.';
      setErrorMessage(message);
    }
  }, [audioPlayer, speechRecognizer]);

  const stopHoldToSpeak = useCallback(async () => {
    activeHoldRef.current = false;
    if (isListening) {
      try {
        await speechRecognizer.stopListening();
      } catch {
        await speechRecognizer.abort().catch(() => undefined);
      }
    } else {
      holdSeqRef.current += 1;
      await speechRecognizer.abort().catch(() => undefined);
    }
  }, [isListening, speechRecognizer]);

  const selectChunk = useCallback((chunkId: string) => {
    setScoreResult(null);
    setSelectedChunks((prev) => {
      if (prev.some((item) => item.id === chunkId)) return prev;
      const found = chunkBank.find((item) => item.id === chunkId);
      return found ? [...prev, found] : prev;
    });
  }, [chunkBank]);

  const removeSelectedChunk = useCallback((index: number) => {
    setScoreResult(null);
    setSelectedChunks((prev) => prev.filter((_, idx) => idx !== index));
  }, []);

  const clearChunks = useCallback(() => {
    setScoreResult(null);
    setSelectedChunks([]);
  }, []);

  const submitTapToBuild = useCallback(() => {
    const assembled = selectedChunks.map((chunk) => chunk.label).join(' ').trim();
    if (!assembled) {
      setErrorMessage('Toque nos blocos acima para montar sua resposta.');
      return;
    }
    setErrorMessage(null);
    const result = scorePhraseAttempt(assembled, expectedPhrasesRef.current);
    setFinalTranscript(assembled);
    setScoreResult(result);
    onScoredRef.current?.(cardRef.current, result, 'tap_to_build');
  }, [selectedChunks]);

  const toggleInputMode = useCallback((mode: CardInputMode) => {
    setInputMode(mode);
    setErrorMessage(null);
    setScoreResult(null);
    if (mode === 'tap_to_build') {
      activeHoldRef.current = false;
      setIsListening(false);
      void speechRecognizer.abort().catch(() => undefined);
    }
  }, [speechRecognizer]);

  const resetAttempt = useCallback(() => {
    holdSeqRef.current += 1;
    activeHoldRef.current = false;
    latestTranscriptRef.current = '';
    hasScoredCurrentHoldRef.current = false;
    setIsListening(false);
    setInterimTranscript('');
    setFinalTranscript('');
    setScoreResult(null);
    setSelectedChunks([]);
    setErrorMessage(null);
    void speechRecognizer.abort().catch(() => undefined);
  }, [speechRecognizer]);

  return {
    inputMode,
    permissionStatus,
    isListening,
    isPlayingAudio,
    playbackRate,
    interimTranscript,
    finalTranscript,
    scoreResult,
    selectedChunks,
    availableChunks,
    errorMessage,
    fallbackReason,
    playPrompt,
    startHoldToSpeak,
    stopHoldToSpeak,
    selectChunk,
    removeSelectedChunk,
    clearChunks,
    submitTapToBuild,
    toggleInputMode,
    resetAttempt,
  };
}
