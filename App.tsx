import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, SafeAreaView, StatusBar, StyleSheet, Text, View } from 'react-native';
import type { AVPlaybackSource } from 'expo-av';
import * as SQLite from 'expo-sqlite';
import { AudioPlayerService } from './src/audio/AudioPlayerService';
import {
  type AudioAssetKey,
  getAllCards,
  getAllDecks,
  getCardById,
  getCurveballCard,
  getMissingAudioKeys,
  validateAllRegisteredDecks,
} from './src/content/DeckRegistry';
import type { ScenarioCard, ScenarioDeck } from './src/content/scenarioValidator';
import {
  DailyChallengeRepository,
  type DailyStatusView,
} from './src/daily/DailyChallengeRepository';
import type { CardInputMode } from './src/hooks/useVoiceCard';
import { DialogueCardScreen } from './src/screens/DialogueCardScreen';
import { HomeHubScreen } from './src/screens/HomeHubScreen';
import { ExpoSpeechRecognizerService } from './src/speech/ExpoSpeechRecognizerService';
import type { PhraseScoreResult } from './src/speech/ptBrScoring';
import { colors } from './src/theme/colors';
import { SrsRepository } from './src/srs/SrsRepository';
import type { SrsCardState } from './src/srs/sm2Scheduler';

const AUDIO_ASSET_MAP: Record<AudioAssetKey, AVPlaybackSource> = {
  padaria_01_prompt: require('./assets/audio/padaria_01_prompt.mp3'),
  padaria_02_curveball: require('./assets/audio/padaria_02_curveball.mp3'),
  uber_01_prompt: require('./assets/audio/uber_01_prompt.mp3'),
  uber_02_curveball: require('./assets/audio/uber_02_curveball.mp3'),
  farmacia_01_prompt: require('./assets/audio/farmacia_01_prompt.mp3'),
  farmacia_02_curveball: require('./assets/audio/farmacia_02_curveball.mp3'),
};

type SessionKind = 'deck' | 'daily' | 'srs_review';

interface ActiveSession {
  kind: SessionKind;
  title: string;
  queue: ScenarioCard[];
  index: number;
}

