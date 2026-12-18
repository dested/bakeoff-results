import React from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useApp } from '@/state/AppContext';
import { FlowHeader } from '@/components/Header';
import { Card } from '@/ui/Card';
import { AppText } from '@/ui/AppText';
import { Icon } from '@/ui/Icon';
import { colors, radius, space } from '@/ui/theme';
import { tapFeedback } from '@/lib/feedback';
import type { TextSize } from '@/lib/types';

const OPTIONS: { key: TextSize; title: string; sub: string; sample: number }[] = [
  { key: 'standard', title: 'Standard', sub: 'Our usual size, already larger than most apps.', sample: 26 },
  { key: 'large', title: 'Large', sub: 'A little bigger. Good for reading in poor light.', sample: 33 },
  { key: 'largest', title: 'Largest', sub: 'The biggest text we offer. Every screen adjusts.', sample: 40 },
];

export default function SettingsScreen() {
  const router = useRouter();
  const { textSize, setTextSize } = useApp();

  const close = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  return (
    <SafeAreaView edges={['top', 'bottom', 'left', 'right']} style={styles.safe}>
      <View style={styles.wrap}>
        <FlowHeader onBack={close} backLabel="Done" backTestID="settings-done" />
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          <AppText variant="eyebrow" color={colors.coralDark}>
            Reading &amp; accessibility
          </AppText>
          <AppText variant="h1" style={{ marginTop: 4 }} accessibilityRole="header">
            Text size
          </AppText>
          <AppText variant="body" color={colors.inkSoft} style={{ marginTop: 6, marginBottom: 18 }}>
            Choose the size that’s easiest on your eyes. Every screen changes right away, and we’ll remember your choice.
          </AppText>

          {OPTIONS.map((opt) => {
            const selected = opt.key === textSize;
            return (
              <Pressable
                key={opt.key}
                testID={`text-size-${opt.key}`}
                accessibilityRole="radio"
                accessibilityLabel={`${opt.title} text size. ${opt.sub}`}
                accessibilityState={{ checked: selected }}
                aria-checked={selected}
                onPress={() => {
                  void tapFeedback();
                  setTextSize(opt.key);
                }}
                style={({ pressed }) => [
                  styles.option,
                  selected && styles.optionSelected,
                  pressed && { opacity: 0.85 },
                  Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null,
                ]}
              >
                <View style={[styles.sampleBox, selected && { backgroundColor: colors.pineSoft }]}>
                  <AppText
                    color={selected ? colors.pine : colors.inkSoft}
                    style={{ fontFamily: 'Fraunces_700Bold', fontSize: opt.sample, lineHeight: opt.sample + 10 }}
                  >
                    Aa
                  </AppText>
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <AppText variant="h3" color={colors.ink}>
                    {opt.title}
                  </AppText>
                  <AppText variant="small" style={{ marginTop: 2 }}>
                    {opt.sub}
                  </AppText>
                </View>
                <Icon
                  name={selected ? 'checkmark-circle' : 'ellipse-outline'}
                  size={28}
                  color={selected ? colors.pine : colors.lineStrong}
                />
              </Pressable>
            );
          })}

          <AppText variant="h2" style={{ marginTop: 24, marginBottom: 10 }} accessibilityRole="header">
            Preview
          </AppText>
          <Card tone="warm">
            <AppText variant="eyebrow" color={colors.coralDark}>
              Your home claim
            </AppText>
            <AppText variant="h2" style={{ marginTop: 4 }}>
              Waiting on you: approve the repair quote
            </AppText>
            <AppText variant="body" style={{ marginTop: 8 }}>
              Tidewater Plumbing can fix the cabinet and pipe for $1,840. After your $1,000 deductible, we pay $840 directly to them.
            </AppText>
            <AppText variant="small" style={{ marginTop: 10 }}>
              Small print matters too. If this is hard to read, choose a larger size above.
            </AppText>
          </Card>

          <Card tone="sage" style={{ marginTop: 16 }}>
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
              <Icon name="accessibility-outline" size={24} color={colors.pine} />
              <View style={{ flex: 1 }}>
                <AppText variant="bodyBold" color={colors.pine}>
                  Made to work with your screen reader
                </AppText>
                <AppText variant="small" style={{ marginTop: 4 }}>
                  Harbor &amp; Pine works with VoiceOver on iPhone and TalkBack on Android. Headings, buttons, form choices, claim updates and messages are all announced. Every button is at least 48 points tall, and nothing relies on color alone.
                </AppText>
              </View>
            </View>
          </Card>

          <Card style={{ marginTop: 16 }}>
            <AppText variant="bodyBold">How we chose this layout</AppText>
            <AppText variant="small" style={{ marginTop: 4 }}>
              One thing per screen. Plain words. Big buttons you can reach with your thumb. Important things like “waiting on you” and “no signal” are written out, not hidden in an icon.
            </AppText>
          </Card>
          <View style={{ height: 20 }} />
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg, alignItems: 'center' },
  wrap: { flex: 1, width: '100%', maxWidth: 560 },
  scroll: { paddingHorizontal: space.xl, paddingTop: 6, paddingBottom: 30 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.line,
    borderRadius: radius.xl,
    padding: 14,
    marginBottom: 10,
    minHeight: 86,
  },
  optionSelected: {
    borderColor: colors.pine,
    backgroundColor: colors.surface,
  },
  sampleBox: {
    width: 66,
    height: 66,
    borderRadius: 18,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
