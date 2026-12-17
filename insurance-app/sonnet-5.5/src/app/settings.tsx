import React from 'react';
import { Pressable, View } from 'react-native';
import { goTab } from '../lib/nav';
import { router } from 'expo-router';
import { Card, PageHeader, Row, Screen, SectionTitle } from '../ui/Layout';
import { Button } from '../ui/Button';
import { Icon } from '../ui/Icon';
import { T } from '../ui/Text';
import { call } from '../ui/bits';
import { feedback } from '../lib/feedback';
import { spaceToPress } from '../ui/keys';
import { net } from '../lib/net';
import { resetDemo, setSettings, useForcedOffline, useStore } from '../lib/store';
import { radius, useTheme } from '../theme';

const SIZES = [
  { v: 1, label: 'Standard' },
  { v: 1.25, label: 'Large' },
  { v: 1.5, label: 'Larger' },
  { v: 2, label: 'Largest' },
];

function Toggle({ on, onChange, label, sub, testID }: { on: boolean; onChange: (v: boolean) => void; label: string; sub?: string; testID?: string }) {
  const t = useTheme();
  return (
    <Pressable
      testID={testID}
      role="switch"
      aria-checked={on}
      aria-label={sub ? `${label}. ${sub}` : label}
      {...spaceToPress(() => onChange(!on))}
      onPress={() => {
        feedback.tap();
        onChange(!on);
      }}
      style={({ pressed }) => ({ minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 14, opacity: pressed ? 0.85 : 1 })}
    >
      <View style={{ flex: 1 }}>
        <T v="bodyBold">{label}</T>
        {sub ? <T v="small">{sub}</T> : null}
      </View>
      <View style={{ width: 64, height: 36, borderRadius: 18, backgroundColor: on ? t.brand : t.line, padding: 4, justifyContent: 'center' }}>
        <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: '#FFFFFF', alignSelf: on ? 'flex-end' : 'flex-start' }} />
      </View>
      <T v="label" style={{ width: 34 }} maxScale={1.3}>
        {on ? 'On' : 'Off'}
      </T>
    </Pressable>
  );
}

export default function Settings() {
  const t = useTheme();
  const settings = useStore((s) => s.settings);
  const me = useStore((s) => s.me);
  const forced = useForcedOffline();
  const queueN = useStore((s) => s.queue.length);
  const [confirmReset, setConfirmReset] = React.useState(false);
  const c = me.contacts;
  return (
    <Screen tabs={false}>
      <PageHeader title="Settings" back backLabel="Home" />

      <SectionTitle>Text size</SectionTitle>
      <View role="radiogroup" aria-label="Text size" style={{ gap: 10 }}>
        {SIZES.map((s) => {
          const on = settings.textScale === s.v;
          return (
            <Pressable
              key={s.v}
              testID={`size-${s.v}`}
              role="radio"
              aria-checked={on}
              aria-label={s.label}
              {...spaceToPress(() => setSettings({ textScale: s.v }))}
              onPress={() => {
                feedback.tap();
                setSettings({ textScale: s.v });
              }}
              style={({ pressed }) => ({ minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: radius.lg, borderWidth: on ? 3 : 2, borderColor: on ? t.brand : t.edge, backgroundColor: on ? t.brandSoft : t.surface, opacity: pressed ? 0.9 : 1 })}
            >
              <Icon name={on ? 'radiobox-marked' : 'radiobox-blank'} size={28} color={on ? 'brand' : 'inkSoft'} />
              <T v="bodyBold" style={{ flex: 1 }}>
                {s.label}
              </T>
            </Pressable>
          );
        })}
      </View>
      <Card tone="quiet">
        <T v="body">This is how your words look. The quick brown fox jumps over the lazy dog.</T>
      </Card>

      <SectionTitle>Sound and touch</SectionTitle>
      <Card>
        <Toggle testID="toggle-sounds" on={settings.sounds} onChange={(v) => setSettings({ sounds: v })} label="Sounds and vibration" sub="A small sound or buzz when something is sent, or someone replies." />
      </Card>

      <SectionTitle>Contact us</SectionTitle>
      <Card>
        <View style={{ gap: 12 }}>
          <View style={{ gap: 2 }}>
            <T v="bodyBold">Claims line, any hour</T>
            <T v="body">{c.claimsPhoneHours}</T>
          </View>
          <Button size="md" icon="phone" label={c.claimsPhone} onPress={() => call(c.claimsPhone)} />
          <View style={{ gap: 2 }}>
            <T v="bodyBold">{c.officeName}</T>
            <T v="body">{c.officeAddress}</T>
            <T v="body">{c.officeHours}</T>
          </View>
          <Button size="md" variant="secondary" icon="phone" label={c.officePhone} onPress={() => call(c.officePhone)} />
          <T v="small">{c.email}</T>
        </View>
      </Card>

      <SectionTitle>Try it without signal</SectionTitle>
      <Card tone="lake">
        <View style={{ gap: 6 }}>
          <Toggle testID="toggle-offline" on={forced} onChange={(v) => net.setForcedOffline(v)} label="Pretend there is no signal" sub="Everything works as it would in a dead spot: report a claim, show your card. Turn it off and the claim sends itself." />
        </View>
      </Card>
      {queueN > 0 ? (
        <Card tone="warn">
          <T v="body" color="warnInk">
            You have {queueN} claim{queueN === 1 ? '' : 's'} saved on this phone that {queueN === 1 ? 'has' : 'have'} not been sent yet. The demo can be reset once {queueN === 1 ? 'it has' : 'they have'} gone.
          </T>
        </Card>
      ) : (
        <Button
          testID="reset-demo"
          variant="quiet"
          size="md"
          label={confirmReset ? 'Tap again to clear this phone' : 'Reset the demo'}
          a11yHint="Clears this phone and starts the sample customer over"
          onPress={() => {
            if (!confirmReset) {
              setConfirmReset(true);
              setTimeout(() => setConfirmReset(false), 5000);
            } else resetDemo().then(() => goTab('/'));
          }}
        />
      )}
      <T v="tiny" align="center">
        Harbor & Pine Mutual · app 1.0 · sample customer: {me.customer.name}
      </T>
    </Screen>
  );
}
