import React, { useEffect, useState } from 'react';
import {
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { FONTS, PALETTE, RADII } from '@/src/theme/tokens';
import {
  BUNDLED_ASSETS,
  CAMERA_STANDIN_SCENES,
  type CameraStandInScene,
} from '@/src/services/photos';
import { soundEngine } from '@/src/services/sound';
import { useAppStore } from '@/src/state/AppStore';
import type { ClaimPhotoItem } from '@/src/types/domain';

interface CameraStandInModalProps {
  visible: boolean;
  defaultSceneKey?: string;
  onClose: () => void;
  onCapture: (photo: ClaimPhotoItem) => void;
}

// On native iPhone/Android (Expo Go), lets the user launch the real camera or photo library via expo-image-picker.
// On web, provides an interactive, realistic Camera Viewfinder Stand-in (with flash + shutter sound + lakeside scenes)
// PLUS a real file upload option so it is never a dead end in a browser.

export function CameraStandInModal({
  visible,
  defaultSceneKey = 'deer-damage',
  onClose,
  onCapture,
}: CameraStandInModalProps) {
  const { fs } = useAppStore();
  const [selectedScene, setSelectedScene] = useState<CameraStandInScene>(
    () =>
      CAMERA_STANDIN_SCENES.find((s) => s.assetKey === defaultSceneKey) ||
      CAMERA_STANDIN_SCENES[0]
  );
  const [flashing, setFlashing] = useState(false);

  useEffect(() => {
    if (visible) {
      const match = CAMERA_STANDIN_SCENES.find((s) => s.assetKey === defaultSceneKey);
      if (match) setSelectedScene(match);
    }
  }, [visible, defaultSceneKey]);

  const handleNativeCamera = async (mode: 'camera' | 'library') => {
    try {
      const perm =
        mode === 'camera'
          ? await ImagePicker.requestCameraPermissionsAsync()
          : await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!perm.granted) return;

      const result =
        mode === 'camera'
          ? await ImagePicker.launchCameraAsync({
              mediaTypes: ['images'],
              quality: 0.65,
              base64: true,
            })
          : await ImagePicker.launchImageLibraryAsync({
              mediaTypes: ['images'],
              quality: 0.65,
              base64: true,
            });

      if (!result.canceled && result.assets?.[0]) {
        const asset = result.assets[0];
        const uri = asset.base64
          ? `data:image/jpeg;base64,${asset.base64}`
          : asset.uri;
        onCapture({
          id: `ph-${Date.now()}`,
          uri,
          caption: 'Photo from phone',
          takenAt: new Date().toISOString(),
        });
        onClose();
      }
    } catch {
      // Fallback to stand-in capture if device camera unavailable (e.g. simulator)
    }
  };

  const handleWebFileUpload = () => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          onCapture({
            id: `ph-${Date.now()}`,
            uri: reader.result,
            caption: file.name.replace(/\.[^.]+$/, ''),
            takenAt: new Date().toISOString(),
          });
          onClose();
        }
      };
      reader.readAsDataURL(file);
    };
    input.click();
  };

  const handleShutterCapture = () => {
    soundEngine.playShutter();
    setFlashing(true);
    setTimeout(() => {
      setFlashing(false);
      onCapture({
        id: `ph-${Date.now()}`,
        assetKey: selectedScene.assetKey,
        caption: selectedScene.caption,
        takenAt: new Date().toISOString(),
      });
      onClose();
    }, 180);
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={false}
      onRequestClose={onClose}
    >
      <View style={styles.screen}>
        {/* Top bar */}
        <View style={styles.topBar}>
          <View style={styles.topLeft}>
            <View style={styles.liveDot} />
            <Text style={[styles.topTitle, { fontSize: fs(16) }]}>
              {Platform.OS === 'web' ? 'Camera' : 'Add a Photo'}
            </Text>
          </View>
          <Pressable
            testID="camera-close-btn"
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Close camera"
            style={styles.closeBtn}
          >
            <Ionicons name="close" size={24} color="#FAF6EE" />
          </Pressable>
        </View>

        <ScrollView
          style={styles.body}
          contentContainerStyle={styles.bodyContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Real native camera/library buttons on iPhone/Android */}
          {Platform.OS !== 'web' ? (
            <View style={styles.nativeRow}>
              <Pressable
                onPress={() => handleNativeCamera('camera')}
                accessibilityRole="button"
                accessibilityLabel="Open phone camera"
                style={styles.nativeBtn}
              >
                <Ionicons name="camera" size={24} color={PALETTE.pineDeep} />
                <Text style={[styles.nativeBtnText, { fontSize: fs(16) }]}>Take with Camera</Text>
              </Pressable>
              <Pressable
                onPress={() => handleNativeCamera('library')}
                accessibilityRole="button"
                accessibilityLabel="Choose from photo library"
                style={styles.nativeBtn}
              >
                <Ionicons name="images" size={24} color={PALETTE.pineDeep} />
                <Text style={[styles.nativeBtnText, { fontSize: fs(16) }]}>Photo Library</Text>
              </Pressable>
            </View>
          ) : null}

          {/* Viewfinder preview */}
          <View style={styles.viewfinderWrap}>
            <Image
              source={BUNDLED_ASSETS[selectedScene.assetKey]}
              style={styles.viewfinderImg}
              resizeMode="cover"
              accessibilityLabel={`Camera preview: ${selectedScene.label}`}
            />
            {/* Corner framing brackets */}
            <View style={[styles.bracket, styles.bTL]} pointerEvents="none" />
            <View style={[styles.bracket, styles.bTR]} pointerEvents="none" />
            <View style={[styles.bracket, styles.bBL]} pointerEvents="none" />
            <View style={[styles.bracket, styles.bBR]} pointerEvents="none" />

            <View style={styles.vfOverlayBottom}>
              <Text style={[styles.vfSceneTitle, { fontSize: fs(15) }]}>
                {selectedScene.label}
              </Text>
              <Text style={[styles.vfSceneSub, { fontSize: fs(13) }]}>
                {selectedScene.subtitle}
              </Text>
            </View>

            {flashing ? <View style={styles.flashOverlay} pointerEvents="none" /> : null}
          </View>

          {/* Shutter button */}
          <View style={styles.shutterArea}>
            <Pressable
              testID="camera-shutter-btn"
              onPress={handleShutterCapture}
              accessibilityRole="button"
              accessibilityLabel={`Take photo of ${selectedScene.label}`}
              style={({ pressed }) => [
                styles.shutterOuter,
                { transform: [{ scale: pressed ? 0.92 : 1 }] },
              ]}
            >
              <View style={styles.shutterInner} />
            </Pressable>
            <Text style={[styles.shutterHint, { fontSize: fs(14) }]}>
              Tap to capture — saved right on your phone, even offline
            </Text>
          </View>

          {/* Scene selector (helpful for web/simulator testing different claim types) */}
          <Text style={[styles.scenePickerHeading, { fontSize: fs(13.5) }]}>
            {Platform.OS === 'web'
              ? 'CAMERA STAND-IN · CHOOSE SCENE TO SNAP'
              : 'OR USE SAMPLE SCENE (SIMULATOR)'}
          </Text>

          <View style={styles.sceneList}>
            {CAMERA_STANDIN_SCENES.map((scene) => {
              const active = scene.assetKey === selectedScene.assetKey;
              return (
                <Pressable
                  key={scene.assetKey}
                  testID={`camera-scene-${scene.assetKey}`}
                  onPress={() => setSelectedScene(scene)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: active, checked: active }}
                  accessibilityLabel={`${scene.label}. ${scene.subtitle}`}
                  style={[
                    styles.sceneChip,
                    active && styles.sceneChipActive,
                  ]}
                >
                  <Image
                    source={BUNDLED_ASSETS[scene.assetKey]}
                    style={styles.sceneThumb}
                    resizeMode="cover"
                  />
                  <View style={styles.sceneTextWrap}>
                    <Text style={[styles.sceneLabel, { fontSize: fs(14.5) }]}>
                      {scene.label}
                    </Text>
                    <Text style={[styles.sceneSub, { fontSize: fs(12.5) }]}>
                      {scene.subtitle}
                    </Text>
                  </View>
                  {active ? (
                    <Ionicons name="checkmark-circle" size={22} color="#E5B971" />
                  ) : null}
                </Pressable>
              );
            })}
          </View>

          {Platform.OS === 'web' ? (
            <Pressable
              testID="camera-upload-btn"
              onPress={handleWebFileUpload}
              accessibilityRole="button"
              accessibilityLabel="Upload a photo from your device instead"
              style={styles.uploadBtn}
            >
              <Ionicons name="folder-open-outline" size={20} color="#FAF6EE" />
              <Text style={[styles.uploadBtnText, { fontSize: fs(15) }]}>
                Choose a photo from your computer instead
              </Text>
            </Pressable>
          ) : null}
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#0E1715',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: Platform.OS === 'ios' ? 54 : 18,
    paddingBottom: 14,
    paddingHorizontal: 18,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.12)',
  },
  topLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  liveDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#E5B971',
  },
  topTitle: {
    fontFamily: FONTS.bodyBold,
    color: '#FAF6EE',
  },
  closeBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    flex: 1,
  },
  bodyContent: {
    padding: 18,
    paddingBottom: 40,
  },
  nativeRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  nativeBtn: {
    flex: 1,
    minHeight: 56,
    borderRadius: RADII.md,
    backgroundColor: PALETTE.birchElevated,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 12,
  },
  nativeBtnText: {
    fontFamily: FONTS.bodyBold,
    color: PALETTE.pineDeep,
  },
  viewfinderWrap: {
    width: '100%',
    aspectRatio: 1.5,
    borderRadius: RADII.lg,
    overflow: 'hidden',
    backgroundColor: '#000',
    position: 'relative',
    borderWidth: 1.5,
    borderColor: 'rgba(229,185,113,0.45)',
  },
  viewfinderImg: {
    width: '100%',
    height: '100%',
  },
  bracket: {
    position: 'absolute',
    width: 24,
    height: 24,
    borderColor: 'rgba(250,246,238,0.85)',
  },
  bTL: { top: 14, left: 14, borderTopWidth: 2.5, borderLeftWidth: 2.5 },
  bTR: { top: 14, right: 14, borderTopWidth: 2.5, borderRightWidth: 2.5 },
  bBL: { bottom: 58, left: 14, borderBottomWidth: 2.5, borderLeftWidth: 2.5 },
  bBR: { bottom: 58, right: 14, borderBottomWidth: 2.5, borderRightWidth: 2.5 },
  vfOverlayBottom: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: 'rgba(11,18,16,0.78)',
  },
  vfSceneTitle: {
    fontFamily: FONTS.bodyBold,
    color: '#FAF6EE',
  },
  vfSceneSub: {
    fontFamily: FONTS.body,
    color: '#C7D6D1',
    marginTop: 2,
  },
  flashOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#FFFFFF',
    opacity: 0.9,
  },
  shutterArea: {
    alignItems: 'center',
    marginVertical: 20,
    gap: 10,
  },
  shutterOuter: {
    width: 78,
    height: 78,
    borderRadius: 39,
    borderWidth: 4,
    borderColor: '#FAF6EE',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  shutterInner: {
    width: 62,
    height: 62,
    borderRadius: 31,
    backgroundColor: '#FAF6EE',
  },
  shutterHint: {
    fontFamily: FONTS.body,
    color: '#C7D6D1',
    textAlign: 'center',
  },
  scenePickerHeading: {
    fontFamily: FONTS.monoBold,
    color: '#E5B971',
    letterSpacing: 0.8,
    marginBottom: 10,
  },
  sceneList: {
    gap: 10,
  },
  sceneChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 10,
    borderRadius: RADII.md,
    backgroundColor: 'rgba(255,255,255,0.07)',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.12)',
    minHeight: 64,
  },
  sceneChipActive: {
    borderColor: '#E5B971',
    backgroundColor: 'rgba(229,185,113,0.16)',
  },
  sceneThumb: {
    width: 64,
    height: 44,
    borderRadius: 6,
  },
  sceneTextWrap: {
    flex: 1,
  },
  sceneLabel: {
    fontFamily: FONTS.bodyBold,
    color: '#FAF6EE',
  },
  sceneSub: {
    fontFamily: FONTS.body,
    color: '#B6C7C1',
    marginTop: 2,
  },
  uploadBtn: {
    marginTop: 18,
    minHeight: 54,
    borderRadius: RADII.md,
    borderWidth: 1.5,
    borderColor: 'rgba(250,246,238,0.35)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 16,
  },
  uploadBtnText: {
    fontFamily: FONTS.bodySemiBold,
    color: '#FAF6EE',
  },
});
