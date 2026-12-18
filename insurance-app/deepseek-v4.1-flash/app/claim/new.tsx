import React, { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useApp } from '@/state/AppContext';
import { ClaimWizardLayout, WizardTitle } from '@/components/ClaimWizard';
import { AppText, scaleFor } from '@/ui/AppText';
import { Button } from '@/ui/Button';
import { Icon, IconName } from '@/ui/Icon';
import { colors, radius } from '@/ui/theme';
import { tapFeedback } from '@/lib/feedback';
import { CATEGORY_META, INCIDENT_CHOICES } from '@/data/seed';
import type { Category } from '@/lib/types';

const CATEGORIES: { key: Category; icon: IconName; desc: string }[] = [
  { key: 'auto', icon: 'car-sport-outline', desc: '2019 Subaru Forester' },
  { key: 'home', icon: 'home-outline', desc: '18 Juniper Lane' },
  { key: 'boat', icon: 'boat-outline', desc: '2016 Sea Ray · “Second Cup”' },
];

function slug(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}

export default function NewClaimScreen() {
  const router = useRouter();
  const { draft, updateDraft, ensureDraft, clearDraft, textSize } = useApp();
  const [pickedOther, setPickedOther] = useState(false);
  const scale = Math.min(scaleFor(textSize), 1.45);

  useEffect(() => {
    if (!draft) ensureDraft();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const category = draft?.category;
  const what = draft?.what ?? '';
  const choices = category ? INCIDENT_CHOICES[category] : [];
  const labels = choices.map((c) => c.label);
  const customSelected = pickedOther || (!!category && !!what && !labels.includes(what));
  const canContinue = !!category && what.trim().length > 1;

  const handleBack = () => {
    if (draft && !draft.category && !draft.what && !draft.note && draft.photos.length === 0) {
      clearDraft();
    }
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  const chooseCategory = (key: Category) => {
    void tapFeedback();
    if (key !== category) {
      setPickedOther(false);
      updateDraft({ category: key });
    }
  };

  return (
    <ClaimWizardLayout
      step={1}
      onBack={handleBack}
      scrollTestID="claim-new-scroll"
      footer={
        <Button
          testID="claim-next"
          label="Next: Where & when"
          rightIcon="arrow-forward"
          disabled={!canContinue}
          onPress={() => router.push('/claim/details')}
          accessibilityHint="Goes to the where and when step"
        />
      }
    >
      <WizardTitle
        eyebrow="Report a claim"
        title="What happened?"
        subtitle="Start with the big thing. It takes about two minutes, and you can put it down and come back."
      />

      <AppText variant="h3" style={{ marginBottom: 8 }}>
        1. What does it affect?
      </AppText>
      <View style={{ marginBottom: 18 }}>
        {CATEGORIES.map((c, index) => {
          const selected = category === c.key;
          return (
            <Pressable
              key={c.key}
              testID={`claim-category-${c.key}`}
              accessibilityRole="radio"
              accessibilityLabel={`${CATEGORY_META[c.key].label}. ${c.desc}`}
              accessibilityState={{ checked: selected }}
              aria-checked={selected}
              onPress={() => chooseCategory(c.key)}
              style={({ pressed }) => [
                styles.optionRow,
                index > 0 && { marginTop: 9 },
                selected && styles.optionSelected,
                pressed && { opacity: 0.82 },
                Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null,
              ]}
            >
              <View style={[styles.iconCircle, selected && { backgroundColor: colors.pine }]}>
                <Icon name={c.icon} size={25} color={selected ? colors.inkOnDark : colors.pine} />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <AppText variant="h3" color={colors.ink}>
                  {CATEGORY_META[c.key].label}
                </AppText>
                <AppText variant="small" style={{ marginTop: 1 }}>
                  {c.desc}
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
      </View>

      {category ? (
        <>
          <AppText variant="h3" style={{ marginBottom: 4 }}>
            2. What happened?
          </AppText>
          <AppText variant="small" style={{ marginBottom: 10 }}>
            Pick the closest one. You can explain more in a note at the end.
          </AppText>
          {choices.map((choice, index) => {
            const isOther = choice.label === 'Something else';
            const selected = isOther ? customSelected : !customSelected && what === choice.label;
            return (
              <Pressable
                key={choice.label}
                testID={`claim-what-${slug(choice.label)}`}
                accessibilityRole="radio"
                accessibilityLabel={`${choice.label}. ${choice.sub}`}
                accessibilityState={{ checked: selected }}
                aria-checked={selected}
                onPress={() => {
                  void tapFeedback();
                  if (isOther) {
                    setPickedOther(true);
                    updateDraft({ what: '' });
                  } else {
                    setPickedOther(false);
                    updateDraft({ what: choice.label });
                  }
                }}
                style={({ pressed }) => [
                  styles.whatRow,
                  index > 0 && { marginTop: 8 },
                  selected && styles.optionSelected,
                  pressed && { opacity: 0.82 },
                  Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null,
                ]}
              >
                <View style={{ flex: 1, minWidth: 0 }}>
                  <AppText variant="bodyBold" color={colors.ink}>
                    {choice.label}
                  </AppText>
                  <AppText variant="caption" style={{ marginTop: 1 }}>
                    {choice.sub}
                  </AppText>
                </View>
                <Icon
                  name={selected ? 'checkmark-circle' : 'ellipse-outline'}
                  size={27}
                  color={selected ? colors.pine : colors.lineStrong}
                />
              </Pressable>
            );
          })}
          {customSelected ? (
            <View style={{ marginTop: 12 }}>
              <AppText variant="label" style={{ marginBottom: 6 }}>
                What happened, in a few words?
              </AppText>
              <TextInput
                testID="claim-what-custom"
                accessibilityLabel="What happened, in a few words"
                value={what}
                onChangeText={(text) => updateDraft({ what: text })}
                placeholder="For example: Tree fell on the garage"
                placeholderTextColor={colors.inkMuted}
                style={[
                  styles.input,
                  { fontSize: 18 * scale, lineHeight: 25 * scale, minHeight: 56 + 8 * (scale - 1) },
                ]}
                returnKeyType="done"
              />
            </View>
          ) : null}
        </>
      ) : (
        <View style={styles.hintBox}>
          <Icon name="arrow-up-circle-outline" size={22} color={colors.inkSoft} />
          <AppText variant="smallMedium" color={colors.inkSoft} style={{ flex: 1 }}>
            Pick your car, home or boat first. We’ll only ask questions that fit.
          </AppText>
        </View>
      )}

      {!canContinue ? (
        <AppText variant="small" color={colors.inkSoft} style={{ marginTop: 14 }}>
          {!category
            ? 'Choose one above to keep going.'
            : 'Choose what happened above to keep going.'}
        </AppText>
      ) : null}
    </ClaimWizardLayout>
  );
}

const styles = StyleSheet.create({
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 70,
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.line,
    borderRadius: radius.lg,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  optionSelected: {
    borderColor: colors.pine,
    backgroundColor: colors.pineMist,
  },
  iconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.pineMist,
    alignItems: 'center',
    justifyContent: 'center',
  },
  whatRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 62,
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.line,
    borderRadius: radius.lg,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  input: {
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.lineStrong,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: 11,
    color: colors.ink,
    fontFamily: 'Manrope_500Medium',
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null),
  },
  hintBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.lg,
    padding: 14,
  },
});
