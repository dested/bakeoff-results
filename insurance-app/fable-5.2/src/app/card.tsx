/**
 * Proof of insurance. Everything on it is already on the phone, so it opens
 * with no signal. Drawn as a lit paper card on a dark screen with the darkest
 * ink, large, so it can be read by someone else, at night, at arm's length.
 */
import React, { useEffect, useRef, useState } from 'react';
import { AppState, Platform, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import * as Brightness from 'expo-brightness';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import type { Policy, PolicyId } from '../../shared/types';
import { useStore } from '../lib/store';
import { dateNumeric, daysFromToday } from '../lib/format';
import { fonts, useTextScale } from '../theme';
import { Btn, goBack, Press, T } from '../ui/kit';
import { Icon } from '../ui/icons';
import { Mark } from '../ui/Mark';
import { POLICY_ICON } from '../ui/parts';

const INK = '#0B0F0C';
const PAPER = '#FFFDF6';
const DARK = '#050A08';
const SOFT = '#3B4640';

function Row({ label, value, big, mono, spoken, zoom }: { label: string; value: string; big?: boolean; mono?: boolean; spoken?: string; zoom: number }) {
  // The card sets its own sizes (it has to fit a phone's width), so the phone's
  // text setting is counted here, once, instead of being applied again on top.
  const { total, width } = useTextScale();
  const k = Math.min(total, 1.35) * zoom;
  // A number that breaks across two lines gets copied down wrong: make it fit on one.
  const room = Math.min(width, 620) - 28 - 46;
  const bigSize = Math.min(36 * k, room / (Math.max(value.length, 6) * 0.64));
  const shown = big ? value.replace(/ /g, '\u00A0') : value;
  // one line, always: the browser is told not to wrap, the phone shrinks the type if the estimate is ever off
  const oneLine: any = !big ? {} : Platform.OS === 'web' ? { style: { whiteSpace: 'nowrap' } } : { numberOfLines: 1, adjustsFontSizeToFit: true, minimumFontScale: 0.7 };
  return (
    <View accessible accessibilityLabel={`${label}: ${spoken ?? value}`} style={{ gap: 0 }}>
      <T v="smallBold" allowFontScaling={false} color={SOFT} style={{ fontSize: 14 * k, lineHeight: 19 * k, letterSpacing: 0.6 }}>
        {label.toUpperCase()}
      </T>
      <T allowFontScaling={false} color={INK} numberOfLines={oneLine.numberOfLines} adjustsFontSizeToFit={oneLine.adjustsFontSizeToFit} minimumFontScale={oneLine.minimumFontScale} style={[{ fontFamily: fonts.bold, fontSize: big ? bigSize : 24 * k, lineHeight: big ? bigSize * 1.17 : 30 * k, letterSpacing: mono ? 1.2 : 0 }, oneLine.style]}>
        {shown}
      </T>
    </View>
  );
}

export default function CardScreen() {
  const insets = useSafeAreaInsets();
  const account = useStore((s) => s.account);
  const [which, setWhich] = useState<PolicyId>('auto');
  const [zoom, setZoom] = useState(1);
  const [lit, setLit] = useState(false);
  const { tight } = useTextScale();
  const policy = account.policies.find((p) => p.id === which) as Policy;
  const { customer, company } = account;

  const headRef = useRef<any>(null);
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    document.title = 'Insurance card · Harbor & Pine';
    // put a screen reader at the top of the card
    const t = setTimeout(() => headRef.current?.focus?.({ preventScroll: true }), 250);
    return () => clearTimeout(t);
  }, []);

  // Turn the screen up and keep it awake while the card is showing; put it back after.
  useEffect(() => {
    let restore: number | null = null;
    let live = true;
    (async () => {
      try {
        await activateKeepAwakeAsync('card');
      } catch {}
      if (Platform.OS === 'web') return;
      try {
        restore = await Brightness.getBrightnessAsync();
        if (live) {
          await Brightness.setBrightnessAsync(1);
          setLit(true);
        }
      } catch {}
    })();
    // Leaving the app with the card open must not leave the screen at full brightness.
    const sub = AppState.addEventListener('change', (st) => {
      if (Platform.OS === 'web' || restore == null) return;
      if (st === 'active') Brightness.setBrightnessAsync(1).catch(() => {});
      else Brightness.setBrightnessAsync(restore).catch(() => {});
    });
    return () => {
      live = false;
      sub.remove();
      deactivateKeepAwake('card').catch(() => {});
      if (restore != null) Brightness.setBrightnessAsync(restore).catch(() => {});
    };
  }, []);

  const inForce = daysFromToday(policy.effective) <= 0 && daysFromToday(policy.expires) >= 0;
  const vin = policy.vehicle?.vin.replace(/(.{4})/g, '$1 ').trim();

  return (
    <View testID="card-screen" style={{ flex: 1, backgroundColor: DARK }}>
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={{ flexGrow: 1, paddingTop: insets.top + 12, paddingHorizontal: 14, paddingBottom: 20, gap: 14, maxWidth: 620, width: '100%', alignSelf: 'center' }}>
        <View testID="the-card" style={{ backgroundColor: PAPER, borderRadius: 22, padding: 20, gap: 14, borderWidth: 3, borderColor: '#F2B84B' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Mark size={46} tone="pine" />
            <View ref={headRef} style={{ flex: 1 }} accessible accessibilityRole="header" {...(Platform.OS === 'web' ? ({ 'aria-level': 1, tabIndex: -1 } as any) : {})} accessibilityLabel={`${company.name}. ${which === 'auto' ? 'Proof of car insurance, Minnesota' : which === 'boat' ? 'Proof of boat insurance' : 'Proof of home insurance'}`}>
              <T color={INK} style={{ fontFamily: fonts.display, fontSize: 22, lineHeight: 26 }}>
                {company.name}
              </T>
              <T v="smallBold" color={SOFT} style={{ fontSize: 14.5, lineHeight: 19 }}>
                {which === 'auto' ? 'Proof of insurance · Minnesota' : which === 'boat' ? 'Proof of boat insurance' : 'Proof of home insurance'}
              </T>
            </View>
          </View>
          <View style={{ height: 2, backgroundColor: INK }} />

          <Row zoom={zoom} label="Insured" value={`${customer.firstName} ${customer.lastName}`} />
          <Row zoom={zoom} label="Policy number" value={policy.number} big mono spoken={policy.number.split('').join(' ')} />
          <View style={{ gap: 4 }}>
            <Row zoom={zoom} label="Valid" value={`${dateNumeric(policy.effective)} to ${dateNumeric(policy.expires)}`} spoken={`from ${dateNumeric(policy.effective)} to ${dateNumeric(policy.expires)}`} />
            <View testID="in-force" accessible accessibilityLabel={inForce ? 'In force today' : 'Not in force today'} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start', backgroundColor: inForce ? '#16382B' : '#A93B22', borderRadius: 999, paddingHorizontal: 14, paddingVertical: 6 }}>
              <Icon name={inForce ? 'check' : 'alert'} size={20} color="#FFFDF6" strokeWidth={3} />
              <T v="smallBold" color="#FFFDF6" style={{ fontSize: 16 * zoom, lineHeight: 22 * zoom }}>
                {inForce ? 'In force today' : 'Not in force today'}
              </T>
            </View>
          </View>

          {policy.vehicle ? (
            <>
              <Row zoom={zoom} label="Vehicle" value={`${policy.vehicle.year} ${policy.vehicle.make} ${policy.vehicle.model}, ${policy.vehicle.color.toLowerCase()}`} />
              <Row zoom={zoom} label={`Plate (${policy.vehicle.plateState})`} value={policy.vehicle.plate} big mono spoken={policy.vehicle.plate.split('').join(' ')} />
              <Row zoom={zoom} label="VIN" value={vin ?? ''} mono spoken={policy.vehicle.vin.split('').join(' ')} />
            </>
          ) : policy.vessel ? (
            <>
              <Row zoom={zoom} label="Boat" value={`${policy.vessel.year} ${policy.vessel.make} ${policy.vessel.model}, “${policy.vessel.name}”`} />
              <Row zoom={zoom} label="Registration" value={policy.vessel.registration} big mono />
              <Row zoom={zoom} label="Hull number" value={policy.vessel.hullId} mono />
              <Row zoom={zoom} label="Motor" value={policy.vessel.motor} />
            </>
          ) : (
            <Row zoom={zoom} label="Property" value={`${customer.address.line1}, ${customer.address.city}, ${customer.address.state} ${customer.address.zip}`} />
          )}

          <View style={{ height: 2, backgroundColor: INK }} />
          <View accessible accessibilityLabel={`Company code ${company.companyCode}. Claims, day and night: ${company.claimsPhone}`}>
            <T color={INK} style={{ fontSize: 16 * zoom, lineHeight: 22 * zoom }}>
              Company code {company.companyCode} · {company.officeAddress}
            </T>
            <T color={INK} style={{ fontFamily: fonts.bold, fontSize: 17 * zoom, lineHeight: 23 * zoom }}>
              Claims, day and night: {company.claimsPhone}
            </T>
          </View>
        </View>

        <T v="small" color="#C9D3C8" center testID="card-note">
          {Platform.OS === 'web'
            ? 'Saved on this device. Works with no signal. A browser can’t turn the brightness up, so the card is drawn as bright as it goes.'
            : lit
              ? 'Saved on this phone. Works with no signal. The screen is turned up and will stay on while this card is open.'
              : 'Saved on this phone. Works with no signal. The screen will stay on while this card is open.'}
        </T>

        <View style={{ flexDirection: 'row', gap: 10 }} accessibilityRole="radiogroup" accessibilityLabel="Which card">
          {(['auto', 'boat', 'home'] as PolicyId[]).map((id) => {
            const p = account.policies.find((x) => x.id === id);
            if (!p) return null;
            const on = which === id;
            return (
              <Press
                key={id}
                testID={`card-${id}`}
                role="radio"
                checked={on}
                onPress={() => setWhich(id)}
                label={`${p.label} card`}
                style={{ flex: 1, minHeight: 60, borderRadius: 16, borderWidth: 2, borderColor: on ? '#F2B84B' : '#4A5A51', backgroundColor: on ? '#F2B84B' : 'transparent', alignItems: 'center', justifyContent: 'center', paddingVertical: 8, gap: 2 }}
              >
                <Icon name={POLICY_ICON[id]} size={24} color={on ? INK : '#F6F0E3'} />
                <T v="smallBold" color={on ? INK : '#F6F0E3'}>
                  {p.label}
                </T>
              </Press>
            );
          })}
        </View>
      </ScrollView>
      <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: 14, paddingTop: 10, paddingBottom: Math.max(insets.bottom, 14) + 4, backgroundColor: DARK, borderTopWidth: 1.5, borderTopColor: '#22332B', maxWidth: 620, width: '100%', alignSelf: 'center' }}>
        <Press
          testID="card-zoom"
          onPress={() => setZoom(zoom > 1 ? 1 : 1.3)}
          label={zoom > 1 ? 'Make the print normal size' : 'Make the print larger'}
          style={{ flex: 1, minHeight: 62, borderRadius: 22, borderWidth: 2, borderColor: '#8FA398', alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 10, paddingHorizontal: 12 }}
        >
          {tight ? null : (
            <View style={{ flexShrink: 0 }}>
              <Icon name={zoom > 1 ? 'minus' : 'plus'} size={24} color="#F6F0E3" strokeWidth={2.4} />
            </View>
          )}
          <T v="button" color="#F6F0E3" style={{ flexShrink: 1 }}>
            {tight ? (zoom > 1 ? 'Smaller' : 'Larger') : zoom > 1 ? 'Smaller print' : 'Larger print'}
          </T>
        </Press>
        <Press testID="card-done" onPress={() => goBack('/')} label="Done. Close the card." style={{ flex: 1, minHeight: 62, borderRadius: 22, backgroundColor: '#F6F0E3', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 }}>
          <T v="button" color={INK}>
            Done
          </T>
        </Press>
      </View>
    </View>
  );
}
