// Settings: text size, light or dark, sounds, how to reach us.
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { Linking, Platform, Pressable, View } from 'react-native';
import { feedback } from '../lib/feedback';
import { isWeb } from '../lib/env';
import { setPrefs, useStore, type Prefs } from '../lib/store';
import { useTheme } from '../theme';
import { Btn, Card, Icon, Screen, T, type IconName } from '../ui';

const MIN = 0.9;
const MAX = 2.0;
const STEP = 0.15;

function sizeWord(s: number) {
  if (s < 0.97) return 'Smaller than usual';
  if (s < 1.08) return 'Usual size';
  if (s < 1.4) return 'Large';
  if (s < 1.7) return 'Larger';
  if (s < 1.97) return 'Very large';
  return 'Largest';
}

const THEMES: { id: Prefs['theme']; label: string; detail: string; icon: IconName }[] = [
  { id: 'auto', label: 'Auto', detail: 'Like your phone', icon: 'phoneSaved' },
  { id: 'light', label: 'Light', detail: 'Always light', icon: 'sun' },
  { id: 'dark', label: 'Dark', detail: 'Always dark', icon: 'moon' },
];

export default function SettingsScreen() {
  const { c, scale } = useTheme();
  const prefs = useStore((s) => s.prefs);
  const company = useStore((s) => s.world.company);
  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const size = prefs.textScale;
  const atMin = size <= MIN + 0.001;
  const atMax = size >= MAX - 0.001;
  const stack = false; // the two buttons never move: side by side at every size

  const change = (d: number) => {
    const next = Math.round(Math.min(MAX, Math.max(MIN, size + d)) * 100) / 100;
    if (next !== size) setPrefs({ textScale: next });
  };

  const version = Constants.expoConfig?.version ?? '1.0.0';

  return (
    <Screen onBack={back} testID="settings-screen">
      <T v="display" heading={1}>
        Settings
      </T>

      {/* Text size */}
      <T v="h2" heading={2} style={{ marginTop: 8 }}>
        Text size
      </T>
      <Card>
        <View style={{ flexDirection: stack ? 'column' : 'row', gap: 12 }}>
          <Btn
            kind="secondary"
            icon="minus"
            label="Smaller"
            a11yLabel="Make the text smaller"
            testID="settings-size-down"
            disabled={atMin}
            onPress={() => change(-STEP)}
            style={stack ? undefined : { flex: 1 }}
          />
          <Btn
            kind="secondary"
            icon="plus"
            label="Bigger"
            a11yLabel="Make the text bigger"
            testID="settings-size-up"
            disabled={atMax}
            onPress={() => change(STEP)}
            style={stack ? undefined : { flex: 1 }}
          />
        </View>
        <View style={{ alignItems: 'center', paddingVertical: 4 }}>
          <T v="title" center aria-live="polite" testID="settings-size-value">
            {Math.round(size * 100)}%
          </T>
          <T v="small" center color={c.inkSoft}>
            {sizeWord(size)}
          </T>
        </View>
        <View style={{ backgroundColor: c.surfaceAlt, borderRadius: 14, padding: 14, gap: 4 }}>
          <T v="label" color={c.inkSoft}>
            Preview
          </T>
          <T v="bodyBold">Hitting a deer is covered.</T>
          <T>You pay the first $250, and we pay the rest.</T>
        </View>
        {Math.abs(size - 1) > 0.001 ? <Btn kind="quiet" size="md" label="Back to the usual size" testID="settings-size-reset" onPress={() => setPrefs({ textScale: 1 })} /> : null}
      </Card>

      {/* Theme */}
      <T v="h2" heading={2} style={{ marginTop: 8 }}>
        Light or dark
      </T>
      <View role="radiogroup" aria-label="Light or dark" style={{ flexDirection: scale > 1.25 ? 'column' : 'row', gap: 10 }}>
        {THEMES.map((t) => {
          const on = prefs.theme === t.id;
          return (
            <Pressable
              key={t.id}
              testID={`settings-theme-${t.id}`}
              role="radio"
              aria-checked={on}
              aria-label={`${t.label}. ${t.detail}`}
              onPress={() => {
                if (!on) {
                  feedback('select');
                  setPrefs({ theme: t.id });
                }
              }}
              style={({ pressed }) => [
                {
                  flex: scale > 1.25 ? undefined : 1,
                  minHeight: 64,
                  borderRadius: 16,
                  borderWidth: on ? 3 : 2,
                  borderColor: on ? c.pine : c.line,
                  backgroundColor: on ? c.pine : pressed ? c.surfaceAlt : c.surface,
                  paddingVertical: 12,
                  paddingHorizontal: 12,
                  flexDirection: scale > 1.25 ? 'row' : 'column',
                  alignItems: 'center',
                  justifyContent: scale > 1.25 ? 'flex-start' : 'center',
                  gap: scale > 1.25 ? 14 : 4,
                },
                Platform.OS === 'web' ? ({ cursor: 'pointer', userSelect: 'none' } as any) : null,
              ]}>
              <View style={{ flexShrink: 0 }}>
                <Icon name={t.icon} size={Math.round(26 * Math.min(scale, 1.3))} color={on ? c.pineInk : c.ink} stroke={2.2} />
              </View>
              <View style={{ alignItems: scale > 1.25 ? 'flex-start' : 'center', flexShrink: 1 }}>
                <T v="bodyBold" color={on ? c.pineInk : c.ink} center={scale <= 1.25}>
                  {t.label}
                </T>
                <T v="small" color={on ? c.pineInk : c.inkSoft} center={scale <= 1.25}>
                  {t.detail}
                </T>
              </View>
            </Pressable>
          );
        })}
      </View>

      {/* Sounds */}
      <T v="h2" heading={2} style={{ marginTop: 8 }}>
        {isWeb ? 'Sounds' : 'Vibration'}
      </T>
      <Pressable
        testID="settings-sound"
        role="switch"
        aria-checked={prefs.sound}
        aria-label={`Sounds. ${prefs.sound ? 'On' : 'Off'}.`}
        onPress={() => {
          const next = !prefs.sound;
          setPrefs({ sound: next });
          if (next) feedback('saved');
        }}
        style={({ pressed }) => [
          {
            minHeight: 72,
            borderRadius: 18,
            borderWidth: 2,
            borderColor: prefs.sound ? c.good : c.line,
            backgroundColor: pressed ? c.surfaceAlt : c.surface,
            paddingVertical: 14,
            paddingHorizontal: 16,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 14,
          },
          Platform.OS === 'web' ? ({ cursor: 'pointer', userSelect: 'none' } as any) : null,
        ]}>
        <View style={{ flex: 1, gap: 2 }}>
          <T v="big">{isWeb ? (prefs.sound ? 'Sounds are on' : 'Sounds are off') : prefs.sound ? 'Vibration is on' : 'Vibration is off'}</T>
          <T v="small" color={c.inkSoft}>
            {isWeb
              ? 'A short sound when you tap, or when something is saved or sent. It stands in for the little buzz a phone gives.'
              : 'A little buzz when you tap, or when something is saved or sent.'}
          </T>
        </View>
        <View style={{ alignItems: 'center', gap: 4 }}>
          <View
            style={{
              width: 60,
              height: 36,
              borderRadius: 18,
              padding: 3,
              backgroundColor: prefs.sound ? c.good : c.surfaceAlt,
              borderWidth: 2,
              borderColor: prefs.sound ? c.good : c.line,
              justifyContent: 'center',
            }}>
            <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: prefs.sound ? c.bg : c.inkSoft, alignSelf: prefs.sound ? 'flex-end' : 'flex-start' }} />
          </View>
          <T v="smallBold" color={prefs.sound ? c.good : c.inkSoft}>
            {prefs.sound ? 'On' : 'Off'}
          </T>
        </View>
      </Pressable>

      {/* Call us */}
      <T v="h2" heading={2} style={{ marginTop: 8 }}>
        Call us
      </T>
      <Btn
        kind="secondary"
        align="left"
        icon="phone"
        label="Claims, day or night"
        sub={`${company.claimsPhone} · any time, 24/7`}
        a11yLabel={`Call claims, day or night: ${company.claimsPhone}`}
        testID="settings-call-claims"
        onPress={() => Linking.openURL('tel:' + company.claimsPhoneDial).catch(() => {})}
      />
      <Btn
        kind="secondary"
        align="left"
        icon="phone"
        label="Customer service"
        sub={`${company.servicePhone} · bills, policies, questions`}
        a11yLabel={`Call customer service: ${company.servicePhone}`}
        testID="settings-call-service"
        onPress={() => Linking.openURL('tel:' + company.servicePhoneDial).catch(() => {})}
      />

      {/* About */}
      <T v="small" color={c.inkSoft} style={{ marginTop: 16 }}>
        {company.name}, {company.address}. App version {version}.
      </T>
    </Screen>
  );
}
