import React, { useState } from 'react';
import { Linking, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useApp } from '@/state/AppContext';
import { ClaimWizardLayout, WizardTitle } from '@/components/ClaimWizard';
import { Sheet } from '@/components/Sheet';
import { SegmentedControl } from '@/components/Common';
import { AppText, scaleFor } from '@/ui/AppText';
import { Button } from '@/ui/Button';
import { Icon, IconName } from '@/ui/Icon';
import { colors, radius } from '@/ui/theme';
import { tapFeedback } from '@/lib/feedback';
import { CATEGORY_META } from '@/data/seed';
import type { Category } from '@/lib/types';

const OTHER_OPTIONS: Record<Category, { label: string; sub: string; icon: IconName }[]> = {
  auto: [
    { label: 'No one else was involved', sub: 'Just me and my car', icon: 'car-sport-outline' },
    { label: 'Another driver', sub: 'I have their name or plate', icon: 'person-outline' },
    { label: 'A passenger or someone I know', sub: 'Friend, family, or neighbor', icon: 'people-outline' },
    { label: 'Someone on the property', sub: 'A person or property was hurt or damaged', icon: 'home-outline' },
  ],
  home: [
    { label: 'No one else was involved', sub: 'Just the house and me', icon: 'home-outline' },
    { label: 'Someone who lives with me', sub: 'Family or housemate', icon: 'people-outline' },
    { label: 'A visitor or guest', sub: 'Someone who was visiting', icon: 'person-outline' },
    { label: 'A neighbor or someone else', sub: 'Their property may be affected', icon: 'business-outline' },
  ],
  boat: [
    { label: 'No one else was involved', sub: 'Just me and the boat', icon: 'boat-outline' },
    { label: 'Someone on another boat', sub: 'Another boater was there', icon: 'people-outline' },
    { label: 'A passenger or someone I know', sub: 'Friend, family, or guest', icon: 'person-outline' },
    { label: 'Someone on the dock or shore', sub: 'A person or property was affected', icon: 'home-outline' },
  ],
};

const PLACE_SUGGESTIONS: Record<Category, string[]> = {
  auto: ['Route 9, near Pine Hollow', '18 Juniper Lane, Harbor Point', 'Harbor Point Marina'],
  home: ['18 Juniper Lane, Harbor Point — kitchen', '18 Juniper Lane, Harbor Point — basement', '18 Juniper Lane, Harbor Point — roof'],
  boat: ['Harbor Point Marina, Slip B-14', 'Near the point, Harbor Point Lake', '18 Juniper Lane, Harbor Point'],
};

