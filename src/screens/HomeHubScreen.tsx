import React from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { FlagDisc, FlagRhombus } from '../components/FlagShapes';
import type { ScenarioCard, ScenarioDeck } from '../content/scenarioValidator';
import type { DailyStatusView } from '../daily/DailyChallengeRepository';
import type { SrsCardState } from '../srs/sm2Scheduler';
import { colors } from '../theme/colors';

export interface HomeHubScreenProps {
  decks: ScenarioDeck[];
  dailyStatus: DailyStatusView | null;
  dailyCard: ScenarioCard | undefined;
  dueCount: number;
  srsStatesById: Record<string, SrsCardState>;
  isLoading: boolean;
  onStartDeck: (deck: ScenarioDeck) => void;
  onStartDailyChallenge: () => void;
  onStartDueReview: () => void;
}

/** Scenario tiles rotate through the flag colors. */
const DECK_TILE_COLORS = [colors.flagYellow, colors.flagGreen, colors.flagBlue];

/** Southern Cross, as it sits on the flag: [left %, top %, size]. */
const SOUTHERN_CROSS = [
  [86, 16, 6],
  [86, 62, 8],
  [79, 36, 6],
  [93, 32, 5],
  [90, 44, 3],
] as const;

function formatDays(count: number): string {
  return `${count} ${count === 1 ? 'dia' : 'dias'}`;
}

