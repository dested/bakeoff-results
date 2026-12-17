import React, { useEffect, useState } from 'react';
import { Platform, Pressable, View, useColorScheme } from 'react-native';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useFocusEffect } from 'expo-router';
import { Screen, useScreenTitle } from '../../ui/Layout';
import { Row } from '../../ui/Layout';
import { Button } from '../../ui/Button';
import { Icon } from '../../ui/Icon';
import { T } from '../../ui/Text';
import { call } from '../../ui/bits';
import { dateFull, dateShort, dayDiff, time12 } from '../../lib/format';
import { setSettings, useOnline, useStore } from '../../lib/store';
import { feedback } from '../../lib/feedback';
import { light, night, fonts, radius, Theme } from '../../theme';

function Field({ th, label, value, big, mid, mono }: { th: Theme; label: string; value: string; big?: boolean; mid?: boolean; mono?: boolean }) {
  return (
    <View style={{ gap: 0, maxWidth: '100%', flexShrink: 1 }} accessible aria-label={`${label}: ${value}`}>
      <T v="small" color={th.inkSoft} style={{ textTransform: 'uppercase', letterSpacing: 1.2 }}>
        {label}
      </T>
      <T
        v={big ? 'cardBig' : mid ? 'cardMid' : 'bodyBold'}
        color={th.ink}
        style={[mono ? { letterSpacing: 1.5 } : null, { flexShrink: 1, maxWidth: '100%', ...(Platform.OS === 'web' ? { overflowWrap: 'anywhere', wordBreak: 'break-word' } : null) } as any]}
        selectable
      >
        {value}
      </T>
    </View>
  );
}

export default function CardScreen() {
  const me = useStore((s) => s.me);
  const cardTheme = useStore((s) => s.settings.cardTheme);
  const sys = useColorScheme();
  const syncedAt = useStore((s) => s.syncedAt);
  const online = useOnline();
  const titleRef = useScreenTitle('Insurance card');
  const cards = me.policies.filter((p) => p.card);
  const [which, setWhich] = useState<string>('auto');
  const policy = cards.find((p) => p.id === which) ?? cards[0];
  const card = policy?.card;

  const dim = cardTheme === 'light' ? false : cardTheme === 'dark' ? true : true; // night is the default: easiest to read in the dark
  const th = dim ? night : light;

  useFocusEffect(
    React.useCallback(() => {
      activateKeepAwakeAsync('card').catch(() => {});
      return () => {
        deactivateKeepAwake('card').catch(() => {});
      };
    }, [])
  );

  if (!card || !policy) return <Screen />;
  const daysLeft = dayDiff(card.expires);
  const inForce = new Date(card.effective).getTime() <= Date.now() && new Date(card.expires).getTime() >= Date.now();

  return (
    <Screen bg={th.bg} testID="card-screen">
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
        <Row gap={8} wrap>
          {cards.map((p) => {
            const on = p.id === policy.id;
            return (
              <Pressable
                key={p.id}
                testID={`card-pick-${p.id}`}
                role="button"
                aria-pressed={on}
                aria-label={`${p.name} insurance card${on ? ', showing' : ''}`}
                onPress={() => {
                  feedback.tap();
                  setWhich(p.id);
                }}
                style={{ minHeight: 52, paddingHorizontal: 18, borderRadius: radius.pill, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: on ? th.brand : 'transparent', borderWidth: 2, borderColor: on ? th.brand : th.inkSoft }}
              >
                <Icon name={p.id === 'auto' ? 'car' : 'sail-boat'} size={24} color={on ? th.onBrand : th.ink} />
                <T v="bodyBold" color={on ? th.onBrand : th.ink}>
                  {p.name}
                </T>
              </Pressable>
            );
          })}
        </Row>
        <Pressable
          testID="card-theme"
          role="button"
          aria-label={dim ? 'Bright. Switch to a bright card for daylight' : 'Dim. Switch to a dark card for night'}
          onPress={() => {
            feedback.tap();
            setSettings({ cardTheme: dim ? 'light' : 'dark' });
          }}
          style={{ minHeight: 52, paddingHorizontal: 14, borderRadius: radius.pill, flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 2, borderColor: th.inkSoft }}
        >
          <Icon name={dim ? 'white-balance-sunny' : 'weather-night'} size={24} color={th.ink} />
          <T v="bodyBold" color={th.ink}>
            {dim ? 'Bright' : 'Dim'}
          </T>
        </Pressable>
      </View>

      <View
        style={{ backgroundColor: th.surface, borderRadius: radius.xl, borderWidth: 3, borderColor: dim ? '#FFFFFF' : th.brand, padding: 16, gap: 12 }}
        accessible={false}
      >
        <View style={{ gap: 8 }}>
          <T h={1} v="small" color={th.inkSoft} ref={titleRef} {...({ tabIndex: -1 } as any)} style={{ textTransform: 'uppercase', letterSpacing: 1.2 }}>
            {card.title}
          </T>
          <View
            testID="card-status"
            role="status"
            aria-label={inForce ? `Insurance is in force until ${dateFull(card.expires)}` : 'Check this policy: it is not in force today'}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 10, alignSelf: 'flex-start', backgroundColor: inForce ? (dim ? '#0F3D26' : '#DCEFE1') : th.dangerBg, borderRadius: radius.pill, paddingVertical: 8, paddingHorizontal: 16, borderWidth: 2, borderColor: inForce ? (dim ? '#7AD9A0' : '#23703F') : th.danger }}
          >
            <Icon name={inForce ? 'check-circle' : 'alert-circle'} size={30} color={inForce ? (dim ? '#7AD9A0' : '#23703F') : th.danger} />
            <T v="cardBig" color={inForce ? (dim ? '#B8F3CF' : '#14502B') : th.danger} style={{ fontSize: 26 }}>
              {inForce ? 'IN FORCE' : 'NOT IN FORCE'}
            </T>
          </View>
          <T v="body" color={th.ink}>
            {dateFull(card.effective)} to {dateFull(card.expires)}
          </T>
        </View>

        <Field th={th} label="Policy number" value={card.policyNumber} big mono />
        <Field th={th} label="Insured" value={card.insured} mid />
        <Field th={th} label={policy.id === 'auto' ? 'Vehicle' : 'Boat'} value={card.subject} mid />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 22, rowGap: 10 }}>
          {card.subjectLines.map((f) => (
            <Field key={f.label} th={th} label={f.label} value={f.value} mono />
          ))}
        </View>
        {card.limitsLine ? <Field th={th} label="Coverage" value={card.limitsLine} /> : null}
        <View style={{ height: 2, backgroundColor: th.line }} />
        <Field th={th} label={`Insurance company · NAIC ${card.naic}`} value={card.insurer} />
        <Button
          testID="card-call"
          variant="night"
          size="md"
          icon="phone"
          label={`Claims, any hour: ${card.claimsPhone}`}
          onPress={() => call(card.claimsPhone)}
        />
      </View>

      <View style={{ gap: 4, alignItems: 'center', paddingBottom: 8 }} accessible aria-label="This card is saved on your phone and works without signal">
        <Row gap={8}>
          <Icon name={online ? 'cloud-check-outline' : 'cellphone-check'} size={22} color={th.inkSoft} />
          <T v="small" color={th.inkSoft}>
            Saved on this phone. Works with no signal.
          </T>
        </Row>
        <T v="tiny" color={th.inkSoft}>
          {syncedAt ? `Updated ${dateShort(syncedAt)} at ${time12(syncedAt)}` : 'Using the copy built into the app'}
        </T>
      </View>
    </Screen>
  );
}
