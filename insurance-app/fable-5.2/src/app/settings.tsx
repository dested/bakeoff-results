import React, { useState } from 'react';
import { Platform, View } from 'react-native';
import { API_BASE, resetEverything, setForcedOffline, setPrefs, ThemePref, useStore } from '../lib/store';
import { timeOf } from '../lib/format';
import { TEXT_SIZES, useColors } from '../theme';
import { announce, Btn, Card, Screen, T, Tile } from '../ui/kit';
import { Icon } from '../ui/icons';
import { ConnectionNote, SectionTitle } from '../ui/parts';
import { toast } from '../ui/Toast';

export default function Settings() {
  const c = useColors();
  const prefs = useStore((s) => s.prefs);
  const net = useStore((s) => s.net);
  const from = useStore((s) => s.accountFrom);
  const [confirm, setConfirm] = useState(false);
  const themes: { id: ThemePref; label: string; icon: 'phone-device' | 'sun' | 'moon' }[] = [
    { id: 'auto', label: 'Same as this phone', icon: 'phone-device' },
    { id: 'day', label: 'Light', icon: 'sun' },
    { id: 'night', label: 'Dark', icon: 'moon' },
  ];
  return (
    <Screen testID="settings-screen" back title="Text size and settings">
      <SectionTitle>Text size</SectionTitle>
      <T soft>This also follows the text size set on your phone.</T>
      <View style={{ gap: 10 }} accessibilityRole="radiogroup" accessibilityLabel="Text size">
        {TEXT_SIZES.map((t, i) => (
          <Tile
            key={t.label}
            testID={`text-${i}`}
            role="radio"
            checked={prefs.textSize === i}
            selected={prefs.textSize === i}
            icon="text-size"
            title={t.label}
            right={<Icon name="check-circle" size={26} color={prefs.textSize === i ? c.good : 'transparent'} strokeWidth={2.2} />}
            onPress={() => {
              setPrefs({ textSize: i as 0 | 1 | 2 });
              announce(`Text size: ${t.label}`);
            }}
          />
        ))}
      </View>

      <SectionTitle>Light or dark</SectionTitle>
      <View style={{ gap: 10 }} accessibilityRole="radiogroup" accessibilityLabel="Light or dark">
        {themes.map((t) => (
          <Tile key={t.id} testID={`theme-${t.id}`} role="radio" checked={prefs.theme === t.id} selected={prefs.theme === t.id} icon={t.icon} title={t.label} right={<Icon name="check-circle" size={26} color={prefs.theme === t.id ? c.good : 'transparent'} strokeWidth={2.2} />} onPress={() => setPrefs({ theme: t.id })} />
        ))}
      </View>

      {Platform.OS === 'web' ? (
        <>
          <SectionTitle>Sounds</SectionTitle>
          <T soft>A browser can&apos;t make a phone buzz, so the app makes a soft sound when you press something or a message arrives.</T>
          <Tile
            testID="sounds"
            role="switch"
            checked={prefs.sounds !== false}
            icon="phone-device"
            title={prefs.sounds !== false ? 'Sounds are on' : 'Sounds are off'}
            sub={prefs.sounds !== false ? 'Tap to turn them off' : 'Tap to turn them on'}
            right="none"
            onPress={() => setPrefs({ sounds: prefs.sounds === false })}
          />
        </>
      ) : null}

      <SectionTitle>Trying the app out</SectionTitle>
      <ConnectionNote />
      <Card>
        <T v="bold">{net.online ? 'Connected to Harbor & Pine' : net.online === false ? 'Not connected to Harbor & Pine' : 'Checking the connection…'}</T>
        <T v="small" soft>
          {from === 'company' ? `Last heard from them at ${net.lastSyncAt ? timeOf(net.lastSyncAt) : 'an earlier time'}.` : 'Showing what is stored on this phone.'} {API_BASE ? `(${API_BASE})` : ''}
        </T>
        <Btn
          testID="toggle-offline"
          kind={net.forcedOffline ? 'accent' : 'outline'}
          icon={net.forcedOffline ? 'signal' : 'signal-off'}
          label={net.forcedOffline ? 'Bring the signal back' : 'Pretend there is no signal'}
          onPress={() => setForcedOffline(!net.forcedOffline)}
        />
        <T v="small" soft>
          Cuts the app off from Harbor & Pine so you can see what it does without signal. Claims you send are kept and go out when you bring the signal back.
        </T>
      </Card>
      <Card>
        <T v="bold">Start over</T>
        <T v="small" soft>
          Puts June&apos;s claims and bill back the way they were and clears what was filed from this phone. For demonstrations.
        </T>
        {confirm ? (
          <View style={{ gap: 10 }}>
            <Btn
              testID="reset-yes"
              kind="ember"
              label="Yes, start over"
              onPress={async () => {
                await resetEverything();
                setConfirm(false);
                toast({ icon: 'check-circle', tone: 'good', title: 'Started over', detail: 'June’s claims and bill are back the way they were.' });
              }}
            />
            <Btn testID="reset-no" kind="outline" label="No, keep everything" onPress={() => setConfirm(false)} />
          </View>
        ) : (
          <Btn testID="reset" kind="outline" icon="refresh" label="Start the demo over" onPress={() => setConfirm(true)} />
        )}
      </Card>
      <T v="small" soft center>
        Harbor & Pine Mutual is invented, and so is June Halvorsen. This is a demonstration app. Version 1.0.
      </T>
    </Screen>
  );
}
