import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { COURT_CHARTER_RULES } from '../data/kindness';
import { Colors, Fonts, Radii } from '../theme/tokens';
import { CourtSeal } from './CourtSeal';
import { TactileButton } from './TactileButton';

interface CharterModalProps {
  visible: boolean;
  onClose: () => void;
}

export const CharterModal: React.FC<CharterModalProps> = ({ visible, onClose }) => {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.plaque} onPress={() => {}}>
          <View style={styles.brassBorder}>
            <View style={styles.top}>
              <CourtSeal size={50} />
              <View style={{ flex: 1 }}>
                <Text style={styles.kicker}>MUNICIPAL CODE OF KINDNESS</Text>
                <Text style={styles.title}>The Petty Charter</Text>
              </View>
            </View>

            <Text style={styles.lead}>
              So Sue Me is built to make a table of friends laugh until they cry — never to sting.
              Every rule is enforced right inside the app:
            </Text>

            <ScrollView style={{ maxHeight: 440 }} contentContainerStyle={{ gap: 10 }}>
              {COURT_CHARTER_RULES.map((rule) => (
                <View key={rule.section} style={styles.ruleCard}>
                  <Text style={styles.ruleTitle}>{rule.section}</Text>
                  <Text style={styles.ruleBody}>{rule.body}</Text>
                </View>
              ))}
            </ScrollView>

            <TactileButton
              label="SO ORDERED — BACK TO COURT"
              variant="ink"
              sound="gavel_single"
              onPress={onClose}
              style={{ marginTop: 14 }}
            />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(20, 15, 12, 0.72)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 18,
  },
  plaque: {
    width: '100%',
    maxWidth: 396,
    backgroundColor: Colors.parchment,
    borderRadius: Radii.lg,
    borderWidth: 3,
    borderColor: Colors.ink,
    padding: 6,
  },
  brassBorder: {
    borderRadius: Radii.md,
    borderWidth: 2,
    borderColor: Colors.brass,
    padding: 16,
    backgroundColor: Colors.paperWhite,
  },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 10,
  },
  kicker: {
    fontFamily: Fonts.monoBold,
    fontSize: 10,
    color: Colors.crimson,
    letterSpacing: 1.2,
  },
  title: {
    fontFamily: Fonts.displayBlack,
    fontSize: 23,
    color: Colors.ink,
  },
  lead: {
    fontFamily: Fonts.sans,
    fontSize: 13.5,
    lineHeight: 19,
    color: Colors.inkSoft,
    marginBottom: 12,
  },
  ruleCard: {
    backgroundColor: Colors.parchment,
    borderWidth: 1.5,
    borderColor: Colors.borderSoft,
    borderRadius: Radii.sm,
    padding: 11,
  },
  ruleTitle: {
    fontFamily: Fonts.monoBold,
    fontSize: 11,
    color: Colors.crimson,
    marginBottom: 3,
  },
  ruleBody: {
    fontFamily: Fonts.sans,
    fontSize: 13,
    lineHeight: 18,
    color: Colors.ink,
  },
});
