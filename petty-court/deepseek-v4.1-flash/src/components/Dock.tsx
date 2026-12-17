import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { C, F } from '@/theme';
import { Icon } from './Icon';
import { Press } from './ui';
import { useCourt } from '@/state/store';
import { unreadFeedCount } from '@/lib/engine';

interface DockProps {
  state: { index: number; routes: { key: string; name: string }[] };
  navigateToTab: (routeKey: string) => void;
}

export function Dock({ state, navigateToTab }: DockProps) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { state: app } = useCourt();
  const activeName = state.routes[state.index]?.name ?? 'index';
  const unread = unreadFeedCount(app);
  const go = (name: string) => {
    const route = state.routes.find((r) => r.name === name);
    if (route) navigateToTab(route.key);
  };

  return (
    <View style={[styles.wrap, { paddingBottom: Math.max(insets.bottom, 10) }]}>
      <View style={styles.row}>
        <Press
          testID="dock-docket"
          accessibilityLabel="Docket"
          hapticKind="selection"
          onPress={() => go('index')}
          style={styles.tab}
        >
          <View style={[styles.iconWell, activeName === 'index' && styles.iconWellActive]}>
            <Icon name="docket" size={23} color={C.ink} strokeWidth={2.2} />
            {unread > 0 && activeName !== 'index' ? (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{unread > 9 ? '9+' : unread}</Text>
              </View>
            ) : null}
          </View>
          <Text style={[styles.label, activeName === 'index' && styles.labelActive]}>Docket</Text>
        </Press>

        <View style={styles.fileSlot}>
          <Press
            testID="dock-file"
            accessibilityLabel="File a case"
            sfx="whoosh"
            hapticKind="medium"
            onPress={() => router.push('/file')}
            style={styles.fileShadow}
          >
            <View style={styles.fileBtn}>
              <Icon name="gavel" size={26} color={C.paperLight} strokeWidth={2.3} />
              <View style={styles.filePlus}>
                <Icon name="plus" size={10} color={C.ink} strokeWidth={3.2} />
              </View>
            </View>
          </Press>
          <Text style={styles.fileLabel}>File a case</Text>
        </View>

        <Press
          testID="dock-record"
          accessibilityLabel="Record"
          hapticKind="selection"
          onPress={() => go('record')}
          style={styles.tab}
        >
          <View style={[styles.iconWell, activeName === 'record' && styles.iconWellActive]}>
            <Icon name="folder" size={23} color={C.ink} strokeWidth={2.2} />
          </View>
          <Text style={[styles.label, activeName === 'record' && styles.labelActive]}>Record</Text>
        </Press>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: C.paperLight,
    borderTopWidth: 2.5,
    borderTopColor: C.ink,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 14,
    paddingTop: 9,
    height: 66,
  },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 2, gap: 3 },
  iconWell: {
    width: 50,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
  },
  iconWellActive: {
    backgroundColor: C.butter,
    borderWidth: 1.5,
    borderColor: C.ink,
  },
  label: {
    fontFamily: F.mono,
    fontSize: 9.5,
    letterSpacing: 1.1,
    color: C.inkSoft,
    textTransform: 'uppercase',
  },
  labelActive: { color: C.ink, fontFamily: F.monoBold },
  badge: {
    position: 'absolute',
    top: -5,
    right: 2,
    minWidth: 16,
    height: 16,
    paddingHorizontal: 3,
    borderRadius: 8,
    backgroundColor: C.tomato,
    borderWidth: 1.5,
    borderColor: C.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { fontFamily: F.monoBold, fontSize: 8, color: C.paperLight, lineHeight: 10 },
  fileSlot: { width: 92, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 1 },
  fileShadow: { marginTop: -34 },
  fileBtn: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: C.tomato,
    borderWidth: 2.5,
    borderColor: C.ink,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: C.ink,
    shadowOffset: { width: 3, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 0,
    elevation: 6,
  },
  filePlus: {
    position: 'absolute',
    right: -2,
    top: -2,
    width: 19,
    height: 19,
    borderRadius: 10,
    backgroundColor: C.butter,
    borderWidth: 1.5,
    borderColor: C.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fileLabel: {
    marginTop: 3,
    fontFamily: F.monoBold,
    fontSize: 9.5,
    letterSpacing: 1.05,
    color: C.ink,
    textTransform: 'uppercase',
  },
});
