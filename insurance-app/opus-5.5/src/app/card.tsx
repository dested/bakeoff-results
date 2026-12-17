import * as Brightness from 'expo-brightness';
import { useKeepAwake } from 'expo-keep-awake';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { feedback } from '../lib/feedback';
import { useStore } from '../lib/store';
import { fonts, useTheme } from '../theme';
import { Icon, Mark, SrOnly, T } from '../ui';

function fmt(iso: string) {
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

/** Brightens the screen while the card is up (on a phone), then puts it back. */
function useFullBrightness(on: boolean) {
  useEffect(() => {
    if (Platform.OS === 'web' || !on) return;
    let before: number | null = null;
    let cancelled = false;
    (async () => {
      try {
        before = await Brightness.getBrightnessAsync();
        if (!cancelled) await Brightness.setBrightnessAsync(1);
      } catch {}
    })();
    return () => {
      cancelled = true;
      if (before != null) Brightness.setBrightnessAsync(before).catch(() => {});
    };
  }, [on]);
}

export default function InsuranceCard() {
  useKeepAwake();
  const { scale } = useTheme();
  const insets = useSafeAreaInsets();
  const world = useStore((s) => s.world);
  const [which, setWhich] = useState<'car' | 'boat'>('car');
  const [bright, setBright] = useState(true);
  useFullBrightness(bright);
  // take a screen reader straight to the card
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const t = setTimeout(() => {
      const h = document.querySelector('[data-testid="card-heading"] [role="heading"]') as HTMLElement | null;
      if (h) {
        h.setAttribute('tabindex', '-1');
        h.style.outline = 'none';
        h.focus({ preventScroll: true });
      }
    }, 150);
    return () => clearTimeout(t);
  }, []);
  const card = world.card;

  // Card colours are fixed (not themed): this is what an officer reads.
  const paper = bright ? '#FFFFFF' : '#0B1310';
  const ink = bright ? '#0B1310' : '#FFFFFF';
  const soft = bright ? '#3C4842' : '#C9D3CD';
  const band = '#16342A';
  // The card keeps its proportions like a real card: it grows with the text
  // size only while it still fits the screen, and shrinks on a zoomed page.
  const { width } = useWindowDimensions();
  const k = Math.min(Math.min(scale, 1.5), (width - 32) / 380);
  const s = (n: number) => Math.round(n * k);

  const fields =
    which === 'car'
      ? [
          { k: 'Insured', v: card.named, big: true },
          { k: 'Policy number', v: card.policyNumber, big: true, mono: true },
          { k: 'Valid', v: `${fmt(card.starts)} to ${fmt(card.ends)}` },
          { k: 'Vehicle', v: card.vehicle },
          { k: 'Plate', v: card.plate },
          { k: 'VIN', v: card.vin, mono: true },
        ]
      : [
          { k: 'Insured', v: card.named, big: true },
          { k: 'Policy number', v: card.boatPolicy, big: true, mono: true },
          { k: 'Boat', v: card.boat },
          { k: 'Registration', v: card.boatReg, mono: true },
          { k: 'Hull ID', v: card.boatHull, mono: true },
        ];

  const label = fields.map((f) => `${f.k}: ${f.v}`).join('. ');

  return (
    <View testID="card-screen" style={{ flex: 1, backgroundColor: bright ? '#E9E4D8' : '#050807', paddingTop: insets.top }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 8, minHeight: 60 }}>
        <Pressable
          testID="card-close"
          role="button"
          aria-label="Close the card"
          onPress={() => {
            feedback('tap');
            if (router.canGoBack()) router.back();
            else router.replace('/');
          }}
          style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 56, paddingHorizontal: 12, borderRadius: 16, backgroundColor: pressed ? 'rgba(0,0,0,0.1)' : 'transparent' })}>
          <Icon name="x" size={26} color={bright ? '#0B1310' : '#FFFFFF'} stroke={2.4} />
          <Text maxFontSizeMultiplier={1.3} style={{ fontFamily: fonts.bodyBold, fontSize: s(19), color: bright ? '#0B1310' : '#FFFFFF' }}>Close</Text>
        </Pressable>
        <View role="tablist" style={{ flexDirection: 'row', backgroundColor: bright ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.12)', borderRadius: 999, padding: 4 }}>
          {(['car', 'boat'] as const).map((w) => (
            <Pressable
              key={w}
              testID={`card-${w}`}
              role="tab"
              aria-selected={which === w}
              aria-label={w === 'car' ? 'Car card' : 'Boat card'}
              onPress={() => {
                feedback('select');
                setWhich(w);
              }}
              style={{ minHeight: 48, minWidth: s(76), paddingHorizontal: s(16), borderRadius: 999, alignItems: 'center', justifyContent: 'center', backgroundColor: which === w ? band : 'transparent' }}>
              <Text maxFontSizeMultiplier={1.3} style={{ fontFamily: fonts.bodyBold, fontSize: s(18), color: which === w ? '#F4EFE4' : bright ? '#0B1310' : '#FFFFFF' }}>{w === 'car' ? 'Car' : 'Boat'}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: Math.max(insets.bottom, 16) + 8, gap: 14 }}>
        <View nativeID="card-heading" testID="card-heading">
          <SrOnly>
            <Text role="heading" aria-level={1}>
              {which === 'car' ? 'Your car insurance card' : 'Your boat insurance card'}
            </Text>
          </SrOnly>
        </View>
        <View
          testID="insurance-card"
          role="img"
          aria-label={`Proof of insurance. Harbor and Pine Mutual. ${label}. Claims, day and night: ${world.company.claimsPhone}. NAIC ${world.company.naic}.`}
          style={{
            backgroundColor: paper,
            borderRadius: 24,
            overflow: 'hidden',
            borderWidth: bright ? 0 : 2,
            borderColor: '#2E4A3E',
            shadowColor: '#000',
            shadowOpacity: 0.18,
            shadowRadius: 18,
            shadowOffset: { width: 0, height: 8 },
            elevation: 6,
          }}>
          <View style={{ backgroundColor: band, paddingHorizontal: s(20), paddingVertical: s(16), flexDirection: 'row', alignItems: 'center', gap: s(12) }}>
            <Mark size={s(48)} tree="#F4EFE4" water="#8FB9A8" />
            <View style={{ flex: 1 }}>
              <Text maxFontSizeMultiplier={1.3} style={{ fontFamily: fonts.displayBold, fontSize: s(22), color: '#F4EFE4' }}>Harbor &amp; Pine Mutual</Text>
              <Text maxFontSizeMultiplier={1.3} style={{ fontFamily: fonts.bodyBold, fontSize: s(15), letterSpacing: 1.2, color: '#BFD8C8', textTransform: 'uppercase' }}>
                Proof of {which === 'car' ? 'auto' : 'boat'} insurance
              </Text>
            </View>
          </View>
          <View style={{ padding: s(20), gap: s(12) }}>
            {fields.map((f) => (
              <View key={f.k}>
                <Text maxFontSizeMultiplier={1.3} style={{ fontFamily: fonts.bodyBold, fontSize: s(14), letterSpacing: 1.1, textTransform: 'uppercase', color: soft }}>{f.k}</Text>
                <Text
                  selectable
                  maxFontSizeMultiplier={1.3}
                  style={{
                    fontFamily: f.big ? fonts.bodyBold : fonts.bodyMedium,
                    fontSize: s(f.big ? 32 : 23),
                    lineHeight: s(f.big ? 38 : 29),
                    letterSpacing: f.mono ? 1.5 : 0,
                    color: ink,
                  }}>
                  {f.v}
                </Text>
              </View>
            ))}
            <View style={{ height: 2, backgroundColor: bright ? '#E2DCCD' : '#22352D', marginVertical: 4 }} />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8 }}>
              <View>
                <Text maxFontSizeMultiplier={1.3} style={{ fontFamily: fonts.bodyBold, fontSize: s(14), letterSpacing: 1.1, textTransform: 'uppercase', color: soft }}>Claims, day and night</Text>
                <Text maxFontSizeMultiplier={1.3} style={{ fontFamily: fonts.bodyBold, fontSize: s(22), color: ink }}>{world.company.claimsPhone}</Text>
              </View>
              <View>
                <Text maxFontSizeMultiplier={1.3} style={{ fontFamily: fonts.bodyBold, fontSize: s(14), letterSpacing: 1.1, textTransform: 'uppercase', color: soft }}>NAIC</Text>
                <Text maxFontSizeMultiplier={1.3} style={{ fontFamily: fonts.bodyBold, fontSize: s(22), color: ink }}>{world.company.naic}</Text>
              </View>
            </View>
          </View>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 4 }}>
          <Icon name="phoneSaved" size={24} color={bright ? '#2C6A43' : '#8FD3A5'} stroke={2.4} />
          <Text maxFontSizeMultiplier={1.3} style={{ flex: 1, fontFamily: fonts.bodyBold, fontSize: s(17), color: bright ? '#16211C' : '#F2EDE1' }}>Kept on this phone. Works with no signal.</Text>
        </View>

        <Pressable
          testID="card-bright"
          role="switch"
          aria-checked={bright}
          aria-label="Bright card, easier to read in the dark"
          onPress={() => {
            feedback('select');
            setBright((b) => !b);
          }}
          style={({ pressed }) => ({
            minHeight: 60,
            borderRadius: 16,
            paddingHorizontal: 16,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            backgroundColor: pressed ? (bright ? '#DDD6C6' : '#16231E') : bright ? '#F4EFE4' : '#0E1814',
            borderWidth: 2,
            borderColor: bright ? '#D6CDB9' : '#2F4038',
          })}>
          <Icon name={bright ? 'sun' : 'moon'} size={26} color={bright ? '#16211C' : '#F2EDE1'} />
          <Text maxFontSizeMultiplier={1.3} style={{ flex: 1, fontFamily: fonts.bodyBold, fontSize: s(18), color: bright ? '#16211C' : '#F2EDE1' }}>
            {bright ? 'Bright card (best for an officer). Tap for dark.' : 'Dark card. Tap for bright.'}
          </Text>
        </Pressable>
        <Text maxFontSizeMultiplier={1.3} style={{ fontFamily: fonts.body, fontSize: s(16), lineHeight: s(22), color: bright ? '#4B5852' : '#B7C2BB', paddingHorizontal: 4 }}>
          {Platform.OS === 'web'
            ? 'Hand the phone over as it is. Everything an officer needs is on the card.'
            : 'The screen is turned up to full brightness while this card is open, and won\u2019t go to sleep.'}
        </Text>
      </ScrollView>
    </View>
  );
}
