import React, { useRef, useState } from 'react';
import {
  Animated,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { REENACTMENT_SCENES } from '../data/crimes';
import { Exhibit, ReenactmentSceneId } from '../data/types';
import { triggerHaptic } from '../services/haptics';
import { playSound } from '../services/sound';
import { Colors, Fonts, Radii } from '../theme/tokens';
import { ReenactmentArt } from './CourtSeal';
import { TactileButton } from './TactileButton';

interface CrimeSceneCameraProps {
  visible: boolean;
  defaultScene?: ReenactmentSceneId;
  onCapture: (exhibit: Extract<Exhibit, { kind: 'photo' }>) => void;
  onClose: () => void;
}

export const CrimeSceneCamera: React.FC<CrimeSceneCameraProps> = ({
  visible,
  defaultScene = 'empty_fries',
  onCapture,
  onClose,
}) => {
  const [selectedScene, setSelectedScene] = useState<ReenactmentSceneId>(defaultScene);
  const [zoomed, setZoomed] = useState(false);
  const flashOpacity = useRef(new Animated.Value(0)).current;

  const activeMeta =
    REENACTMENT_SCENES.find((s) => s.id === selectedScene) ?? REENACTMENT_SCENES[0];

  const handleNativeCamera = async (useLibrary: boolean) => {
    try {
      if (!useLibrary) {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          // Graceful fallback to library
          useLibrary = true;
        }
      }
      const res = useLibrary
        ? await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'],
            quality: 0.75,
            allowsEditing: true,
          })
        : await ImagePicker.launchCameraAsync({
            mediaTypes: ['images'],
            quality: 0.75,
            allowsEditing: true,
          });
      if (!res.canceled && res.assets?.[0]?.uri) {
        playSound('shutter');
        triggerHaptic('medium');
        onCapture({
          kind: 'photo',
          uri: res.assets[0].uri,
          caption: 'Photographic Exhibit A — Entered into the Record',
          takenAt: 'JUST CAPTURED',
        });
        onClose();
      }
    } catch {
      // Fallback cleanly to reenactment cam right in the modal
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
          playSound('shutter');
          triggerHaptic('medium');
          onCapture({
            kind: 'photo',
            uri: reader.result,
            caption: `Uploaded Evidence: ${file.name.slice(0, 26)}`,
            takenAt: 'UPLOADED JUST NOW',
          });
          onClose();
        }
      };
      reader.readAsDataURL(file);
    };
    input.click();
  };

  const handleSnapReenactment = () => {
    playSound('shutter', 0.95);
    triggerHaptic('heavy');
    flashOpacity.setValue(0.95);
    Animated.timing(flashOpacity, {
      toValue: 0,
      duration: 380,
      useNativeDriver: true,
    }).start(() => {
      onCapture({
        kind: 'photo',
        reenactmentId: selectedScene,
        caption: activeMeta.defaultCaption,
        takenAt: 'POLAROID • JUST SNAPPED',
      });
      onClose();
    });
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View>
              <Text style={styles.kicker}>FORENSIC PHOTO UNIT</Text>
              <Text style={styles.title}>Crime Scene Cam</Text>
            </View>
            <Pressable onPress={onClose} style={styles.closeBtn}>
              <Text style={styles.closeText}>CLOSE</Text>
            </Pressable>
          </View>

          {/* Retro Polaroid Viewfinder */}
          <View style={styles.viewfinder}>
            <View style={[styles.sceneStage, zoomed && { transform: [{ scale: 1.12 }] }]}>
              <ReenactmentArt sceneId={selectedScene} width={310} height={192} />
            </View>

            {/* Camera HUD brackets */}
            <View pointerEvents="none" style={styles.hudOverlay}>
              <View style={styles.hudTopRow}>
                <Text style={styles.hudBadge}>REC ● 4K</Text>
                <Text style={styles.hudStamp}>{activeMeta.stamp}</Text>
              </View>
              <View style={styles.crosshair} />
              <Text style={styles.hudCaption}>{activeMeta.title}</Text>
            </View>

            <Animated.View
              pointerEvents="none"
              style={[styles.flash, { opacity: flashOpacity }]}
            />
          </View>

          {/* Scene Selector Carousel */}
          <Text style={styles.label}>REENACTMENT PRESETS (INSTANT POLAROID)</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.sceneChips}
          >
            {REENACTMENT_SCENES.map((sc) => {
              const active = sc.id === selectedScene;
              return (
                <Pressable
                  key={sc.id}
                  onPress={() => {
                    playSound('tap');
                    setSelectedScene(sc.id);
                  }}
                  style={[styles.sceneChip, active && styles.sceneChipActive]}
                >
                  <Text style={[styles.sceneChipText, active && styles.sceneChipTextActive]}>
                    {sc.title.replace(/^[^:]+:\s*/, '')}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {/* Controls */}
          <View style={styles.controlsRow}>
            <Pressable
              onPress={() => {
                playSound('tap');
                setZoomed((z) => !z);
              }}
              style={styles.zoomBtn}
            >
              <Text style={styles.zoomBtnText}>{zoomed ? '1.0×' : '1.4× ZOOM'}</Text>
            </Pressable>

            <TactileButton
              label="SNAP EVIDENCE"
              variant="crimson"
              sound="shutter"
              haptic="heavy"
              onPress={handleSnapReenactment}
              style={{ flex: 1 }}
            />
          </View>

          {/* Real Device Camera / Upload Row */}
          <View style={styles.deviceRow}>
            {Platform.OS === 'web' ? (
              <TactileButton
                label="Upload Real Photo From Device"
                variant="parchment"
                size="sm"
                onPress={handleWebFileUpload}
                style={{ flex: 1 }}
              />
            ) : (
              <>
                <TactileButton
                  label="Open iPhone Camera"
                  variant="parchment"
                  size="sm"
                  onPress={() => void handleNativeCamera(false)}
                  style={{ flex: 1 }}
                />
                <TactileButton
                  label="Photo Library"
                  variant="parchment"
                  size="sm"
                  onPress={() => void handleNativeCamera(true)}
                  style={{ flex: 1 }}
                />
              </>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(20, 15, 12, 0.72)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: Colors.parchment,
    borderTopLeftRadius: Radii.xl,
    borderTopRightRadius: Radii.xl,
    borderTopWidth: 2.5,
    borderColor: Colors.ink,
    padding: 18,
    paddingBottom: 28,
    gap: 12,
    maxWidth: 460,
    width: '100%',
    alignSelf: 'center',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  kicker: {
    fontFamily: Fonts.monoBold,
    fontSize: 10,
    color: Colors.crimson,
    letterSpacing: 1.4,
  },
  title: {
    fontFamily: Fonts.displayBlack,
    fontSize: 22,
    color: Colors.ink,
  },
  closeBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: Colors.ink,
    backgroundColor: Colors.paperWhite,
  },
  closeText: {
    fontFamily: Fonts.monoBold,
    fontSize: 11,
    color: Colors.ink,
  },
  viewfinder: {
    height: 196,
    borderRadius: Radii.md,
    borderWidth: 3,
    borderColor: Colors.ink,
    overflow: 'hidden',
    backgroundColor: Colors.studioBg,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  sceneStage: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  hudOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    justifyContent: 'space-between',
    padding: 10,
  },
  hudTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  hudBadge: {
    backgroundColor: 'rgba(200,50,43,0.9)',
    color: '#FFF',
    fontFamily: Fonts.monoBold,
    fontSize: 10,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 4,
    overflow: 'hidden',
  },
  hudStamp: {
    backgroundColor: 'rgba(28,22,19,0.78)',
    color: Colors.highlighter,
    fontFamily: Fonts.monoBold,
    fontSize: 9,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 4,
    overflow: 'hidden',
  },
  crosshair: {
    alignSelf: 'center',
    width: 34,
    height: 34,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.55)',
    borderRadius: 17,
  },
  hudCaption: {
    alignSelf: 'center',
    backgroundColor: 'rgba(28,22,19,0.8)',
    color: '#FFF',
    fontFamily: Fonts.mono,
    fontSize: 10,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
    overflow: 'hidden',
  },
  flash: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: '#FFFFFF',
  },
  label: {
    fontFamily: Fonts.monoBold,
    fontSize: 10,
    color: Colors.inkMuted,
    letterSpacing: 1,
  },
  sceneChips: {
    gap: 7,
    paddingVertical: 2,
  },
  sceneChip: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: Radii.pill,
    borderWidth: 1.5,
    borderColor: Colors.ink,
    backgroundColor: Colors.paperWhite,
  },
  sceneChipActive: {
    backgroundColor: Colors.ink,
  },
  sceneChipText: {
    fontFamily: Fonts.sansMedium,
    fontSize: 12,
    color: Colors.ink,
  },
  sceneChipTextActive: {
    color: Colors.highlighter,
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  zoomBtn: {
    paddingHorizontal: 12,
    paddingVertical: 13,
    borderRadius: Radii.md,
    borderWidth: 2,
    borderColor: Colors.ink,
    backgroundColor: Colors.parchmentWarm,
  },
  zoomBtnText: {
    fontFamily: Fonts.monoBold,
    fontSize: 11,
    color: Colors.ink,
  },
  deviceRow: {
    flexDirection: 'row',
    gap: 8,
  },
});
