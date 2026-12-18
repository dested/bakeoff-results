import React from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { useApp } from '@/state/AppContext';
import { AppText } from '@/ui/AppText';
import { Icon } from '@/ui/Icon';
import { colors, radius } from '@/ui/theme';
import { plural } from '@/lib/format';

export function ConnectivityStrip() {
  const { online, outbox, syncing } = useApp();
  const n = outbox.length;

  let bg = colors.pineMist;
  let border = '#D5E3D9';
  let fg = colors.pine;
  let icon: 'cloud-offline-outline' | 'cloud-upload-outline' | 'checkmark-circle' | 'time-outline' = 'checkmark-circle';
  let title = 'Online · Everything is saved as you go';
  let detail = '';

  if (!online && n > 0) {
    bg = colors.amberSoft;
    border = '#EACB92';
    fg = colors.ink;
    icon = 'cloud-offline-outline';
    title = `No signal · ${plural(n, 'claim')} saved on this phone`;
    detail = "We'll send it by itself when signal returns. It's safe if you close the app.";
  } else if (!online) {
    bg = colors.amberSoft;
    border = '#EACB92';
    fg = colors.ink;
    icon = 'cloud-offline-outline';
    title = "No signal · You're offline";
    detail = 'Everything still works. New claims are saved on this phone.';
  } else if (syncing || n > 0) {
    bg = colors.pineSoft;
    border = '#C9DDD0';
    fg = colors.pine;
    icon = 'cloud-upload-outline';
    title = syncing ? `Back online · Sending your saved ${n === 1 ? 'claim' : 'claims'}…` : `${plural(n, 'claim')} still waiting to send`;
    detail = syncing ? 'One moment — keep this open.' : "We'll keep trying. It stays saved on this phone.";
  }

  return (
    <View
      testID="connectivity-strip"
      accessibilityLiveRegion="polite"
      aria-live="polite"
      style={[styles.wrap, { backgroundColor: bg, borderColor: border }]}
    >
      <View style={styles.row}>
        <Icon name={icon} size={20} color={fg} />
        <View style={{ flex: 1 }}>
          <AppText variant="smallBold" color={fg}>
            {title}
          </AppText>
          {detail ? (
            <AppText variant="caption" color={online ? colors.inkSoft : colors.ink} style={{ marginTop: 1 }}>
              {detail}
            </AppText>
          ) : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    borderWidth: 1,
    borderRadius: radius.lg,
    paddingVertical: 9,
    paddingHorizontal: 13,
    marginHorizontal: 20,
    marginTop: 10,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
});
