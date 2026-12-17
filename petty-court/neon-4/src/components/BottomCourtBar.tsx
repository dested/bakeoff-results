import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
interface CourtTabBarProps {
  state: {
    index: number;
    routes: { key: string; name: string }[];
  };
  navigateToTab?: (routeKey: string) => void;
  navigation?: {
    navigate: (name: string) => void;
  };
}
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path, Rect } from 'react-native-svg';
import { triggerHaptic } from '../services/haptics';
import { playSound, unlockAudio } from '../services/sound';
import { useCourt, USER_ID } from '../store/CourtContext';
import { Colors, Fonts, Radii } from '../theme/tokens';

const GavelIcon: React.FC<{ color: string; size?: number }> = ({ color, size = 22 }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M14.5 3.5L20.5 9.5L17.5 12.5L11.5 6.5L14.5 3.5Z"
      fill={color}
      stroke={Colors.ink}
      strokeWidth={1.7}
      strokeLinejoin="round"
    />
    <Path
      d="M13 8L4.5 16.5C3.9 17.1 3.9 18 4.5 18.6L5.4 19.5C6 20.1 6.9 20.1 7.5 19.5L16 11"
      stroke={Colors.ink}
      strokeWidth={2}
      strokeLinecap="round"
    />
    <Rect x="13" y="18.5" width="9" height="3" rx="1.2" fill={color} stroke={Colors.ink} strokeWidth={1.5} />
  </Svg>
);

const DocketIcon: React.FC<{ active: boolean }> = ({ active }) => (
  <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
    <Rect
      x="4"
      y="3"
      width="16"
      height="18"
      rx="2.5"
      fill={active ? Colors.highlighter : 'transparent'}
      stroke={active ? Colors.ink : Colors.inkSoft}
      strokeWidth={2}
    />
    <Path d="M8 8H16M8 12H16M8 16H13" stroke={active ? Colors.ink : Colors.inkSoft} strokeWidth={2} strokeLinecap="round" />
  </Svg>
);

const SentenceIcon: React.FC<{ active: boolean }> = ({ active }) => (
  <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
    <Path
      d="M12 3V20M5 7H19M7 7L4 14H10L7 7ZM17 7L14 14H20L17 7ZM8 20H16"
      stroke={active ? Colors.ink : Colors.inkSoft}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      fill={active ? Colors.highlighter : 'none'}
    />
  </Svg>
);

const RecordIcon: React.FC<{ active: boolean }> = ({ active }) => (
  <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
    <Path
      d="M4 6.5C4 5.4 4.9 4.5 6 4.5H10L12 6.5H18C19.1 6.5 20 7.4 20 8.5V17.5C20 18.6 19.1 19.5 18 19.5H6C4.9 19.5 4 18.6 4 17.5V6.5Z"
      fill={active ? Colors.highlighter : 'transparent'}
      stroke={active ? Colors.ink : Colors.inkSoft}
      strokeWidth={2}
      strokeLinejoin="round"
    />
    <Path d="M8 13H16M8 16H13" stroke={active ? Colors.ink : Colors.inkSoft} strokeWidth={1.8} strokeLinecap="round" />
  </Svg>
);

export const BottomCourtBar: React.FC<CourtTabBarProps> = ({
  state,
  navigateToTab,
  navigation,
}) => {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { state: court } = useCourt();

  const docketUrgentCount = court.cases.filter(
    (c) =>
      (c.status === 'SUMMONED' && c.defendantId === USER_ID) ||
      (c.status === 'DELIBERATING' && c.juryVotes.some((v) => v.isUserVote && !v.revealed))
  ).length;

  const activeSentencesCount = court.cases.filter(
    (c) => c.status === 'SENTENCED' || c.status === 'PROOF_SUBMITTED'
  ).length;

  const tabs = [
    { key: 'index', label: 'DOCKET', badge: docketUrgentCount, icon: DocketIcon, testID: 'tab-docket' },
    { key: 'sentences', label: 'SENTENCES', badge: activeSentencesCount, icon: SentenceIcon, testID: 'tab-sentences' },
    { key: 'records', label: 'RECORDS', badge: 0, icon: RecordIcon, testID: 'tab-records' },
  ];

  return (
    <View style={[styles.wrap, { paddingBottom: Math.max(10, insets.bottom) }]}>
      <View style={styles.bar}>
        {tabs.map((tab) => {
          const routeIdx = state.routes.findIndex((r) => r.name === tab.key);
          const targetRoute = routeIdx >= 0 ? state.routes[routeIdx] : undefined;
          const isFocused = state.index === routeIdx;
          const IconComp = tab.icon;
          return (
            <Pressable
              key={tab.key}
              testID={tab.testID}
              onPress={() => {
                unlockAudio();
                playSound('tap');
                triggerHaptic('selection');
                if (!isFocused) {
                  if (navigateToTab && targetRoute) {
                    navigateToTab(targetRoute.key);
                  } else if (navigation) {
                    navigation.navigate(tab.key);
                  } else {
                    router.replace(tab.key === 'index' ? '/(tabs)' : `/(tabs)/${tab.key}`);
                  }
                }
              }}
              style={[styles.tabBtn, isFocused && styles.tabBtnActive]}
            >
              <View style={styles.iconWrap}>
                <IconComp active={isFocused} />
                {tab.badge > 0 && (
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>{tab.badge}</Text>
                  </View>
                )}
              </View>
              <Text style={[styles.tabLabel, isFocused && styles.tabLabelActive]}>
                {tab.label}
              </Text>
            </Pressable>
          );
        })}

        {/* Signature Crimson FILE A CASE Button right in the dock! */}
        <Pressable
          testID="dock-file-btn"
          onPress={() => {
            unlockAudio();
            playSound('gavel_single', 0.75);
            triggerHaptic('medium');
            router.push('/file');
          }}
          style={styles.fileBtn}
        >
          <GavelIcon color={Colors.highlighter} size={20} />
          <Text style={styles.fileLabel}>FILE</Text>
        </Pressable>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: Colors.parchment,
    borderTopWidth: 2.5,
    borderTopColor: Colors.ink,
    paddingTop: 8,
    paddingHorizontal: 12,
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  tabBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    borderRadius: Radii.md,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  tabBtnActive: {
    backgroundColor: Colors.paperWhite,
    borderColor: Colors.ink,
  },
  iconWrap: {
    position: 'relative',
  },
  badge: {
    position: 'absolute',
    top: -5,
    right: -10,
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    backgroundColor: Colors.crimson,
    borderWidth: 1.5,
    borderColor: Colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  badgeText: {
    fontFamily: Fonts.monoBold,
    fontSize: 9,
    color: Colors.paperWhite,
  },
  tabLabel: {
    fontFamily: Fonts.monoBold,
    fontSize: 9.5,
    color: Colors.inkSoft,
    marginTop: 3,
    letterSpacing: 0.4,
  },
  tabLabelActive: {
    color: Colors.ink,
  },
  fileBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: Colors.crimson,
    borderWidth: 2,
    borderColor: Colors.ink,
    borderRadius: Radii.md,
    paddingHorizontal: 14,
    paddingVertical: 11,
    shadowColor: Colors.ink,
    shadowOffset: { width: 2, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 0,
    elevation: 3,
  },
  fileLabel: {
    fontFamily: Fonts.monoBold,
    fontSize: 12,
    color: Colors.paperWhite,
    letterSpacing: 0.8,
  },
});
