import React from 'react';
import { Image, Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText } from '@/ui/AppText';
import { Icon } from '@/ui/Icon';
import { Button } from '@/ui/Button';
import { colors, radius } from '@/ui/theme';
import { SAMPLES } from '@/lib/samples';
import type { PhotoRef, SampleKey } from '@/lib/types';

export function photoSource(photo: { sampleKey?: SampleKey; uri?: string }): any {
  if (photo.sampleKey && SAMPLES[photo.sampleKey]) return SAMPLES[photo.sampleKey].source;
  if (photo.uri) return { uri: photo.uri };
  return null;
}

export function PhotoImage({
  photo,
  style,
  resizeMode = 'cover',
  accessibilityLabel,
  testID,
}: {
  photo: { sampleKey?: SampleKey; uri?: string; caption?: string };
  style?: any;
  resizeMode?: 'cover' | 'contain';
  accessibilityLabel?: string;
  testID?: string;
}) {
  const src = photoSource(photo);
  if (!src) {
    return (
      <View style={[styles.missing, style]}>
        <Icon name="image-outline" size={26} color={colors.inkMuted} />
      </View>
    );
  }
  return (
    <Image
      source={src}
      style={style}
      resizeMode={resizeMode}
      accessible={!!accessibilityLabel}
      accessibilityLabel={accessibilityLabel}
      testID={testID}
    />
  );
}

export function PhotoLightbox({
  photo,
  onClose,
}: {
  photo: { sampleKey?: SampleKey; uri?: string; caption?: string } | null;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  if (!photo) return null;
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={[styles.lightbox, { paddingTop: Math.max(insets.top, 16), paddingBottom: Math.max(insets.bottom, 16) }]}>
        <View style={styles.lightboxHead}>
          <AppText variant="h3" color={colors.inkOnDark} style={{ flex: 1 }} accessibilityRole="header">
            {photo.caption || 'Photo'}
          </AppText>
          <Pressable
            testID="photo-lightbox-close"
            accessibilityRole="button"
            accessibilityLabel="Close photo"
            onPress={onClose}
            style={styles.lightboxClose}
          >
            <Icon name="close" size={26} color={colors.inkOnDark} />
          </Pressable>
        </View>
        <View style={{ flex: 1, justifyContent: 'center' }}>
          <PhotoImage photo={photo} style={styles.lightboxImg} resizeMode="contain" accessibilityLabel={photo.caption || 'Claim photo'} />
        </View>
        {photo.caption ? (
          <AppText variant="body" color={colors.inkOnDarkSoft} align="center">
            {photo.caption}
          </AppText>
        ) : null}
        <View style={{ marginTop: 16 }}>
          <Button label="Close photo" variant="onDark" size="medium" onPress={onClose} testID="lightbox-done" />
        </View>
      </View>
    </Modal>
  );
}

export function PhotoCountBadge({ count }: { count: number }) {
  return (
    <View style={styles.countBadge} accessible={false}>
      <Icon name="camera-outline" size={14} color={colors.inkOnDark} />
      <AppText variant="caption" color={colors.inkOnDark} style={{ marginLeft: 3, fontFamily: 'Manrope_700Bold' }}>
        {count}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  missing: {
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lightbox: {
    flex: 1,
    backgroundColor: colors.night,
    paddingHorizontal: 18,
  },
  lightboxHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  lightboxClose: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255,249,236,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  lightboxImg: {
    width: '100%',
    height: '100%',
    borderRadius: radius.lg,
  },
  countBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(8,24,20,0.72)',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: radius.pill,
  },
});
