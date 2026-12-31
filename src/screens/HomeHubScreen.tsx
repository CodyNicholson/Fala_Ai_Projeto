import React from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import type { ScenarioCard, ScenarioDeck } from '../content/scenarioValidator';
import type { DailyStatusView } from '../daily/DailyChallengeRepository';
import type { SrsCardState } from '../srs/sm2Scheduler';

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
  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <View>
          <Text style={styles.brand}>Fala Aí!</Text>
          <Text style={styles.tagline}>Português brasileiro na vida real</Text>
        </View>
        <View style={styles.badgesRow}>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>🔥 {dailyStatus?.currentStreak ?? 0}</Text>
          </View>
          <View style={[styles.badge, styles.freezeBadge]}>
            <Text style={styles.badgeText}>🧊 {dailyStatus?.freezesAvailable ?? 0}</Text>
          </View>
        </View>
      </View>

      {dailyStatus?.freezeProtected ? (
        <View style={styles.noticeBanner}>
          <Text style={styles.noticeText}>
            🧊 Seu congelamento está protegendo sua sequência! Complete o desafio de hoje para manter o ritmo.
          </Text>
        </View>
      ) : null}

      <TouchableOpacity
        style={[
          styles.heroCard,
          dailyStatus?.completedToday ? styles.heroCardDone : styles.heroCardActive,
        ]}
        onPress={onStartDailyChallenge}
        disabled={isLoading || !dailyCard}
        activeOpacity={0.85}
      >
        <View style={styles.heroHeaderRow}>
          <Text style={styles.heroEyebrow}>DESAFIO DO DIA</Text>
          <Text style={styles.heroStatus}>
            {dailyStatus?.completedToday ? '✓ Feito hoje' : 'Pronto'}
          </Text>
        </View>
        <Text style={styles.heroTitle}>
          {dailyCard ? dailyCard.promptPt : 'Carregando cenário...'}
        </Text>
        <Text style={styles.heroSubtitle}>
          {dailyStatus?.completedToday
            ? `Sequência atual: ${dailyStatus.currentStreak} dia(s) · Recorde: ${dailyStatus.longestStreak}`
            : 'Responda em voz alta ou monte a frase para somar +1 dia na sequência.'}
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.reviewCard, dueCount === 0 && styles.reviewCardDisabled]}
        onPress={onStartDueReview}
        disabled={isLoading || dueCount === 0}
        activeOpacity={0.85}
      >
        <View style={styles.reviewLeft}>
          <Text style={styles.reviewTitle}>Revisão SRS</Text>
          <Text style={styles.reviewSubtitle}>
            {dueCount > 0
              ? `${dueCount} cartão(ões) vencido(s) para fixar hoje`
              : 'Tudo em dia! Nenhum cartão vencido agora.'}
          </Text>
        </View>
        <View style={[styles.countPill, dueCount > 0 && styles.countPillActive]}>
          <Text style={[styles.countPillText, dueCount > 0 && styles.countPillTextActive]}>
            {dueCount}
          </Text>
        </View>
      </TouchableOpacity>

      <Text style={styles.sectionTitle}>Cenários</Text>

      {decks.map((deck) => {
        const practicedCount = deck.cards.filter(
          (card) => (srsStatesById[card.id]?.lastReviewedAtMs ?? null) !== null
        ).length;
        const curveballCount = deck.cards.filter((card) => card.isCurveball).length;

        return (
          <TouchableOpacity
            key={deck.id}
            style={styles.deckCard}
            onPress={() => onStartDeck(deck)}
            activeOpacity={0.85}
          >
            <View style={styles.deckIconWrap}>
              <Text style={styles.deckEmoji}>{deck.emoji}</Text>
            </View>
            <View style={styles.deckBody}>
              <Text style={styles.deckTitle}>{deck.title}</Text>
              <Text style={styles.deckSubtitle}>{deck.subtitle}</Text>
              <View style={styles.deckMetaRow}>
                <Text style={styles.deckMeta}>
                  {practicedCount}/{deck.cards.length} praticados
                </Text>
                {curveballCount > 0 ? (
                  <Text style={styles.curveballBadge}>⚡ {curveballCount} curva</Text>
                ) : null}
              </View>
            </View>
            <Text style={styles.chevron}>›</Text>
          </TouchableOpacity>
        );
      })}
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
    paddingBottom: 40,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 18,
  },
  brand: {
    fontSize: 30,
    fontWeight: '800',
    color: '#0D3B2E',
    letterSpacing: -0.5,
  },
  tagline: {
    fontSize: 14,
    color: '#4F635B',
    marginTop: 2,
  },
  badgesRow: {
    flexDirection: 'row',
    gap: 8,
  },
  badge: {
    backgroundColor: '#FFF3E0',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#F5C478',
  },
  freezeBadge: {
    backgroundColor: '#E8F4FC',
    borderColor: '#A7D3F2',
  },
  badgeText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1E2924',
  },
  noticeBanner: {
    backgroundColor: '#E8F4FC',
    borderRadius: 14,
    padding: 12,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#A7D3F2',
  },
  noticeText: {
    fontSize: 13,
    color: '#144B73',
    lineHeight: 18,
  },
  heroCard: {
    borderRadius: 20,
    padding: 20,
    marginBottom: 14,
  },
  heroCardActive: {
    backgroundColor: '#0D3B2E',
  },
  heroCardDone: {
    backgroundColor: '#1E6B52',
  },
  heroHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  heroEyebrow: {
    color: '#F4C95D',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1,
  },
  heroStatus: {
    color: '#DDF5EC',
    fontSize: 12,
    fontWeight: '600',
  },
  heroTitle: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '700',
    lineHeight: 26,
    marginBottom: 8,
  },
  heroSubtitle: {
    color: '#D1E7DF',
    fontSize: 13,
    lineHeight: 18,
  },
  reviewCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 24,
    borderWidth: 1,
    borderColor: '#E0E5DC',
  },
  reviewCardDisabled: {
    opacity: 0.72,
  },
  reviewLeft: {
    flex: 1,
    marginRight: 12,
  },
  reviewTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#16241E',
  },
  reviewSubtitle: {
    fontSize: 13,
    color: '#5A6D65',
    marginTop: 3,
  },
  countPill: {
    minWidth: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#ECEFE8',
    paddingHorizontal: 10,
  },
  countPillActive: {
    backgroundColor: '#E76F51',
  },
  countPillText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#4F635B',
  },
  countPillTextActive: {
    color: '#FFFFFF',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#16241E',
    marginBottom: 12,
  },
  deckCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E0E5DC',
  },
  deckIconWrap: {
    width: 52,
    height: 52,
    borderRadius: 14,
    backgroundColor: '#EEF3EB',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  deckEmoji: {
    fontSize: 26,
  },
  deckBody: {
    flex: 1,
  },
  deckTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#16241E',
  },
  deckSubtitle: {
    fontSize: 13,
    color: '#5A6D65',
    marginTop: 2,
  },
  deckMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 8,
  },
  deckMeta: {
    fontSize: 12,
    fontWeight: '600',
    color: '#3B594D',
  },
  curveballBadge: {
    fontSize: 12,
    fontWeight: '700',
    color: '#B45309',
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  chevron: {
    fontSize: 26,
    color: '#9BA8A1',
    marginLeft: 8,
  },
});