export function HomeHubScreen({
  decks,
  dailyStatus,
  dailyCard,
  dueCount,
  srsStatesById,
  isLoading,
  onStartDeck,
  onStartDailyChallenge,
  onStartDueReview,
}: HomeHubScreenProps) {
  const streak = dailyStatus?.currentStreak ?? 0;
  const freezes = dailyStatus?.freezesAvailable ?? 0;

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <View style={styles.overscrollFill} />
        <View style={styles.headerText}>
          <Text style={styles.brand}>Fala Aí!</Text>
          <Text style={styles.tagline}>Português brasileiro na vida real</Text>
          <View
            style={styles.freezeBadge}
            accessible
            accessibilityLabel={`Congelamentos disponíveis: ${freezes}`}
          >
            <Text style={styles.freezeText}>🧊 {freezes}</Text>
          </View>
        </View>
        <View
          style={styles.emblem}
          accessible
          accessibilityLabel={`Sequência atual: ${formatDays(streak)}`}
        >
          <FlagRhombus width={140} height={106} />
          <View style={styles.emblemDisc}>
            <FlagDisc size={74}>
              <View style={styles.streak}>
                <Text
                  style={[styles.streakNumber, streak >= 100 && styles.streakNumberLong]}
                  maxFontSizeMultiplier={1}
                >
                  {streak}
                </Text>
                <Text style={styles.streakLabel} maxFontSizeMultiplier={1}>
                  {streak === 1 ? 'dia' : 'dias'}
                </Text>
              </View>
            </FlagDisc>
          </View>
        </View>
      </View>

      <View style={styles.sections}>
        <TouchableOpacity
          style={styles.heroCard}
          onPress={onStartDailyChallenge}
          disabled={isLoading || !dailyCard}
          activeOpacity={0.9}
          accessibilityRole="button"
        >
          {SOUTHERN_CROSS.map(([left, top, size]) => (
            <View
              key={`${left}-${top}`}
              style={[
                styles.star,
                {
                  left: `${left}%`,
                  top: `${top}%`,
                  width: size,
                  height: size,
                  borderRadius: size / 2,
                },
              ]}
            />
          ))}
          <Text style={styles.heroEyebrow}>Desafio do dia</Text>
          <Text style={styles.heroTitle}>
            {dailyCard ? dailyCard.promptPt : 'Carregando cenário...'}
          </Text>
          <Text style={styles.heroSubtitle}>
            {dailyStatus?.completedToday
              ? `Sequência atual: ${formatDays(streak)} · Recorde: ${dailyStatus.longestStreak}`
              : 'Responda em voz alta ou monte a frase para somar +1 dia na sequência.'}
          </Text>
          <View
            style={[styles.heroAction, dailyStatus?.completedToday && styles.heroActionDone]}
          >
            <Text
              style={[
                styles.heroActionText,
                dailyStatus?.completedToday && styles.heroActionTextDone,
              ]}
            >
              {dailyStatus?.completedToday ? '✓ Feito hoje' : 'Começar'}
            </Text>
          </View>
        </TouchableOpacity>

        {dailyStatus?.freezeProtected ? (
          <View style={styles.noticeBanner}>
            <Text style={styles.noticeText}>
              🧊 Seu congelamento está protegendo sua sequência! Complete o desafio de hoje
              para manter o ritmo.
            </Text>
          </View>
        ) : null}

        <TouchableOpacity
          style={[styles.reviewCard, dueCount > 0 && styles.reviewCardActive]}
          onPress={onStartDueReview}
          disabled={isLoading || dueCount === 0}
          activeOpacity={0.85}
          accessibilityRole="button"
        >
          <View style={styles.reviewLeft}>
            <Text style={styles.reviewTitle}>Revisão SRS</Text>
            <Text style={styles.reviewSubtitle}>
              {dueCount > 0
                ? `${dueCount} ${dueCount === 1 ? 'cartão vencido' : 'cartões vencidos'} para fixar hoje`
                : 'Tudo em dia! Nenhum cartão vencido agora.'}
            </Text>
          </View>
          <View style={[styles.countPill, dueCount > 0 && styles.countPillActive]}>
            <Text style={[styles.countPillText, dueCount > 0 && styles.countPillTextActive]}>
              {dueCount > 0 ? dueCount : '✓'}
            </Text>
          </View>
        </TouchableOpacity>

        <Text style={styles.sectionTitle}>Cenários</Text>

        {decks.map((deck, deckIndex) => {
          const practicedCount = deck.cards.filter(
            (card) => (srsStatesById[card.id]?.lastReviewedAtMs ?? null) !== null
          ).length;
          const curveballCount = deck.cards.filter((card) => card.isCurveball).length;
          const tileColor = DECK_TILE_COLORS[deckIndex % DECK_TILE_COLORS.length];

          return (
            <TouchableOpacity
              key={deck.id}
              style={styles.deckCard}
              onPress={() => onStartDeck(deck)}
              activeOpacity={0.85}
              accessibilityRole="button"
            >
              <View style={[styles.deckIconWrap, { backgroundColor: tileColor }]}>
                <Text style={styles.deckEmoji}>{deck.emoji}</Text>
              </View>
              <View style={styles.deckBody}>
                <Text style={styles.deckTitle}>{deck.title}</Text>
                <Text style={styles.deckSubtitle}>{deck.subtitle}</Text>
                <View style={styles.progressRow}>
                  {deck.cards.map((card, cardIndex) => (
                    <View
                      key={card.id}
                      style={[
                        styles.progressSegment,
                        cardIndex < practicedCount && styles.progressSegmentDone,
                      ]}
                    />
                  ))}
                </View>
                <View style={styles.deckMetaRow}>
                  <Text style={styles.deckMeta}>
                    {practicedCount}/{deck.cards.length} praticados
                  </Text>
                  {curveballCount > 0 ? (
                    <View style={styles.curveballBadge}>
                      <Text style={styles.curveballBadgeText}>⚡ {curveballCount} {curveballCount === 1 ? 'curva' : 'curvas'}</Text>
                    </View>
                  ) : null}
                </View>
              </View>
            </TouchableOpacity>
          );
        })}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.page,
  },
  content: {
    paddingBottom: 48,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.green,
    paddingLeft: 20,
    paddingRight: 12,
    paddingTop: 16,
    paddingBottom: 72,
  },
  // Keeps the header green when the list is pulled down past its top on iOS.
  overscrollFill: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: -600,
    height: 600,
    backgroundColor: colors.green,
  },
  headerText: {
    flex: 1,
    alignItems: 'flex-start',
  },
  brand: {
    fontSize: 38,
    lineHeight: 44,
    fontWeight: '900',
    color: colors.white,
    letterSpacing: -1,
  },
  tagline: {
    fontSize: 15,
    lineHeight: 20,
    color: colors.onGreenMuted,
    marginTop: 2,
    maxWidth: 170,
  },
  freezeBadge: {
    marginTop: 12,
    backgroundColor: colors.white,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
  },
  freezeText: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.blue,
  },
  emblem: {
    width: 140,
    height: 106,
  },
  emblemDisc: {
    position: 'absolute',
    left: 33,
    top: 16,
  },
  streak: {
    alignItems: 'center',
    marginTop: 26,
  },
  streakNumber: {
    fontSize: 24,
    lineHeight: 26,
    fontWeight: '900',
    color: colors.white,
  },
  streakNumberLong: {
    fontSize: 18,
  },
  streakLabel: {
    fontSize: 11,
    lineHeight: 13,
    fontWeight: '700',
    color: colors.white,
  },
  sections: {
    paddingHorizontal: 20,
    marginTop: -48,
  },
  heroCard: {
    backgroundColor: colors.blue,
    borderRadius: 24,
    padding: 22,
    marginBottom: 14,
    overflow: 'hidden',
  },
  star: {
    position: 'absolute',
    backgroundColor: colors.white,
  },
  heroEyebrow: {
    color: colors.flagYellow,
    fontSize: 14,
    fontWeight: '800',
    marginBottom: 8,
  },
  heroTitle: {
    color: colors.white,
    fontSize: 24,
    fontWeight: '800',
    lineHeight: 30,
    letterSpacing: -0.3,
    marginBottom: 8,
    marginRight: '22%',
  },
  heroSubtitle: {
    color: colors.onBlueMuted,
    fontSize: 14,
    lineHeight: 20,
    marginRight: '22%',
  },
  heroAction: {
    marginTop: 18,
    backgroundColor: colors.flagYellow,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
  },
  heroActionDone: {
    backgroundColor: colors.green,
  },
  heroActionText: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.blue,
  },
  heroActionTextDone: {
    color: colors.white,
  },
  noticeBanner: {
    backgroundColor: colors.blueSoft,
    borderRadius: 16,
    padding: 14,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: colors.blueBorder,
  },
  noticeText: {
    fontSize: 14,
    color: colors.blue,
    lineHeight: 20,
  },
  reviewCard: {
    backgroundColor: colors.white,
    borderRadius: 18,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 28,
    borderWidth: 1,
    borderColor: colors.border,
  },
  reviewCardActive: {
    backgroundColor: colors.yellowSoft,
    borderColor: colors.yellowBorder,
  },
  reviewLeft: {
    flex: 1,
    marginRight: 12,
  },
  reviewTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.text,
  },
  reviewSubtitle: {
    fontSize: 14,
    lineHeight: 19,
    color: colors.textMuted,
    marginTop: 2,
  },
  countPill: {
    minWidth: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.greenSoft,
    paddingHorizontal: 10,
  },
  countPillActive: {
    backgroundColor: colors.blue,
  },
  countPillText: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.green,
  },
  countPillTextActive: {
    color: colors.white,
  },
  sectionTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.text,
    letterSpacing: -0.3,
    marginBottom: 12,
  },
  deckCard: {
    backgroundColor: colors.white,
    borderRadius: 20,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  deckIconWrap: {
    width: 72,
    alignSelf: 'stretch',
    minHeight: 84,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  deckEmoji: {
    fontSize: 34,
  },
  deckBody: {
    flex: 1,
  },
  deckTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.text,
  },
  deckSubtitle: {
    fontSize: 14,
    color: colors.textMuted,
    marginTop: 2,
  },
  progressRow: {
    flexDirection: 'row',
    gap: 4,
    marginTop: 10,
  },
  progressSegment: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.track,
  },
  progressSegmentDone: {
    backgroundColor: colors.flagGreen,
  },
  deckMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 8,
  },
  deckMeta: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textMuted,
  },
  curveballBadge: {
    backgroundColor: colors.yellowSoft,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  curveballBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.blue,
  },
});
