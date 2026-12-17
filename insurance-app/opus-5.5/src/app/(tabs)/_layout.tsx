import { TabList, TabSlot, TabTrigger, Tabs, type TabTriggerSlotProps } from 'expo-router/ui';
import { forwardRef } from 'react';
import { Platform, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { daysUntil } from '../../lib/format';
import { needsYou, useStore } from '../../lib/store';
import { useNarrow, useTheme } from '../../theme';
import { Icon, T, type IconName } from '../../ui';

type TabProps = TabTriggerSlotProps & { icon: IconName; label: string; badge?: string | null; testID?: string };

const TabButton = forwardRef<View, TabProps>(function TabButton({ icon, label, badge, isFocused, testID, ...props }, ref) {
  const { c, scale } = useTheme();
  const { width } = useNarrow();
  // the four labels must fit side by side, whatever the zoom
  const fs = Math.min(16.5 * Math.min(scale, 1.3), (width - 28) / 4 / 4.1);
  return (
    <Pressable
      ref={ref}
      {...(props as any)}
      testID={testID}
      role="tab"
      aria-selected={!!isFocused}
      aria-label={
        badge
          ? `${label}, ${badge === 'due' ? 'bill due soon' : badge === 'sending' ? 'a claim is waiting to send' : badge === '1' ? '1 thing needs you' : badge + ' things need you'}`
          : label
      }
      style={({ pressed }) => [
        {
          flex: 1,
          minHeight: 64,
          alignItems: 'center',
          justifyContent: 'center',
          paddingVertical: 6,
          borderRadius: 16,
          backgroundColor: isFocused ? c.pineSoft : pressed ? c.surfaceAlt : 'transparent',
        },
        Platform.OS === 'web' ? ({ cursor: 'pointer', userSelect: 'none' } as any) : null,
      ]}>
      <View>
        <Icon name={icon} size={27} color={isFocused ? c.pine : c.inkSoft} stroke={isFocused ? 2.4 : 2} />
        {badge ? (
          <View
            style={{
              position: 'absolute',
              top: -6,
              right: -14,
              minWidth: 22,
              height: 22,
              borderRadius: 11,
              paddingHorizontal: 5,
              backgroundColor: badge === 'sending' ? c.inkSoft : c.amber,
              borderWidth: 2,
              borderColor: c.surface,
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            <T v="label" color={c.amberInk} style={{ fontSize: 12, lineHeight: 14, letterSpacing: 0 }} maxFontSizeMultiplier={1.1}>
              {badge === 'due' ? '!' : badge === 'sending' ? '↑' : badge.slice(0, 2)}
            </T>
          </View>
        ) : null}
      </View>
      <T v="smallBold" color={isFocused ? c.pine : c.inkSoft} maxFontSizeMultiplier={1.3} style={{ marginTop: 2, fontSize: Math.round(fs), lineHeight: Math.round(fs * 1.35) }} numberOfLines={1}>
        {label}
      </T>
    </Pressable>
  );
});

export default function TabLayout() {
  const { c, scale } = useTheme();
  const insets = useSafeAreaInsets();
  const waitingOnYou = useStore((s) => s.world.claims.filter((x) => needsYou(s, x)).length);
  const pending = useStore((s) => s.outbox.filter((i) => i.kind === 'claim').length);
  const billDue = useStore((s) => s.world.bill.status === 'due' && daysUntil(s.world.bill.dueDate) <= 7);
  // amber number: things that need you; a quiet dot: something still waiting to send
  const claimsBadge = waitingOnYou > 0 ? String(waitingOnYou) : pending > 0 ? 'sending' : null;
  return (
    <Tabs>
      <TabSlot style={{ flex: 1 }} />
      <TabList
        role="tablist"
        style={{
          flexDirection: 'row',
          gap: 4,
          paddingHorizontal: 8,
          paddingTop: 6,
          paddingBottom: Math.max(insets.bottom, 8),
          backgroundColor: c.surface,
          borderTopWidth: 1,
          borderTopColor: c.line,
          ...(scale > 1.3 ? {} : {}),
        }}>
        <TabTrigger name="index" href="/" asChild>
          <TabButton icon="home" label="Home" testID="tab-home" />
        </TabTrigger>
        <TabTrigger name="claims" href="/claims" asChild>
          <TabButton icon="claims" label="Claims" badge={claimsBadge} testID="tab-claims" />
        </TabTrigger>
        <TabTrigger name="coverage" href="/coverage" asChild>
          <TabButton icon="cover" label="Cover" testID="tab-cover" />
        </TabTrigger>
        <TabTrigger name="bill" href="/bill" asChild>
          <TabButton icon="bill" label="Bill" badge={billDue ? 'due' : null} testID="tab-bill" />
        </TabTrigger>
      </TabList>
    </Tabs>
  );
}
