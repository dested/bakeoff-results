import React, { useState } from 'react';
import { Image, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FONTS, PALETTE, RADII } from '@/src/theme/tokens';
import { resolvePhotoSource } from '@/src/services/photos';
import { useAppStore } from '@/src/state/AppStore';
import type { ClaimPhotoItem } from '@/src/types/domain';

interface ClaimPhotoProps {
  photo: ClaimPhotoItem;
  width?: number;
  height?: number;
  showCaption?: boolean;
  captionColor?: string;
  onRemove?: () => void;
}

export function ClaimPhoto({
  photo,
  width = 148,
  height = 104,
  showCaption = true,
  captionColor = PALETTE.inkSecondary,
  onRemove,
}: ClaimPhotoProps) {
  const { fs } = useAppStore();
  const [expanded, setExpanded] = useState(false);
  const src = resolvePhotoSource(photo);

  if (!src) return null;

  return (
    <View style={[styles.wrap, { width }]}>
      <Pressable
        onPress={() => setExpanded(true)}
        accessibilityRole="button"
        accessibilityLabel={`View photo: ${photo.caption || 'Claim photo'}`}
        style={styles.thumbPressable}
      >
        <Image
          source={src}
          style={[styles.thumb, { width, height }]}
          resizeMode="cover"
          accessibilityIgnoresInvertColors
        />
        <View style={styles.zoomBadge} accessibilityElementsHidden>
          <Ionicons name="expand-outline" size={14} color="#FFFDF9" />
        </View>
      </Pressable>

      {onRemove ? (
        <Pressable
          onPress={onRemove}
          accessibilityRole="button"
          accessibilityLabel={`Remove photo ${photo.caption || ''}`}
          style={styles.removeBtn}
        >
          <Ionicons name="close" size={16} color="#FFFDF9" />
        </Pressable>
      ) : null}

      {showCaption && photo.caption ? (
        <Text
          numberOfLines={2}
          style={[styles.caption, { color: captionColor, fontSize: fs(12.5), lineHeight: fs(16) }]}
        >
          {photo.caption}
        </Text>
      ) : null}

      <Modal
        visible={expanded}
        transparent
        animationType="fade"
        onRequestClose={() => setExpanded(false)}
      >
        <View style={styles.lightbox}>
          <View style={styles.lightboxHeader}>
            <Text style={[styles.lightboxTitle, { fontSize: fs(16) }]} numberOfLines={2}>
              {photo.caption || 'Claim Photo'}
            </Text>
            <Pressable
              onPress={() => setExpanded(false)}
              accessibilityRole="button"
              accessibilityLabel="Close full photo"
              style={styles.lightboxClose}
            >
              <Ionicons name="close" size={24} color="#FFFDF9" />
            </Pressable>
          </View>
          <Image
            source={src}
            style={styles.fullImage}
            resizeMode="contain"
            accessibilityIgnoresInvertColors
          />
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'relative',
  },
  thumbPressable: {
    borderRadius: RADII.sm,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: PALETTE.birchBorder,
    backgroundColor: PALETTE.pineDeep,
  },
  thumb: {
    borderRadius: RADII.sm,
  },
  zoomBadge: {
    position: 'absolute',
    right: 6,
    bottom: 6,
    backgroundColor: 'rgba(22,48,43,0.78)',
    borderRadius: 6,
    padding: 4,
  },
  removeBtn: {
    position: 'absolute',
    top: -8,
    right: -8,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: PALETTE.clay,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: PALETTE.birchElevated,
  },
  caption: {
    fontFamily: FONTS.body,
    color: PALETTE.inkSecondary,
    marginTop: 5,
  },
  lightbox: {
    flex: 1,
    backgroundColor: 'rgba(11,18,16,0.95)',
    justifyContent: 'center',
    padding: 20,
  },
  lightboxHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 16,
  },
  lightboxTitle: {
    fontFamily: FONTS.bodyBold,
    color: '#FFFDF9',
    flex: 1,
  },
  lightboxClose: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fullImage: {
    width: '100%',
    height: '72%',
    borderRadius: RADII.md,
  },
});
