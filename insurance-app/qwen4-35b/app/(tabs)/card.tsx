import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import { router } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useStore } from '@/lib/store';
import { C, F, T, fmtDate } from '@/lib/theme';
import { Banner, Btn, Card, SectionLabel } from '@/components/ui';
import { LogoMark } from '@/components/Logo';

export default function CardScreen() {
  const { fs, data, online } = useStore();
  const { customer, policies, company } = data;

  const rows = [
    { p: policies.home, icon: 'home' as const },
    { p: policies.auto, icon: 'car' as const },
    { p: policies.boat, icon: 'sail-boat' as const },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: C.paper }}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 48 }}>
        <Text accessibilityRole="header" style={[T.h1(fs)]}>
          Insurance card
        </Text>
        <Text style={[T.small(fs), { marginTop: 4 }]}>
          One tap from anywhere. It lives on your phone — no signal needed.
        </Text>

        {!online ? (
          <View style={{ marginTop: 14 }}>
            <Banner
              tone="moss"
              icon="wifi-off"
              title="No signal — card still works"
              body="This card is saved on your phone. Show it to anyone, anywhere."
            />
          </View>
        ) : null}

        <Card
          style={{
            marginTop: 16,
            backgroundColor: C.card,
            borderWidth: 2,
            borderColor: C.pine,
            padding: fs(20),
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <LogoMark size={fs(34)} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={{ fontFamily: F.display, fontWeight: '700', fontSize: fs(17), color: C.pine }}>
                {company.legal}
              </Text>
              <Text style={{ fontSize: fs(11.5), letterSpacing: 1.6, color: C.inkFaint, fontWeight: '700', marginTop: 1 }}>
                INSURANCE CARD · CEDAR LAKE
              </Text>
            </View>
          </View>

          <View style={{ height: 1.5, backgroundColor: C.line, marginVertical: 14 }} />

          <Text style={{ fontFamily: F.display, fontWeight: '700', fontSize: fs(26), color: C.ink }}>
            {customer.name}
          </Text>
          <Text style={[T.small(fs), { marginTop: 2 }]}>
            Member since {customer.memberSince} · {customer.address}
          </Text>

          <View style={{ marginTop: 16, gap: 12 }}>
            {rows.map(({ p, icon }) => (
              <View key={p.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <View
                  style={{
                    width: fs(40),
                    height: fs(40),
                    borderRadius: 20,
                    backgroundColor: C.pineSoft,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <MaterialCommunityIcons name={icon} size={fs(21)} color={C.pine} />
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={{ fontSize: fs(12), letterSpacing: 1.1, color: C.inkFaint, fontWeight: '800' }}>
                    {p.type.toUpperCase()} POLICY
                  </Text>
                  <Text style={{ fontSize: fs(17), fontWeight: '800', color: C.ink, fontFamily: F.body }}>
                    {p.id}
                  </Text>
                  <Text style={[T.small(fs), { marginTop: 1 }]}>
                    {fmtDate(p.effective as string)} – {fmtDate(p.expires as string)} · {p.subject}
                  </Text>
                </View>
              </View>
            ))}
          </View>

          <View style={{ height: 1.5, backgroundColor: C.line, marginVertical: 14 }} />

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <MaterialCommunityIcons name="phone" size={fs(16)} color={C.amber} />
            <Text style={[T.small(fs), { flex: 1 }]}>
              Emergency? Call 911 first, then us: {company.emergency}
            </Text>
          </View>
        </Card>

        <View style={{ marginTop: 18, gap: 10 }}>
          <Btn
            label="Show in the dark"
            icon="weather-night"
            kind="accent"
            size="lg"
            full
            nativeID="film-show-dark"
            onPress={() => router.push('/card-night')}
          />
          <Text style={[T.small(fs), { textAlign: 'center' }]}>
            Max-contrast, big-type card for an officer to read at night.
          </Text>
        </View>

        <View style={{ marginTop: 24 }}>
          <SectionLabel>What this card proves</SectionLabel>
          <Card>
            <Text style={[T.body(fs)]}>
              All three policies are active today. If you're pulled over, in an accident, or at the
              marina office, this card plus a photo ID is all you need.
            </Text>
          </Card>
        </View>
      </ScrollView>
    </View>
  );
}