import React, { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import type { AudioPlayerService } from '../audio/AudioPlayerService';
import type { ScenarioCard } from '../content/scenarioValidator';
import { type CardInputMode, useVoiceCard } from '../hooks/useVoiceCard';
import type { PhraseScoreResult } from '../speech/ptBrScoring';
import type { SpeechRecognizerService } from '../speech/SpeechRecognizerService';

export interface DialogueCardScreenProps {
  sessionTitle: string;
  card: ScenarioCard;
  stepIndex: number;
  totalSteps: number;
  curveballCard?: ScenarioCard;
  audioPlayer: AudioPlayerService;
  speechRecognizer: SpeechRecognizerService;
  onScored: (card: ScenarioCard, result: PhraseScoreResult, mode: CardInputMode) => void;
  onTriggerCurveball: (curveball: ScenarioCard) => void;
  onNext: () => void;
  onExit: () => void;
}

export function DialogueCardScreen({
  sessionTitle,
  card,
  stepIndex,
  totalSteps,
  curveballCard,
  audioPlayer,
  speechRecognizer,
  onScored,
  onTriggerCurveball,
  onNext,
  onExit,
}: DialogueCardScreenProps) {
  const [showTranslation, setShowTranslation] = useState(false);
  const [showHint, setShowHint] = useState(false);

  const voice = useVoiceCard({
    card,
    audioPlayer,
    speechRecognizer,
    onScored,
  });

  const isLastCard = stepIndex >= totalSteps - 1 && !curveballCard;

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.topBar}>
        <TouchableOpacity onPress={onExit} style={styles.backButton}>
          <Text style={styles.backText}>← Voltar</Text>
        </TouchableOpacity>
        <Text style={styles.sessionLabel}>{sessionTitle}</Text>
        <Text style={styles.stepLabel}>
          {stepIndex + 1}/{totalSteps}
        </Text>
      </View>

      <View style={[styles.promptCard, card.isCurveball && styles.curveballPromptCard]}>
        <View style={styles.speakerRow}>
          <Text style={styles.speakerName}>{card.speaker}</Text>
          {card.isCurveball ? (
            <View style={styles.curveballPill}>
              <Text style={styles.curveballPillText}>⚡ CURVA!</Text>
            </View>
          ) : null}
        </View>
        <Text style={styles.promptPt}>{card.promptPt}</Text>

        {showTranslation ? <Text style={styles.promptEn}>{card.promptEn}</Text> : null}

        <View style={styles.audioRow}>
          <TouchableOpacity
            style={[
              styles.audioBtn,
              voice.isPlayingAudio && voice.playbackRate === 1.0 && styles.audioBtnActive,
            ]}
            onPress={() => void voice.playPrompt(1.0)}
          >
            <Text style={styles.audioBtnText}>▶ 1.0x</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.audioBtn,
              voice.isPlayingAudio && voice.playbackRate === 0.75 && styles.audioBtnActive,
            ]}
            onPress={() => void voice.playPrompt(0.75)}
          >
            <Text style={styles.audioBtnText}>🐢 0.75x</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.secondaryChip}
            onPress={() => setShowTranslation((prev) => !prev)}
          >
            <Text style={styles.secondaryChipText}>
              {showTranslation ? 'Ocultar EN' : 'Traduzir'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.targetCard}>
        <View style={styles.targetHeader}>
          <Text style={styles.targetLabel}>Sua resposta em pt-BR</Text>
          <TouchableOpacity onPress={() => setShowHint((prev) => !prev)}>
            <Text style={styles.hintLink}>{showHint ? 'Ocultar dica' : 'Ver dica'}</Text>
          </TouchableOpacity>
        </View>
        {showHint ? (
          <View style={styles.hintBox}>
            <Text style={styles.hintText}>{card.hintEn}</Text>
            <Text style={styles.targetPreview}>{card.targetPt}</Text>
          </View>
        ) : (
          <Text style={styles.hintPlaceholder}>
            Responda do seu jeito ou toque em &quot;Ver dica&quot; se travar.
          </Text>
        )}
      </View>

      <View style={styles.modeToggle}>
        <TouchableOpacity
          style={[
            styles.modeOption,
            voice.inputMode === 'voice' && styles.modeOptionActive,
          ]}
          onPress={() => voice.toggleInputMode('voice')}
        >
          <Text
            style={[
              styles.modeOptionText,
              voice.inputMode === 'voice' && styles.modeOptionTextActive,
            ]}
          >
            🎙 Falar
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[
            styles.modeOption,
            voice.inputMode === 'tap_to_build' && styles.modeOptionActive,
          ]}
          onPress={() => voice.toggleInputMode('tap_to_build')}
        >
          <Text
            style={[
              styles.modeOptionText,
              voice.inputMode === 'tap_to_build' && styles.modeOptionTextActive,
            ]}
          >
            🧩 Montar Frase
          </Text>
        </TouchableOpacity>
      </View>

      {voice.fallbackReason ? (
        <View style={styles.fallbackBanner}>
          <Text style={styles.fallbackText}>{voice.fallbackReason}</Text>
        </View>
      ) : null}

      {voice.errorMessage ? (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>{voice.errorMessage}</Text>
        </View>
      ) : null}

      {voice.inputMode === 'voice' ? (
        <View style={styles.voicePanel}>
          <View style={styles.transcriptBox}>
            <Text style={styles.transcriptLabel}>
              {voice.isListening ? 'Ouvindo em pt-BR...' : 'Transcrição'}
            </Text>
            <Text style={styles.transcriptValue}>
              {voice.interimTranscript ||
                voice.finalTranscript ||
                'Segure o botão abaixo e diga sua resposta.'}
            </Text>
          </View>

          <Pressable
            onPressIn={() => void voice.startHoldToSpeak()}
            onPressOut={() => void voice.stopHoldToSpeak()}
            style={({ pressed }) => [
              styles.holdButton,
              (pressed || voice.isListening) && styles.holdButtonActive,
            ]}
          >
            <Text style={styles.holdButtonText}>
              {voice.isListening ? '● Solte ao terminar' : 'Segure para falar'}
            </Text>
          </Pressable>
        </View>
      ) : (
        <View style={styles.builderPanel}>
          <View style={styles.selectedTray}>
            {voice.selectedChunks.length === 0 ? (
              <Text style={styles.trayPlaceholder}>
                Toque nos blocos abaixo na ordem correta...
              </Text>
            ) : (
              <View style={styles.chipsWrap}>
                {voice.selectedChunks.map((chunk, idx) => (
                  <TouchableOpacity
                    key={chunk.id}
                    style={styles.selectedChip}
                    onPress={() => voice.removeSelectedChunk(idx)}
                  >
                    <Text style={styles.selectedChipText}>{chunk.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>

          <View style={styles.chipsWrap}>
            {voice.availableChunks.map((chunk) => (
              <TouchableOpacity
                key={chunk.id}
                style={styles.bankChip}
                onPress={() => voice.selectChunk(chunk.id)}
              >
                <Text style={styles.bankChipText}>{chunk.label}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={styles.builderActions}>
            <TouchableOpacity style={styles.clearBtn} onPress={voice.clearChunks}>
              <Text style={styles.clearBtnText}>Limpar</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.submitBtn}
              onPress={voice.submitTapToBuild}
            >
              <Text style={styles.submitBtnText}>Verificar resposta</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {voice.scoreResult ? (
        <View
          style={[
            styles.scoreCard,
            voice.scoreResult.passed ? styles.scoreCardPass : styles.scoreCardRetry,
          ]}
        >
          <View style={styles.scoreHeader}>
            <Text style={styles.scorePercent}>
              {Math.round(voice.scoreResult.score * 100)}%
            </Text>
            <Text
              style={[
                styles.scoreBadge,
                voice.scoreResult.passed ? styles.scoreBadgePass : styles.scoreBadgeRetry,
              ]}
            >
              {voice.scoreResult.passed ? 'Mandou bem!' : 'Tente de novo'}
            </Text>
          </View>
          <Text style={styles.scoreFeedback}>{voice.scoreResult.feedback}</Text>
          <Text style={styles.scoreExpected}>Alvo: {voice.scoreResult.matchedPhrase}</Text>
          {voice.scoreResult.missingWords.length > 0 ? (
            <Text style={styles.missingWords}>
              Palavras faltando: {voice.scoreResult.missingWords.join(', ')}
            </Text>
          ) : null}

          <View style={styles.scoreActions}>
            <TouchableOpacity style={styles.retryBtn} onPress={voice.resetAttempt}>
              <Text style={styles.retryBtnText}>Refazer</Text>
            </TouchableOpacity>

            {curveballCard ? (
              <TouchableOpacity
                style={styles.curveballBtn}
                onPress={() => onTriggerCurveball(curveballCard)}
              >
                <Text style={styles.curveballBtnText}>⚡ Curva!</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity style={styles.nextBtn} onPress={onNext}>
                <Text style={styles.nextBtnText}>
                  {isLastCard ? 'Concluir' : 'Próximo →'}
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F6F7F2',
  },
  content: {
    padding: 20,
    paddingBottom: 48,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  backButton: {
    paddingVertical: 6,
    paddingRight: 10,
  },
  backText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0D3B2E',
  },
  sessionLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: '#4F635B',
    flex: 1,
    textAlign: 'center',
  },
  stepLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#6C7D75',
  },
  promptCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: '#E0E5DC',
    marginBottom: 14,
  },
  curveballPromptCard: {
    borderColor: '#F59E0B',
    backgroundColor: '#FFFBEB',
  },
  speakerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  speakerName: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0D3B2E',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  curveballPill: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#F59E0B',
  },
  curveballPillText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#B45309',
  },
  promptPt: {
    fontSize: 22,
    fontWeight: '700',
    color: '#16241E',
    lineHeight: 30,
  },
  promptEn: {
    fontSize: 14,
    color: '#5A6D65',
    marginTop: 8,
    fontStyle: 'italic',
  },
  audioRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 16,
  },
  audioBtn: {
    backgroundColor: '#EEF3EB',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
  },
  audioBtnActive: {
    backgroundColor: '#0D3B2E',
  },
  audioBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#16241E',
  },
  secondaryChip: {
    marginLeft: 'auto',
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  secondaryChipText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#3B594D',
  },
  targetCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E0E5DC',
    marginBottom: 14,
  },
  targetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  targetLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#4F635B',
  },
  hintLink: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1E6B52',
  },
  hintPlaceholder: {
    fontSize: 13,
    color: '#6C7D75',
    marginTop: 6,
  },
  hintBox: {
    marginTop: 8,
    padding: 10,
    backgroundColor: '#F3F7F4',
    borderRadius: 10,
  },
  hintText: {
    fontSize: 13,
    color: '#3B594D',
  },
  targetPreview: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0D3B2E',
    marginTop: 4,
  },
  modeToggle: {
    flexDirection: 'row',
    backgroundColor: '#E5EAE0',
    borderRadius: 14,
    padding: 4,
    marginBottom: 14,
  },
  modeOption: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  modeOptionActive: {
    backgroundColor: '#FFFFFF',
  },
  modeOptionText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#5A6D65',
  },
  modeOptionTextActive: {
    color: '#0D3B2E',
  },
  fallbackBanner: {
    backgroundColor: '#FEF3C7',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#F59E0B',
  },
  fallbackText: {
    fontSize: 13,
    color: '#92400E',
    lineHeight: 18,
  },
  errorBanner: {
    backgroundColor: '#FEE2E2',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#F87171',
  },
  errorText: {
    fontSize: 13,
    color: '#991B1B',
  },
  voicePanel: {
    gap: 14,
  },
  transcriptBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    minHeight: 96,
    borderWidth: 1,
    borderColor: '#E0E5DC',
  },
  transcriptLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#6C7D75',
    marginBottom: 6,
  },
  transcriptValue: {
    fontSize: 16,
    color: '#16241E',
    lineHeight: 22,
  },
  holdButton: {
    backgroundColor: '#0D3B2E',
    borderRadius: 18,
    paddingVertical: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  holdButtonActive: {
    backgroundColor: '#E76F51',
    transform: [{ scale: 0.98 }],
  },
  holdButtonText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '800',
  },
  builderPanel: {
    gap: 14,
  },
  selectedTray: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    minHeight: 74,
    borderWidth: 1,
    borderColor: '#CBD4C7',
    justifyContent: 'center',
  },
  trayPlaceholder: {
    fontSize: 14,
    color: '#7C8C84',
    fontStyle: 'italic',
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  selectedChip: {
    backgroundColor: '#0D3B2E',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 12,
  },
  selectedChipText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  bankChip: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD4C7',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 12,
  },
  bankChipText: {
    color: '#16241E',
    fontSize: 14,
    fontWeight: '600',
  },
  builderActions: {
    flexDirection: 'row',
    gap: 10,
  },
  clearBtn: {
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderRadius: 14,
    backgroundColor: '#E5EAE0',
    justifyContent: 'center',
  },
  clearBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#3B594D',
  },
  submitBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 14,
    backgroundColor: '#0D3B2E',
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitBtnText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  scoreCard: {
    marginTop: 18,
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
  },
  scoreCardPass: {
    backgroundColor: '#ECFDF5',
    borderColor: '#6EE7B7',
  },
  scoreCardRetry: {
    backgroundColor: '#FFF7ED',
    borderColor: '#FDBA74',
  },
  scoreHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  scorePercent: {
    fontSize: 28,
    fontWeight: '800',
    color: '#16241E',
  },
  scoreBadge: {
    fontSize: 13,
    fontWeight: '800',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  scoreBadgePass: {
    backgroundColor: '#D1FAE5',
    color: '#065F46',
  },
  scoreBadgeRetry: {
    backgroundColor: '#FFEDD5',
    color: '#9A3412',
  },
  scoreFeedback: {
    fontSize: 14,
    color: '#1F2937',
    lineHeight: 20,
    marginBottom: 8,
  },
  scoreExpected: {
    fontSize: 13,
    color: '#4B5563',
    fontWeight: '600',
  },
  missingWords: {
    fontSize: 13,
    color: '#B45309',
    marginTop: 4,
  },
  scoreActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
  },
  retryBtn: {
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD4C7',
  },
  retryBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#3B594D',
  },
  curveballBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#F59E0B',
    alignItems: 'center',
  },
  curveballBtnText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#1F2937',
  },
  nextBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#0D3B2E',
    alignItems: 'center',
  },
  nextBtnText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#FFFFFF',
  },
});
