import React, { useState } from 'react';
import { Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useApp } from '@/state/AppContext';
import { ClaimWizardLayout, WizardTitle } from '@/components/ClaimWizard';
import { PhotoPickerSheet } from '@/components/PhotoPicker';
import { PhotoImage, PhotoLightbox } from '@/components/Photo';
import { AppText, scaleFor } from '@/ui/AppText';
import { Button } from '@/ui/Button';
import { Icon } from '@/ui/Icon';
import { Card } from '@/ui/Card';
import { colors, radius } from '@/ui/theme';
import { tapFeedback } from '@/lib/feedback';
import { draftProgress, whenLabelForDraft } from '@/lib/claims';
import { CATEGORY_META } from '@/data/seed';
import type { PhotoRef } from '@/lib/types';

export default function ClaimReviewScreen() {
  const router = useRouter();
  const { draft, updateDraft, submitDraft, online, textSize, syncing } = useApp();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [preview, setPreview] = useState<PhotoRef | null>(null);
  const scale = Math.min(scaleFor(textSize), 1.45);
  const progress = draftProgress(draft ?? null);

  if (!draft || !draft.category || !draft.what || progress !== 'review') {
    return (
      <ClaimWizardLayout
        step={3}
        onBack={() => {
          if (router.canGoBack()) router.back();
          else router.replace('/');
        }}
        footer={
          <Button
            label="Go back to the claim"
            rightIcon="arrow-forward"
            onPress={() => router.replace(draft?.category && draft?.what ? '/claim/details' : '/claim/new')}
          />
        }
      >
        <WizardTitle
          eyebrow="Photos & note"
          title="A couple of answers are missing."
          subtitle="Go back one step to finish where, when, safety, and who else was involved."
        />
      </ClaimWizardLayout>
    );
  }

  const category = draft.category;
  const cat = CATEGORY_META[category];
  const photoCount = draft.photos.length;

  const submit = () => {
    void tapFeedback(true);
    const result = submitDraft();
    if (result) {
      router.replace(`/claim/saved?id=${encodeURIComponent(result.id)}`);
    }
  };

  return (
    <ClaimWizardLayout
      step={3}
      onBack={() => {
        if (router.canGoBack()) router.back();
        else router.replace('/claim/details');
      }}
      scrollTestID="claim-review-scroll"
      footer={
        <>
          <View style={[styles.sendNote, !online && { backgroundColor: colors.amberSoft, borderColor: '#E9CB93' }]}>
            <Icon
              name={online ? 'shield-checkmark-outline' : 'cloud-offline-outline'}
              size={20}
              color={online ? colors.pine : colors.warning}
            />
            <AppText variant="caption" color={colors.ink} style={{ flex: 1, fontFamily: 'Manrope_600SemiBold' }}>
              {online
                ? "We'll send it to Daniel at Harbor & Pine and show you the moment he replies."
                : "No signal? That's okay. We'll save this claim safely on this phone and send it by itself, once, when signal returns."}
            </AppText>
          </View>
          <Button
            testID="claim-submit"
            label={online ? 'Send claim to Harbor & Pine' : 'Save claim — send when online'}
            icon="paper-plane-outline"
            disabled={syncing && !online}
            onPress={submit}
            accessibilityHint="Files your claim. If you have no signal it is saved on this phone and sent automatically later."
          />
        </>
      }
    >
      <WizardTitle
        eyebrow="Almost done"
        title="Add photos and a note"
        subtitle="Photos help Daniel help you faster, but you can send without one."
      />

      <AppText variant="h3" style={{ marginBottom: 4 }}>
        Photos
      </AppText>
      <AppText variant="small" style={{ marginBottom: 10 }}>
        {photoCount === 0
          ? 'Optional. Even one photo of the damage helps.'
          : `${photoCount} photo${photoCount === 1 ? '' : 's'} added. Tap a photo to see it larger.`}
      </AppText>

      <View style={styles.photoGrid}>
        <Pressable
          testID="claim-add-photo"
          accessibilityRole="button"
          accessibilityLabel={photoCount === 0 ? 'Add a photo' : 'Add another photo'}
          accessibilityHint="Opens camera, photo library, or sample photos"
          onPress={() => {
            void tapFeedback();
            setPickerOpen(true);
          }}
          style={({ pressed }) => [styles.addTile, pressed && { opacity: 0.75 }, Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null]}
        >
          <View style={styles.addIcon}>
            <Icon name="camera-outline" size={26} color={colors.coralDark} />
          </View>
          <AppText variant="smallBold" color={colors.coralDark} style={{ marginTop: 8, textAlign: 'center' }}>
            Add a photo
          </AppText>
          <AppText variant="caption" align="center" style={{ marginTop: 2 }}>
            Camera, library, or sample
          </AppText>
        </Pressable>

        {draft.photos.map((photo) => {
          const label = photo.caption || 'Claim photo';
          return (
            <View key={photo.id} style={styles.photoTile}>
              <Pressable
                accessibilityRole="imagebutton"
                accessibilityLabel={`${label}. View larger.`}
                onPress={() => setPreview(photo)}
                style={({ pressed }) => [styles.photoPress, pressed && { opacity: 0.85 }]}
              >
                <PhotoImage
                  photo={photo}
                  style={styles.photoImg}
                  accessibilityLabel={label}
                  testID={`claim-photo-${photo.id}`}
                />
              </Pressable>
              <Pressable
                testID={`claim-remove-photo-${photo.id}`}
                accessibilityRole="button"
                accessibilityLabel={`Remove photo: ${label}`}
                hitSlop={8}
                onPress={() => {
                  void tapFeedback();
                  updateDraft({ photos: draft.photos.filter((p) => p.id !== photo.id) });
                }}
                style={styles.removeBtn}
              >
                <Icon name="close" size={19} color={colors.inkOnDark} />
              </Pressable>
              <AppText variant="caption" style={{ marginTop: 5 }} numberOfLines={2}>
                {label}
              </AppText>
            </View>
          );
        })}
      </View>

      <AppText variant="h3" style={{ marginTop: 22, marginBottom: 4 }}>
        Anything else Daniel should know?
      </AppText>
      <AppText variant="small" style={{ marginBottom: 8 }}>
        Optional. One or two sentences is plenty.
      </AppText>
      <TextInput
        testID="claim-note"
        accessibilityLabel="Optional note for Daniel"
        value={draft.note}
        onChangeText={(text) => updateDraft({ note: text })}
        placeholder="For example: the car is drivable, or I’m waiting by the mailbox."
        placeholderTextColor={colors.inkMuted}
        multiline
        textAlignVertical="top"
        style={[
          styles.noteInput,
          { fontSize: 17 * scale, lineHeight: 25 * scale, minHeight: 112 + 14 * (scale - 1) },
        ]}
      />

      <View style={styles.summaryHead}>
        <AppText variant="h3">Your claim so far</AppText>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Edit where, when, safety, or others involved"
          onPress={() => router.push('/claim/details')}
          style={({ pressed }) => [styles.editBtn, pressed && { opacity: 0.65 }]}
        >
          <AppText variant="smallBold" color={colors.pine}>
            Edit
          </AppText>
        </Pressable>
      </View>
      <Card tone="warm" style={{ padding: 16 }} testID="claim-summary">
        <SummaryRow label="What" value={draft.what} />
        <SummaryRow label="Where" value={draft.where || cat.whereDefault} />
        <SummaryRow label="When" value={whenLabelForDraft(draft)} />
        <SummaryRow
          label="Safe?"
          value={draft.safe ? 'Yes — everyone is safe' : 'No — someone is hurt'}
          valueColor={draft.safe ? colors.ink : colors.coralDark}
        />
        <SummaryRow label="Others" value={draft.others || 'Not answered'} last />
      </Card>

      <Button
        testID="claim-save-later"
        label="Save and finish later"
        variant="secondary"
        size="medium"
        icon="bookmark-outline"
        onPress={() => {
          void tapFeedback();
          router.replace('/');
        }}
        accessibilityHint="Keeps this draft on your phone. You can pick it up from Today."
        style={{ marginTop: 16 }}
      />
      <AppText variant="caption" align="center" style={{ marginTop: 8 }}>
        Your draft is already saved on this phone, even if the app closes.
      </AppText>

      <PhotoPickerSheet
        visible={pickerOpen}
        onClose={() => setPickerOpen(false)}
        category={category}
        onAdd={(photo) => updateDraft({ photos: [...draft.photos, photo].slice(0, 6) })}
        title="Add a photo to your claim"
        subtitle={`For your ${cat.noun} claim. Photos stay on this phone until you send the claim.`}
      />
      <PhotoLightbox photo={preview} onClose={() => setPreview(null)} />
    </ClaimWizardLayout>
  );
}

