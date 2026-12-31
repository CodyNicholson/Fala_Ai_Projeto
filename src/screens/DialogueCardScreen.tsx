import React, { useEffect, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import type { AudioPlayerService } from '../audio/AudioPlayerService';
import { FlagDisc, FlagRhombus, MicIcon, PlayIcon } from '../components/FlagShapes';
import type { ScenarioCard } from '../content/scenarioValidator';
import { type CardInputMode, useVoiceCard } from '../hooks/useVoiceCard';
import type { PhraseScoreResult } from '../speech/ptBrScoring';
import type { SpeechRecognizerService } from '../speech/SpeechRecognizerService';
import { colors } from '../theme/colors';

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

  const scrollRef = useRef<ScrollView>(null);

  const voice = useVoiceCard({
    card,
    audioPlayer,
    speechRecognizer,
    onScored,
  });

  useEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [card.id]);

  const isPlayingNormal = voice.isPlayingAudio && voice.playbackRate === 1.0;
  const isPlayingSlow = voice.isPlayingAudio && voice.playbackRate === 0.75;
  const isLastCard = stepIndex >= totalSteps - 1 && !curveballCard;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.topBar}>
          <TouchableOpacity
            onPress={onExit}
            style={styles.backButton}
            accessibilityRole="button"
          >
            <Text style={styles.backText}>← Voltar</Text>
          </TouchableOpacity>
          <Text style={styles.sessionLabel} numberOfLines={1}>
            {sessionTitle}
          </Text>
          <Text style={styles.stepLabel}>
            {stepIndex + 1}/{totalSteps}
          </Text>
        </View>
        <View style={styles.stepTrack}>
          {Array.from({ length: totalSteps }, (_, idx) => (
            <View
              key={idx}
              style={[styles.stepSegment, idx <= stepIndex && styles.stepSegmentDone]}
            />
          ))}
        </View>
      </View>

      <ScrollView
        ref={scrollRef}
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.promptCard, card.isCurveball && styles.curveballPromptCard]}>
          <View style={styles.speakerRow}>
            <Text style={styles.speakerName}>{card.speaker}</Text>
            {card.isCurveball ? (
              <View style={styles.curveballPill}>
                <Text style={styles.curveballPillText}>Curva!</Text>
              </View>
            ) : null}
          </View>
          <Text style={styles.promptPt}>{card.promptPt}</Text>

          {showTranslation ? <Text style={styles.promptEn}>{card.promptEn}</Text> : null}

          <View style={styles.audioRow}>
            <TouchableOpacity
              style={[
                styles.audioBtn,
                isPlayingNormal && styles.audioBtnActive,
              ]}
              onPress={() => void voice.playPrompt(1.0)}
              accessibilityRole="button"
              accessibilityLabel="Ouvir em velocidade normal"
            >
              <PlayIcon size={12} color={isPlayingNormal ? colors.blue : colors.white} />
              <Text style={[styles.audioBtnText, isPlayingNormal && styles.audioBtnTextActive]}>
                1.0x
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.audioBtn,
                isPlayingSlow && styles.audioBtnActive,
              ]}
              onPress={() => void voice.playPrompt(0.75)}
              accessibilityRole="button"
              accessibilityLabel="Ouvir devagar"
            >
              <Text style={[styles.audioBtnText, isPlayingSlow && styles.audioBtnTextActive]}>
                🐢 0.75x
              </Text>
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
              Falar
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
              Montar Frase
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
              accessibilityRole="button"
              accessibilityLabel="Segure para falar"
              style={({ pressed }) => [
                styles.flagButton,
                (pressed || voice.isListening) && styles.flagButtonActive,
              ]}
            >
              <View style={styles.flagArt}>
                <FlagRhombus width={264} height={172} />
                <View style={styles.flagDisc}>
                  <FlagDisc
                    size={104}
                    color={voice.isListening ? colors.white : colors.flagBlue}
                    bandColor={voice.isListening ? colors.blueBorder : colors.white}
                  >
                    <View style={styles.flagMic}>
                      <MicIcon
                        size={48}
                        color={voice.isListening ? colors.flagBlue : colors.flagYellow}
                      />
                    </View>
                  </FlagDisc>
                </View>
              </View>
              <Text style={styles.flagButtonText}>
                {voice.isListening ? 'Solte ao terminar' : 'Segure para falar'}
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
            onLayout={(event) =>
              scrollRef.current?.scrollTo({ y: event.nativeEvent.layout.y - 16, animated: true })
            }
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
                  <Text style={styles.curveballBtnText}>Curva!</Text>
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
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.page,
  },
  header: {
    backgroundColor: colors.green,
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 16,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  backButton: {
    minWidth: 72,
    minHeight: 44,
    justifyContent: 'center',
  },
  backText: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.white,
  },
  sessionLabel: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.white,
    flex: 1,
    textAlign: 'center',
  },
  stepLabel: {
    minWidth: 72,
    textAlign: 'right',
    fontSize: 14,
    fontWeight: '700',
    color: colors.onGreenMuted,
  },
  stepTrack: {
    flexDirection: 'row',
    gap: 6,
  },
  stepSegment: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.28)',
  },
  stepSegmentDone: {
    backgroundColor: colors.flagYellow,
  },
  scroll: {
    flex: 1,
  },
  content: {
    padding: 20,
    paddingBottom: 48,
  },
  promptCard: {
    backgroundColor: colors.white,
    borderRadius: 24,
    borderTopLeftRadius: 6,
    padding: 20,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 12,
  },
  curveballPromptCard: {
    borderColor: colors.yellowBorder,
    backgroundColor: colors.yellowSoft,
  },
  speakerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  speakerName: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.green,
  },
  curveballPill: {
    backgroundColor: colors.flagYellow,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
  },
  curveballPillText: {
    fontSize: 12,
    fontWeight: '900',
    color: colors.blue,
  },
  promptPt: {
    fontSize: 24,
    fontWeight: '800',
    color: colors.text,
    lineHeight: 31,
    letterSpacing: -0.3,
  },
  promptEn: {
    fontSize: 15,
    lineHeight: 21,
    color: colors.textMuted,
    marginTop: 8,
  },
  audioRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 16,
  },
  audioBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 44,
    backgroundColor: colors.blue,
    paddingHorizontal: 14,
    borderRadius: 14,
  },
  audioBtnActive: {
    backgroundColor: colors.flagYellow,
  },
  audioBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.white,
  },
  audioBtnTextActive: {
    color: colors.blue,
  },
  secondaryChip: {
    marginLeft: 'auto',
    minHeight: 44,
    justifyContent: 'center',
    paddingLeft: 8,
  },
  secondaryChipText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.blue,
  },
  targetCard: {
    paddingHorizontal: 4,
    marginBottom: 12,
  },
  targetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  targetLabel: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.text,
  },
  hintLink: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.green,
    paddingVertical: 10,
    paddingLeft: 12,
  },
  hintPlaceholder: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.textMuted,
  },
  hintBox: {
    padding: 14,
    backgroundColor: colors.greenSoft,
    borderRadius: 14,
  },
  hintText: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.text,
  },
  targetPreview: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '800',
    color: colors.green,
    marginTop: 4,
  },
  modeToggle: {
    flexDirection: 'row',
    backgroundColor: colors.track,
    borderRadius: 16,
    padding: 4,
    marginBottom: 12,
  },
  modeOption: {
    flex: 1,
    minHeight: 44,
    justifyContent: 'center',
    borderRadius: 12,
    alignItems: 'center',
  },
  modeOptionActive: {
    backgroundColor: colors.white,
  },
  modeOptionText: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textMuted,
  },
  modeOptionTextActive: {
    color: colors.green,
    fontWeight: '800',
  },
  fallbackBanner: {
    backgroundColor: colors.yellowSoft,
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: colors.yellowBorder,
  },
  fallbackText: {
    fontSize: 14,
    color: colors.text,
    lineHeight: 20,
  },
  errorBanner: {
    backgroundColor: colors.errorSoft,
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: colors.errorBorder,
  },
  errorText: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.error,
  },
  voicePanel: {
    gap: 12,
  },
  transcriptBox: {
    backgroundColor: colors.white,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  transcriptLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textMuted,
    marginBottom: 4,
  },
  // Two lines tall so the talk button never moves under the finger mid-recording.
  transcriptValue: {
    minHeight: 44,
    fontSize: 16,
    color: colors.text,
    lineHeight: 22,
  },
  // The talk button is the flag itself: green field, yellow rhombus, blue globe.
  flagButton: {
    backgroundColor: colors.flagGreen,
    borderRadius: 24,
    paddingTop: 16,
    paddingBottom: 18,
    alignItems: 'center',
  },
  flagButtonActive: {
    backgroundColor: colors.green,
    transform: [{ scale: 0.98 }],
  },
  flagArt: {
    width: 264,
    height: 172,
  },
  flagDisc: {
    position: 'absolute',
    left: 80,
    top: 34,
  },
  flagMic: {
    marginTop: 34,
  },
  flagButtonText: {
    marginTop: 8,
    color: colors.white,
    fontSize: 20,
    fontWeight: '800',
  },
  builderPanel: {
    gap: 14,
  },
  selectedTray: {
    backgroundColor: colors.white,
    borderRadius: 18,
    padding: 14,
    minHeight: 84,
    borderWidth: 2,
    borderColor: colors.greenBorder,
    justifyContent: 'center',
  },
  trayPlaceholder: {
    fontSize: 15,
    color: colors.textMuted,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  selectedChip: {
    backgroundColor: colors.blue,
    borderWidth: 1,
    borderColor: colors.blue,
    paddingHorizontal: 14,
    minHeight: 44,
    justifyContent: 'center',
    borderRadius: 14,
  },
  selectedChipText: {
    color: colors.white,
    fontSize: 15,
    fontWeight: '700',
  },
  bankChip: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.blueBorder,
    paddingHorizontal: 14,
    minHeight: 44,
    justifyContent: 'center',
    borderRadius: 14,
  },
  bankChipText: {
    color: colors.blue,
    fontSize: 15,
    fontWeight: '700',
  },
  builderActions: {
    flexDirection: 'row',
    gap: 10,
  },
  clearBtn: {
    paddingHorizontal: 20,
    minHeight: 52,
    borderRadius: 16,
    backgroundColor: colors.track,
    justifyContent: 'center',
  },
  clearBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
  },
  submitBtn: {
    flex: 1,
    minHeight: 52,
    borderRadius: 16,
    backgroundColor: colors.green,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitBtnText: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.white,
  },
  scoreCard: {
    marginTop: 16,
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
  },
  scoreCardPass: {
    backgroundColor: colors.greenSoft,
    borderColor: colors.greenBorder,
  },
  scoreCardRetry: {
    backgroundColor: colors.yellowSoft,
    borderColor: colors.yellowBorder,
  },
  scoreHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  scorePercent: {
    fontSize: 40,
    lineHeight: 46,
    fontWeight: '900',
    letterSpacing: -1,
    color: colors.text,
  },
  scoreBadge: {
    fontSize: 14,
    fontWeight: '800',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
    overflow: 'hidden',
  },
  scoreBadgePass: {
    backgroundColor: colors.green,
    color: colors.white,
  },
  scoreBadgeRetry: {
    backgroundColor: colors.flagYellow,
    color: colors.blue,
  },
  scoreFeedback: {
    fontSize: 16,
    color: colors.text,
    lineHeight: 22,
    marginBottom: 8,
  },
  scoreExpected: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.textMuted,
    fontWeight: '600',
  },
  missingWords: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.text,
    marginTop: 4,
  },
  scoreActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
  },
  retryBtn: {
    paddingHorizontal: 20,
    minHeight: 50,
    justifyContent: 'center',
    borderRadius: 16,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.blueBorder,
  },
  retryBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.blue,
  },
  curveballBtn: {
    flex: 1,
    minHeight: 50,
    justifyContent: 'center',
    borderRadius: 16,
    backgroundColor: colors.flagYellow,
    alignItems: 'center',
  },
  curveballBtnText: {
    fontSize: 16,
    fontWeight: '900',
    color: colors.blue,
  },
  nextBtn: {
    flex: 1,
    minHeight: 50,
    justifyContent: 'center',
    borderRadius: 16,
    backgroundColor: colors.blue,
    alignItems: 'center',
  },
  nextBtnText: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.white,
  },
});
