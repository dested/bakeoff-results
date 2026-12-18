import React, { useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Sheet } from './Sheet';
import { PhotoImage } from './Photo';
import { AppText } from '@/ui/AppText';
import { Button } from '@/ui/Button';
import { Icon } from '@/ui/Icon';
import { colors, radius } from '@/ui/theme';
import { SAMPLES, SAMPLES_BY_CATEGORY } from '@/lib/samples';
import { makeId } from '@/lib/format';
import { tapFeedback } from '@/lib/feedback';
import type { Category, PhotoRef } from '@/lib/types';

export function PhotoPickerSheet({
  visible,
  onClose,
  category,
  onAdd,
  title = 'Add a photo',
  subtitle,
}: {
  visible: boolean;
  onClose: () => void;
  category: Category;
  onAdd: (photo: PhotoRef) => void;
  title?: string;
  subtitle?: string;
}) {
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const keys = SAMPLES_BY_CATEGORY[category];

  const finish = (photo: PhotoRef) => {
    setNotice('');
    setError('');
    onAdd(photo);
    onClose();
  };

  const takePhoto = async () => {
    setError('');
    setNotice('');
    if (Platform.OS === 'web') {
      await chooseFromLibrary();
      return;
    }
    setBusy(true);
    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        setError(
          "Camera access wasn't allowed. You can choose a photo from your library or use a sample photo below instead.",
        );
        return;
      }
      const res = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.65 });
      if (!res.canceled && res.assets?.[0]) {
        finish({
          id: makeId('photo'),
          uri: res.assets[0].uri,
          caption: 'Photo from my camera',
        });
      }
    } catch {
      setError('The camera did not open. Choose a photo from your library or use a sample below.');
    } finally {
      setBusy(false);
    }
  };

  const chooseFromLibrary = async () => {
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.65,
        base64: Platform.OS === 'web',
      });
      if (!res.canceled && res.assets?.[0]) {
        const a = res.assets[0];
        let uri = a.uri;
        if (Platform.OS === 'web' && a.base64) {
          uri = `data:${a.mimeType || 'image/jpeg'};base64,${a.base64}`;
        }
        finish({
          id: makeId('photo'),
          uri,
          caption: a.fileName ? `Photo: ${a.fileName}` : 'Photo from my device',
        });
      }
    } catch {
      setError('We could not open your photos. You can still use a sample photo below.');
    } finally {
      setBusy(false);
    }
  };

  const useSample = (key: keyof typeof SAMPLES) => {
    const info = SAMPLES[key];
    finish({ id: makeId('photo'), sampleKey: key, caption: info.caption });
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={title}
      subtitle={
        subtitle ??
        (Platform.OS === 'web'
          ? 'On a phone, this opens the camera. In a browser, choose a file from this device or pick a sample photo.'
          : 'Take a photo now, choose one from your library, or use a sample if the camera is not handy.')
      }
      testID="photo-picker"
    >
      {Platform.OS !== 'web' ? (
        <Button
          label={busy ? 'Opening camera…' : 'Take a photo'}
          icon="camera-outline"
          onPress={takePhoto}
          loading={busy}
          testID="photo-take"
          style={{ marginBottom: 10 }}
        />
      ) : null}
      <Button
        label={busy ? 'Opening your photos…' : 'Choose a photo from this device'}
        icon="image-outline"
        variant={Platform.OS === 'web' ? 'primary' : 'secondary'}
        onPress={chooseFromLibrary}
        loading={busy}
        testID="photo-choose-device"
        style={{ marginBottom: 16 }}
      />

      {error ? (
        <View style={styles.errorBox} accessibilityRole="alert" role="alert">
          <Icon name="alert-circle" size={22} color={colors.warning} />
          <AppText variant="smallMedium" color={colors.ink} style={{ flex: 1 }}>
            {error}
          </AppText>
        </View>
      ) : null}
      {notice ? (
        <AppText variant="small" style={{ marginBottom: 12 }}>
          {notice}
        </AppText>
      ) : null}

      <View style={styles.sampleHead}>
        <AppText variant="eyebrow" color={colors.inkSoft}>
          Or use a sample photo
        </AppText>
        <AppText variant="caption" style={{ marginTop: 2 }}>
          {Platform.OS === 'web'
            ? 'No camera in this browser? These count just like a real photo.'
            : 'Works the same as a camera photo on your claim.'}
        </AppText>
      </View>
      <View style={styles.grid}>
        {keys.map((key) => {
          const info = SAMPLES[key];
          return (
            <Pressable
              key={key}
              testID={`sample-photo-${key}`}
              accessibilityRole="button"
              accessibilityLabel={`Use sample photo: ${info.caption}`}
              accessibilityHint="Adds this photo to your claim"
              onPress={() => {
                void tapFeedback();
                useSample(key);
              }}
              style={({ pressed }) => [styles.sampleTile, pressed && { opacity: 0.8 }]}
            >
              <View style={styles.sampleImgWrap}>
                <PhotoImage photo={{ sampleKey: key }} style={styles.sampleImg} />
                <View style={styles.plusBadge}>
                  <Icon name="add" size={18} color={colors.inkOnDark} />
                </View>
              </View>
              <AppText variant="smallBold" color={colors.ink} style={{ marginTop: 7 }} numberOfLines={2}>
                {info.shortLabel}
              </AppText>
              <AppText variant="caption" style={{ marginTop: 1 }} numberOfLines={2}>
                {info.caption}
              </AppText>
            </Pressable>
          );
        })}
      </View>
      {busy ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 }}>
          <ActivityIndicator size="small" color={colors.pine} />
          <AppText variant="small">One moment…</AppText>
        </View>
      ) : null}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  errorBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: colors.amberSoft,
    borderRadius: radius.md,
    padding: 12,
    marginBottom: 14,
  },
  sampleHead: {
    marginBottom: 10,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  sampleTile: {
    flexGrow: 1,
    flexBasis: '44%',
    minWidth: 130,
    maxWidth: '100%',
  },
  sampleImgWrap: {
    position: 'relative',
    borderRadius: radius.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surfaceAlt,
  },
  sampleImg: {
    width: '100%',
    aspectRatio: 4 / 3,
  },
  plusBadge: {
    position: 'absolute',
    right: 8,
    bottom: 8,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.coral,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.surface,
  },
});
