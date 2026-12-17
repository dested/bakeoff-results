import { useRouter } from 'expo-router';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Face } from '../components/Face';
import { JudgeSeal } from '../components/Gavel';
import { Btn, Label, Screen } from '../components/ui';
import { colors, fonts, radius } from '../lib/theme';

const rules = [
  {
    n: '01',
    title: 'The court is for jokes between friends.',
    body: 'If both people would laugh about it later, it belongs here. If one person would carry it around for a week, it does not.',
  },
  {
    n: '02',
    title: 'Nobody’s body. Nobody’s brain. Nobody’s family or money.',
    body: 'The crime catalogue is about fries, chargers, "on my way", and group chat etiquette. It is structurally incapable of being about the things that actually sting.',
  },
  {
    n: '03',
    title: 'Sentences are silly, never cruel.',
    body: 'Every sentence is a small ridiculous errand. Nothing is designed to humiliate. Nothing involves food, bodies, or public shaming that would last longer than a laugh.',
  },
  {
    n: '04',
    title: 'Anyone can pardon anyone at any time.',
    body: 'One tap. No forms. The gavel will be disappointed and the gavel will recover. Pardoning is a power move, not a loss.',
  },
  {
    n: '05',
    title: 'Appeals can backfire, and that is the joke.',
    body: 'The appeal court is a cat with a wig and a mood. This is funny in the way a friend holding a gavel is funny. It is not funny if it is used to pile on.',
  },
  {
    n: '06',
    title: 'There is no streak that punishes you.',
    body: 'No daily obligations. No losing your progress. Come back in a month and the court will still find you ridiculous, not irresponsible.',
  },
  {
    n: '07',
    title: 'The other people here are made up.',
    body: 'Priya, Marcus, Tessa and the rest are characters with their own grudges. They file cases, vote in character, and hold it against you. That is the game. There is no real person on the other end to hurt.',
  },
];

export default function Charter() {
  const router = useRouter();
  return (
    <View style={{ flex: 1, backgroundColor: colors.parchment }}>
      <Screen style={{ paddingHorizontal: 18, paddingTop: 18 }}>
        <View style={styles.topBar}>
          <Pressable onPress={() => router.back()} hitSlop={12}>
            <Text style={styles.back}>← close</Text>
          </Pressable>
          <Label>THE CHARTER</Label>
          <View style={{ width: 54 }} />
        </View>

        <View style={styles.hero}>
          <JudgeSeal size={72} />
          <Text style={styles.heroTitle}>Kind underneath</Text>
          <Text style={styles.heroBody}>
            Someone sat down and thought about how this could turn into bullying, and then designed it so it
            couldn’t. Here is what they decided.
          </Text>
        </View>

        {rules.map((r, i) => (
          <Animated.View key={r.n} entering={FadeInDown.delay(i * 55)} style={styles.rule}>
            <Text style={styles.ruleN}>{r.n}</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.ruleTitle}>{r.title}</Text>
              <Text style={styles.ruleBody}>{r.body}</Text>
            </View>
          </Animated.View>
        ))}

        <View style={styles.judgeNote}>
          <Face id="judge" size={56} mood="neutral" />
          <Text style={styles.judgeNoteText}>
            “The court has heard enough. The court has heard too much. The court will decide — but only about
            fries.”
          </Text>
        </View>

        <Btn variant="gold" onPress={() => router.back()} style={{ marginTop: 18 }}>
          BACK TO COURT
        </Btn>
        <Text style={styles.footer}>
          Made for a group chat that misses each other. Not for a group chat that fights.
        </Text>
      </Screen>
    </View>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  back: {
    fontFamily: fonts.bodyMed,
    fontSize: 14,
    color: colors.inkSoft,
    width: 54,
  },
  hero: {
    alignItems: 'center',
    backgroundColor: colors.cream,
    borderRadius: radius.lg,
    borderWidth: 2,
    borderColor: colors.gold,
    padding: 20,
  },
  heroTitle: {
    fontFamily: fonts.display,
    fontSize: 28,
    color: colors.ink,
    marginTop: 10,
    letterSpacing: -0.6,
  },
  heroBody: {
    fontFamily: fonts.body,
    fontSize: 13.5,
    color: colors.inkSoft,
    marginTop: 8,
    textAlign: 'center',
    lineHeight: 19,
  },
  rule: {
    flexDirection: 'row',
    backgroundColor: colors.cream,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.parchmentDeep,
    padding: 14,
    marginTop: 10,
  },
  ruleN: {
    fontFamily: fonts.display,
    fontSize: 20,
    color: colors.goldDark,
    width: 38,
  },
  ruleTitle: {
    fontFamily: fonts.bodyBold,
    fontSize: 14.5,
    color: colors.ink,
    lineHeight: 20,
  },
  ruleBody: {
    fontFamily: fonts.body,
    fontSize: 12.5,
    color: colors.inkSoft,
    marginTop: 5,
    lineHeight: 18,
  },
  judgeNote: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 18,
    backgroundColor: colors.wood,
    borderRadius: radius.lg,
    padding: 16,
    gap: 12,
  },
  judgeNoteText: {
    flex: 1,
    fontFamily: fonts.title,
    fontSize: 13.5,
    color: colors.parchment,
    lineHeight: 19,
    fontStyle: 'italic',
  },
  footer: {
    fontFamily: fonts.body,
    fontSize: 11.5,
    color: colors.inkSoft,
    textAlign: 'center',
    marginTop: 12,
    marginBottom: 10,
  },
});