export default function ClaimDetailsScreen() {
  const router = useRouter();
  const { draft, updateDraft, textSize } = useApp();
  const [editingWhere, setEditingWhere] = useState(false);
  const [show911, setShow911] = useState(false);
  const scale = Math.min(scaleFor(textSize), 1.45);

  if (!draft || !draft.category || !draft.what) {
    return (
      <ClaimWizardLayout
        step={2}
        onBack={() => router.replace('/')}
        footer={
          <Button
            label="Start a claim"
            rightIcon="arrow-forward"
            onPress={() => router.replace('/claim/new')}
          />
        }
      >
        <WizardTitle eyebrow="Where & when" title="Let’s start with what happened." subtitle="We need the first step before we can fill in where and when." />
      </ClaimWizardLayout>
    );
  }

  const category = draft.category;
  const cat = CATEGORY_META[category];
  const others = OTHER_OPTIONS[category];
  const whereOk = draft.where.trim().length > 1;
  const whenOk = draft.whenChoice !== 'other' || draft.whenLabel.trim().length > 1;
  const canContinue = draft.safe !== undefined && !!draft.others && whereOk && whenOk;

  const call911 = async () => {
    void tapFeedback(true);
    if (Platform.OS === 'web') {
      setShow911(true);
      return;
    }
    try {
      await Linking.openURL('tel:911');
    } catch {
      setShow911(true);
    }
  };

  return (
    <ClaimWizardLayout
      step={2}
      onBack={() => {
        if (router.canGoBack()) router.back();
        else router.replace('/claim/new');
      }}
      scrollTestID="claim-details-scroll"
      footer={
        <Button
          testID="claim-details-next"
          label="Next: Photos & note"
          rightIcon="arrow-forward"
          disabled={!canContinue}
          onPress={() => {
            if (!draft.safe && draft.safe !== false) return;
            router.push('/claim/review');
          }}
          accessibilityHint={
            canContinue
              ? 'Goes to photos and an optional note'
              : 'Answer where, when, safety, and who else was involved first'
          }
        />
      }
    >
      <WizardTitle
        eyebrow="Where & when"
        title="Where and when?"
        subtitle="We filled this in from your phone. Change anything that isn’t right."
      />

      <View style={styles.block}>
        <View style={styles.blockHead}>
          <View style={styles.blockIcon}>
            <Icon name="location-outline" size={23} color={colors.pine} />
          </View>
          <View style={{ flex: 1 }}>
            <AppText variant="eyebrow" color={colors.inkSoft}>
              Where
            </AppText>
            {editingWhere ? (
              <View style={{ marginTop: 6 }}>
                <TextInput
                  testID="claim-where-input"
                  accessibilityLabel="Where did this happen?"
                  value={draft.where}
                  onChangeText={(text) => updateDraft({ where: text })}
                  placeholder="Where did this happen?"
                  placeholderTextColor={colors.inkMuted}
                  style={[styles.input, { fontSize: 18 * scale, lineHeight: 25 * scale }]}
                />
                <View style={styles.suggestRow}>
                  {PLACE_SUGGESTIONS[category].map((s) => (
                    <Pressable
                      key={s}
                      accessibilityRole="button"
                      accessibilityLabel={`Use ${s}`}
                      onPress={() => {
                        void tapFeedback();
                        updateDraft({ where: s });
                      }}
                      style={({ pressed }) => [styles.suggestChip, pressed && { opacity: 0.7 }]}
                    >
                      <AppText variant="smallMedium" color={colors.pine}>
                        {s}
                      </AppText>
                    </Pressable>
                  ))}
                </View>
              </View>
            ) : (
              <AppText variant="h3" color={colors.ink} style={{ marginTop: 3 }}>
                {draft.where || cat.whereDefault}
              </AppText>
            )}
          </View>
          <Pressable
            testID="claim-change-where"
            accessibilityRole="button"
            accessibilityLabel={editingWhere ? 'Done changing where' : 'Change where this happened'}
            onPress={() => {
              void tapFeedback();
              setEditingWhere((v) => !v);
            }}
            style={({ pressed }) => [styles.smallBtn, pressed && { opacity: 0.7 }, Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null]}
          >
            <AppText variant="smallBold" color={colors.pine}>
              {editingWhere ? 'Done' : 'Change'}
            </AppText>
          </Pressable>
        </View>
        {!editingWhere ? (
          <AppText variant="caption" style={{ marginTop: 8, marginLeft: 52 }}>
            From your phone’s location. You can change it if you moved.
          </AppText>
        ) : null}
      </View>

      <View style={styles.block}>
        <View style={styles.blockHead}>
          <View style={styles.blockIcon}>
            <Icon name="time-outline" size={23} color={colors.pine} />
          </View>
          <View style={{ flex: 1 }}>
            <AppText variant="eyebrow" color={colors.inkSoft}>
              When
            </AppText>
            <AppText variant="caption" style={{ marginTop: 2 }}>
              {draft.whenChoice === 'now'
                ? 'From your phone’s clock. We used just now.'
                : draft.whenChoice === 'today'
                  ? 'Earlier today.'
                  : 'Tell us the day or time, as best you remember.'}
            </AppText>
          </View>
        </View>
        <View style={{ marginTop: 12 }}>
          <SegmentedControl
            options={[
              { key: 'now', label: 'Just now' },
              { key: 'today', label: 'Earlier today' },
              { key: 'other', label: 'Another time' },
            ]}
            value={draft.whenChoice}
            onChange={(key) => {
              if (key === 'other') {
                updateDraft({
                  whenChoice: 'other',
                  whenLabel: draft.whenChoice === 'other' ? draft.whenLabel : '',
                });
              } else {
                updateDraft({ whenChoice: key as 'now' | 'today' });
              }
            }}
            testIDPrefix="claim-when"
          />
          {draft.whenChoice === 'other' ? (
            <TextInput
              testID="claim-when-input"
              accessibilityLabel="Tell us when this happened"
              value={draft.whenLabel}
              onChangeText={(text) => updateDraft({ whenChoice: 'other', whenLabel: text })}
              placeholder="For example: Tuesday morning"
              placeholderTextColor={colors.inkMuted}
              style={[styles.input, { marginTop: 10, fontSize: 18 * scale, lineHeight: 25 * scale }]}
            />
          ) : null}
        </View>
      </View>

      <View style={[styles.block, draft.safe === false && { borderColor: '#E4AE9B', backgroundColor: colors.coralMist }]}>
        <AppText variant="h3" style={{ marginBottom: 2 }}>
          Is everyone safe?
        </AppText>
        <AppText variant="small" style={{ marginBottom: 12 }}>
          This helps us take care of people before property.
        </AppText>

        <Pressable
          testID="claim-safe-yes"
          accessibilityRole="radio"
          accessibilityLabel="Yes, everyone is safe. No one is hurt."
          accessibilityState={{ checked: draft.safe === true }}
          aria-checked={draft.safe === true}
          onPress={() => {
            void tapFeedback();
            updateDraft({ safe: true });
          }}
          style={({ pressed }) => [
            styles.safeOption,
            draft.safe === true && styles.safeYesSelected,
            pressed && { opacity: 0.84 },
            Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null,
          ]}
        >
          <View style={[styles.safeIcon, { backgroundColor: draft.safe === true ? colors.success : colors.pineMist }]}>
            <Icon name="heart-outline" size={24} color={draft.safe === true ? colors.inkOnDark : colors.pine} />
          </View>
          <View style={{ flex: 1 }}>
            <AppText variant="bodyBold" color={colors.ink}>
              Yes, everyone is safe
            </AppText>
            <AppText variant="caption" style={{ marginTop: 1 }}>
              No one is hurt.
            </AppText>
          </View>
          <Icon
            name={draft.safe === true ? 'checkmark-circle' : 'ellipse-outline'}
            size={28}
            color={draft.safe === true ? colors.success : colors.lineStrong}
          />
        </Pressable>

        <Pressable
          testID="claim-safe-no"
          accessibilityRole="radio"
          accessibilityLabel="No, someone is hurt. We'll show you how to get help right now."
          accessibilityState={{ checked: draft.safe === false }}
          aria-checked={draft.safe === false}
          onPress={() => {
            void tapFeedback(true);
            updateDraft({ safe: false });
          }}
          style={({ pressed }) => [
            styles.safeOption,
            { marginTop: 9 },
            draft.safe === false && { borderColor: colors.coral, backgroundColor: colors.surface },
            pressed && { opacity: 0.84 },
            Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null,
          ]}
        >
          <View style={[styles.safeIcon, { backgroundColor: draft.safe === false ? colors.coral : colors.coralSoft }]}>
            <Icon name="alert-circle" size={24} color={draft.safe === false ? colors.inkOnDark : colors.coralDark} />
          </View>
          <View style={{ flex: 1 }}>
            <AppText variant="bodyBold" color={colors.ink}>
              No, someone is hurt
            </AppText>
            <AppText variant="caption" style={{ marginTop: 1 }}>
              We’ll show you how to get help right now.
            </AppText>
          </View>
          <Icon
            name={draft.safe === false ? 'checkmark-circle' : 'ellipse-outline'}
            size={28}
            color={draft.safe === false ? colors.coral : colors.lineStrong}
          />
        </Pressable>

        {draft.safe === false ? (
          <View style={styles.urgent} accessibilityLiveRegion="assertive" role="alert">
            <AppText variant="h3" color={colors.coralDark}>
              Call 911 now if anyone is hurt.
            </AppText>
            <AppText variant="small" color={colors.ink} style={{ marginTop: 4 }}>
              Don’t wait for this claim. We can finish it after. Your answers stay saved on this phone.
            </AppText>
            <Button
              testID="claim-call-911"
              label="Call 911"
              icon="call-outline"
              variant="primary"
              size="medium"
              onPress={call911}
              style={{ marginTop: 12 }}
            />
          </View>
        ) : null}
      </View>

      <View style={styles.block}>
        <AppText variant="h3" style={{ marginBottom: 2 }}>
          Was anyone else involved?
        </AppText>
        <AppText variant="small" style={{ marginBottom: 12 }}>
          Choose the closest one. Names and details can wait.
        </AppText>
        {others.map((opt, index) => {
          const selected = draft.others === opt.label;
          return (
            <Pressable
              key={opt.label}
              testID={index === 0 ? 'claim-others-none' : `claim-others-${index}`}
              accessibilityRole="radio"
              accessibilityLabel={`${opt.label}. ${opt.sub}`}
              accessibilityState={{ checked: selected }}
              aria-checked={selected}
              onPress={() => {
                void tapFeedback();
                updateDraft({ others: opt.label });
              }}
              style={({ pressed }) => [
                styles.otherRow,
                index > 0 && { marginTop: 8 },
                selected && styles.optionSelected,
                pressed && { opacity: 0.84 },
                Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null,
              ]}
            >
              <Icon name={opt.icon} size={23} color={selected ? colors.pine : colors.inkSoft} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <AppText variant="bodyBold" color={colors.ink}>
                  {opt.label}
                </AppText>
                <AppText variant="caption" style={{ marginTop: 1 }}>
                  {opt.sub}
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
      </View>

      {!canContinue ? (
        <AppText variant="small" color={colors.inkSoft} style={{ marginTop: 4 }}>
          {!whereOk
            ? 'Add where this happened to keep going.'
            : !whenOk
              ? 'Tell us when this happened to keep going.'
              : draft.safe === undefined
                ? 'Answer “Is everyone safe?” to keep going.'
                : 'Choose who else was involved to keep going.'}
        </AppText>
      ) : null}

      <Sheet
        visible={show911}
        onClose={() => setShow911(false)}
        title="Call 911"
        subtitle="This browser can’t place phone calls."
        testID="call-911-sheet"
      >
        <View style={{ alignItems: 'center', paddingVertical: 8 }}>
          <View style={styles.emergencyCircle}>
            <Icon name="call" size={38} color={colors.inkOnDark} />
          </View>
          <AppText variant="display" align="center" style={{ marginTop: 12 }}>
            911
          </AppText>
          <AppText variant="body" align="center" style={{ marginTop: 8 }}>
            Pick up your phone and dial 911 now. Come back to this claim when you can — it’s saved on this phone.
          </AppText>
        </View>
        <Button
          label="Close"
          variant="secondary"
          size="medium"
          onPress={() => setShow911(false)}
          style={{ marginTop: 14, marginBottom: 8 }}
        />
      </Sheet>
    </ClaimWizardLayout>
  );
}

const styles = StyleSheet.create({
  block: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.xl,
    padding: 16,
    marginBottom: 14,
  },
  blockHead: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  blockIcon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.pineMist,
    alignItems: 'center',
    justifyContent: 'center',
  },
  smallBtn: {
    minHeight: 48,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
  },
  input: {
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.lineStrong,
    borderRadius: radius.md,
    paddingHorizontal: 13,
    paddingVertical: 11,
    minHeight: 54,
    color: colors.ink,
    fontFamily: 'Manrope_500Medium',
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null),
  },
  suggestRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 10,
  },
  suggestChip: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: colors.pineMist,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: '#D2E1D8',
  },
  safeOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    minHeight: 68,
    borderWidth: 1.5,
    borderColor: colors.line,
    borderRadius: radius.lg,
    backgroundColor: colors.surfaceWarm,
    paddingHorizontal: 13,
    paddingVertical: 11,
  },
  safeYesSelected: {
    borderColor: colors.success,
    backgroundColor: colors.pineMist,
  },
  safeIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  urgent: {
    backgroundColor: colors.coralSoft,
    borderRadius: radius.lg,
    padding: 14,
    marginTop: 12,
    borderWidth: 1,
    borderColor: '#EAB9A7',
  },
  otherRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    minHeight: 62,
    backgroundColor: colors.surfaceWarm,
    borderWidth: 1.5,
    borderColor: colors.line,
    borderRadius: radius.lg,
    paddingHorizontal: 13,
    paddingVertical: 10,
  },
  optionSelected: {
    borderColor: colors.pine,
    backgroundColor: colors.pineMist,
  },
  emergencyCircle: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: colors.coral,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
