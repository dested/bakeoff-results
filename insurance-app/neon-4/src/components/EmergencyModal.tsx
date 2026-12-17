import React from 'react';
import { Linking, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FONTS, PALETTE, RADII } from '@/src/theme/tokens';
import { useAppStore } from '@/src/state/AppStore';
import { BigButton } from './BigButton';

interface EmergencyModalProps {
  visible: boolean;
  mode: '911' | 'roadside' | 'office';
  locationLabel?: string;
  onClose: () => void;
}

export function EmergencyModal({
  visible,
  mode,
  locationLabel = 'County Rd 12, near Birch Point — Cedar Bay',
  onClose,
}: EmergencyModalProps) {
  const { fs, state } = useAppStore();

  const details =
    mode === '911'
      ? {
          title: 'Emergency — Call 911',
          phone: '911',
          subtitle: 'If anyone is hurt or in danger on the road, call 911 right now.',
          extra: 'Read this location to the dispatcher if they ask:',
        }
      : mode === 'roadside'
        ? {
            title: '24/7 Cedar Lake Roadside & Tow',
            phone: state.customer.office.roadsidePhone,
            subtitle: 'North Shore Towing · Direct dispatch with Harbor & Pine ($0 out of pocket up to 50 miles).',
            extra: 'Share your policy number HP-AU-88214 and location:',
          }
        : {
            title: 'Cedar Bay Office',
            phone: state.customer.office.phone,
            subtitle: `${state.customer.office.address} · Real local people, no phone tree.`,
            extra: 'Policyholder ID on file:',
          };

  const dial = () => {
    const clean = details.phone.replace(/[^\d+]/g, '');
    if (Platform.OS !== 'web') {
      Linking.openURL(`tel:${clean}`).catch(() => {});
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.headerRow}>
            <Ionicons
              name={mode === '911' ? 'warning' : 'call'}
              size={26}
              color={mode === '911' ? PALETTE.clay : PALETTE.pineDeep}
            />
            <Text style={[styles.title, { fontSize: fs(20) }]}>{details.title}</Text>
          </View>

          <Text style={[styles.subtitle, { fontSize: fs(15.5), lineHeight: fs(22) }]}>
            {details.subtitle}
          </Text>

          <View style={styles.infoBox}>
            <Text style={[styles.infoLabel, { fontSize: fs(13) }]}>{details.extra}</Text>
            <Text style={[styles.infoValue, { fontSize: fs(16) }]}>
              {mode === 'office'
                ? `${state.customer.fullName} · HP-AU-88214`
                : `${locationLabel}\n47.3418° N, 94.1842° W`}
            </Text>
          </View>

          <View style={styles.phoneBigBox}>
            <Text style={[styles.phoneBig, { fontSize: fs(26) }]}>{details.phone}</Text>
            {Platform.OS === 'web' ? (
              <Text style={[styles.webNote, { fontSize: fs(13) }]}>
                On a phone this opens your dialer directly. From a browser, dial this number on your handset.
              </Text>
            ) : null}
          </View>

          <View style={styles.actions}>
            {Platform.OS !== 'web' ? (
              <BigButton
                label={`Call ${details.phone}`}
                variant={mode === '911' ? 'lantern' : 'pine'}
                onPress={dial}
              />
            ) : null}
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close call details"
              style={styles.closeBtn}
            >
              <Text style={[styles.closeText, { fontSize: fs(16) }]}>Back to Harbor & Pine</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(11,18,16,0.72)',
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    backgroundColor: PALETTE.birchElevated,
    borderRadius: RADII.xl,
    padding: 22,
    borderWidth: 1.5,
    borderColor: PALETTE.birchBorderStrong,
    gap: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  title: {
    fontFamily: FONTS.displayBold,
    color: PALETTE.ink,
    flex: 1,
  },
  subtitle: {
    fontFamily: FONTS.body,
    color: PALETTE.inkSecondary,
  },
  infoBox: {
    backgroundColor: PALETTE.birchPaper,
    borderRadius: RADII.md,
    padding: 14,
    borderWidth: 1,
    borderColor: PALETTE.birchBorder,
  },
  infoLabel: {
    fontFamily: FONTS.bodySemiBold,
    color: PALETTE.inkMuted,
    marginBottom: 4,
  },
  infoValue: {
    fontFamily: FONTS.monoBold,
    color: PALETTE.ink,
  },
  phoneBigBox: {
    alignItems: 'center',
    paddingVertical: 10,
  },
  phoneBig: {
    fontFamily: FONTS.monoBold,
    color: PALETTE.pineDeep,
    letterSpacing: 1,
  },
  webNote: {
    fontFamily: FONTS.body,
    color: PALETTE.inkMuted,
    textAlign: 'center',
    marginTop: 6,
  },
  actions: {
    gap: 10,
  },
  closeBtn: {
    minHeight: 52,
    borderRadius: RADII.md,
    backgroundColor: PALETTE.birchMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeText: {
    fontFamily: FONTS.bodyBold,
    color: PALETTE.ink,
  },
});