function SummaryRow({
  label,
  value,
  valueColor,
  last,
}: {
  label: string;
  value: string;
  valueColor?: string;
  last?: boolean;
}) {
  return (
    <View style={[styles.sumRow, !last && { borderBottomWidth: 1, borderBottomColor: colors.line, paddingBottom: 9, marginBottom: 9 }]}>
      <AppText variant="caption" color={colors.inkSoft} style={styles.sumLabel}>
        {label}
      </AppText>
      <AppText variant="bodyMedium" color={valueColor || colors.ink} style={{ flex: 1, minWidth: 180 }}>
        {value}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  photoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  addTile: {
    flexGrow: 1,
    flexBasis: '44%',
    minWidth: 130,
    minHeight: 146,
    borderRadius: radius.lg,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: '#E4A997',
    backgroundColor: colors.coralMist,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
  },
  addIcon: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoTile: {
    flexGrow: 1,
    flexBasis: '44%',
    minWidth: 130,
  },
  photoPress: {
    borderRadius: radius.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surfaceAlt,
  },
  photoImg: {
    width: '100%',
    aspectRatio: 4 / 3,
  },
  removeBtn: {
    position: 'absolute',
    top: 7,
    right: 7,
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(8,24,20,0.82)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: 'rgba(255,249,236,0.5)',
  },
  noteInput: {
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.lineStrong,
    borderRadius: radius.lg,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: colors.ink,
    fontFamily: 'Manrope_400Regular',
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null),
  },
  summaryHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 22,
    marginBottom: 8,
  },
  editBtn: {
    minHeight: 48,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sumRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    flexWrap: 'wrap',
    gap: 8,
  },
  sumLabel: {
    width: 66,
    paddingTop: 3,
    fontFamily: 'Manrope_700Bold',
  },
  sendNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: colors.pineMist,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: '#D2E1D8',
    paddingHorizontal: 11,
    paddingVertical: 8,
    marginBottom: 10,
  },
});