export default function App() {
  const decks = useMemo(() => getAllDecks(), []);
  const allCards = useMemo(() => getAllCards(), []);
  const allCardIds = useMemo(() => allCards.map((card) => card.id), [allCards]);

  const audioPlayer = useMemo(() => new AudioPlayerService(AUDIO_ASSET_MAP), []);
  const speechRecognizer = useMemo(() => new ExpoSpeechRecognizerService(), []);

  const srsRepoRef = useRef<SrsRepository | null>(null);
  const dailyRepoRef = useRef<DailyChallengeRepository | null>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [initError, setInitError] = useState<string | null>(null);
  const [dailyStatus, setDailyStatus] = useState<DailyStatusView | null>(null);
  const [dueCount, setDueCount] = useState(0);
  const [srsStatesById, setSrsStatesById] = useState<Record<string, SrsCardState>>({});
  const [session, setSession] = useState<ActiveSession | null>(null);

  const refreshDashboard = useCallback(async () => {
    const srsRepo = srsRepoRef.current;
    const dailyRepo = dailyRepoRef.current;
    if (!srsRepo || !dailyRepo) return;

    const [status, due, states] = await Promise.all([
      dailyRepo.getStatus(allCardIds),
      srsRepo.getDueCount(),
      srsRepo.getAllStates(),
    ]);

    const byId: Record<string, SrsCardState> = {};
    for (const state of states) {
      byId[state.cardId] = state;
    }

    setDailyStatus(status);
    setDueCount(due);
    setSrsStatesById(byId);
  }, [allCardIds]);

  useEffect(() => {
    const missingAudio = getMissingAudioKeys(AUDIO_ASSET_MAP);
    if (missingAudio.length > 0) {
      console.warn('Missing bundled audio assets:', missingAudio);
    }

    const validationResults = validateAllRegisteredDecks(
      new Set(Object.keys(AUDIO_ASSET_MAP))
    );
    for (const [deckId, result] of Object.entries(validationResults)) {
      if (!result.valid) {
        console.warn(`Scenario deck "${deckId}" failed validation:`, result.errors);
      }
    }

    let cancelled = false;
    async function bootstrap() {
      try {
        const db = await SQLite.openDatabaseAsync('fala_ai.db');
        const srsRepo = new SrsRepository(db);
        const dailyRepo = new DailyChallengeRepository(db);
        await Promise.all([srsRepo.init(), dailyRepo.init()]);

        if (cancelled) return;
        srsRepoRef.current = srsRepo;
        dailyRepoRef.current = dailyRepo;
        await refreshDashboard();
      } catch (error) {
        if (!cancelled) {
          setInitError(
            error instanceof Error ? error.message : 'Erro ao inicializar o banco local.'
          );
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }

    void bootstrap();

    return () => {
      cancelled = true;
      void audioPlayer.dispose();
    };
  }, [audioPlayer, refreshDashboard]);

  const handleStartDeck = useCallback((deck: ScenarioDeck) => {
    if (deck.cards.length === 0) return;
    setSession({
      kind: 'deck',
      title: deck.title,
      queue: deck.cards,
      index: 0,
    });
  }, []);

  const handleStartDailyChallenge = useCallback(() => {
    if (!dailyStatus) return;
    const card = getCardById(dailyStatus.dailyCardId);
    if (!card) return;
    const curveball = getCurveballCard(card);
    setSession({
      kind: 'daily',
      title: 'Desafio do Dia',
      queue: curveball ? [card, curveball] : [card],
      index: 0,
    });
  }, [dailyStatus]);

  const handleStartDueReview = useCallback(async () => {
    const srsRepo = srsRepoRef.current;
    if (!srsRepo) return;

    const dueStates = await srsRepo.getDueCards();
    const dueCards = dueStates
      .map((state) => getCardById(state.cardId))
      .filter((card): card is ScenarioCard => card !== undefined);

    if (dueCards.length === 0) return;
    setSession({
      kind: 'srs_review',
      title: 'Revisão SRS',
      queue: dueCards,
      index: 0,
    });
  }, []);

  const handleCardScored = useCallback(
    (card: ScenarioCard, result: PhraseScoreResult, _mode: CardInputMode) => {
      const srsRepo = srsRepoRef.current;
      const dailyRepo = dailyRepoRef.current;
      if (!srsRepo || !dailyRepo) return;

      void (async () => {
        await srsRepo.recordReview(card.id, result.quality);
        if (result.passed && session?.kind === 'daily') {
          await dailyRepo.recordCompletion(card.id, allCardIds);
        }
        await refreshDashboard();
      })();
    },
    [allCardIds, refreshDashboard, session?.kind]
  );

  const handleTriggerCurveball = useCallback((curveball: ScenarioCard) => {
    setSession((prev) => {
      if (!prev) return null;
      const existingIdx = prev.queue.findIndex((item) => item.id === curveball.id);
      if (existingIdx !== -1) {
        return { ...prev, index: existingIdx };
      }
      const nextQueue = [...prev.queue];
      nextQueue.splice(prev.index + 1, 0, curveball);
      return { ...prev, queue: nextQueue, index: prev.index + 1 };
    });
  }, []);

  const handleNext = useCallback(() => {
    setSession((prev) => {
      if (!prev) return null;
      if (prev.index + 1 >= prev.queue.length) {
        void refreshDashboard();
        return null;
      }
      return { ...prev, index: prev.index + 1 };
    });
  }, [refreshDashboard]);

  const handleExit = useCallback(() => {
    setSession(null);
    void audioPlayer.stop();
    void refreshDashboard();
  }, [audioPlayer, refreshDashboard]);

  const currentCard = session ? session.queue[session.index] : undefined;
  const activeCurveball = currentCard ? getCurveballCard(currentCard) : undefined;
  const dailyCard = dailyStatus ? getCardById(dailyStatus.dailyCardId) : undefined;

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" backgroundColor={colors.green} />
      {/* Colors the status bar area; the second SafeAreaView handles the bottom inset. */}
      <SafeAreaView style={styles.statusBarArea} />
      <SafeAreaView style={styles.body}>
        {initError ? (
          <View style={styles.errorContainer}>
            <Text style={styles.errorTitle}>Erro ao abrir Fala Aí!</Text>
            <Text style={styles.errorBody}>{initError}</Text>
          </View>
        ) : session && currentCard ? (
          <DialogueCardScreen
            sessionTitle={session.title}
            card={currentCard}
            stepIndex={session.index}
            totalSteps={session.queue.length}
            curveballCard={activeCurveball}
            audioPlayer={audioPlayer}
            speechRecognizer={speechRecognizer}
            onScored={handleCardScored}
            onTriggerCurveball={handleTriggerCurveball}
            onNext={handleNext}
            onExit={handleExit}
          />
        ) : (
          <HomeHubScreen
            decks={decks}
            dailyStatus={dailyStatus}
            dailyCard={dailyCard}
            dueCount={dueCount}
            srsStatesById={srsStatesById}
            isLoading={isLoading}
            onStartDeck={handleStartDeck}
            onStartDailyChallenge={handleStartDailyChallenge}
            onStartDueReview={() => void handleStartDueReview()}
          />
        )}
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.page,
  },
  body: {
    flex: 1,
    backgroundColor: colors.page,
  },
  statusBarArea: {
    flex: 0,
    backgroundColor: colors.green,
    paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight ?? 0 : 0,
  },
  errorContainer: {
    flex: 1,
    padding: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.error,
    marginBottom: 8,
  },
  errorBody: {
    fontSize: 14,
    color: colors.textMuted,
    textAlign: 'center',
  },
});
