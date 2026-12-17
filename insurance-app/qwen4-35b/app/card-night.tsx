import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useStore } from '@/lib/store';
import { C, F, fmtDate } from '@/lib/theme';
import { LogoMark } from '@/components/Logo';

export default function CardNightScreen() {
  const { fs, data } = useStore();
  const { customer, policies, company } = data;

  const rows = [policies.home, policies.auto, policies.boat];

  return (
    <View style={{ flex: 1, backgroundColor: C.night }}>
      <StatusBar style="light" />
      <ScrollView
        contentContainerStyle={{
          padding: 24,
          paddingTop: 56,
          paddingBottom: 48,
          minHeight: '100%',
          justifyContent: 'space-between',
        }}
      >
        <View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <LogoMark size={fs(40)} ring={C.cream} tree={C.cream} wave={C.marigold} />
            <View>
              <Text style={{ fontFamily: F.display, fontWeight: '700', fontSize: fs(19), color: C.cream }}>
                {company.legal}
              </Text>
              <Text style={{ fontSize: fs(12), letterSpacing: 1.6, color: C.marigold, fontWeight: '800', marginTop: 2 }}>
                INSURANCE CARD · VALID TODAY
              </Text>
            </View>
          </View>

          <Text
            accessibilityRole="header"
            style={{
              fontFamily: F.display,
              fontWeight: '700',
              fontSize: fs(34),
              color: C.cream,
              marginTop: 26,
              lineHeight: fs(40),
            }}
          >
            {customer.name}
          </Text>
          <Text style={{ fontSize: fs(15), color: 'rgba(244,238,223,0.72)', marginTop: 4 }}>
            Member since {customer.memberSince} · {customer.address}
          </Text>

          <View style={{ marginTop: 26, gap: 18 }}>
            {rows.map((p) => (
              <View key={p.id}>
                <Text style={{ fontSize: fs(13), letterSpacing: 1.4, color: C.marigold, fontWeight: '800' }}>
                  {p.type.toUpperCase()} POLICY
                </Text>
                <Text
                  style={{
                    fontSize: fs(26),
                    fontWeight: '800',
                    color: C.cream,
                    fontFamily: F.body,
                    marginTop: 2,
                    letterSpacing: 0.5,
                  }}
                >
                  {p.id}
                </Text>
                <Text style={{ fontSize: fs(14.5), color: 'rgba(244,238,223,0.72)', marginTop: 2 }}>
                  {p.subject} · active {fmtDate(p.effective as string)} – {fmtDate(p.expires as string)}
                </Text>
              </View>
            ))}
          </View>

          <View
            style={{
              marginTop: 30,
              backgroundColor: C.nightCard,
              borderRadius: 18,
              borderWidth: 1.5,
              borderColor: 'rgba(244,238,223,0.25)',
              padding: 18,
            }}
          >
            <Text style={{ fontSize: fs(14), color: 'rgba(244,238,223,0.72)' }}>
              In an emergency, call 911 first. Then Harbor &amp; Pine, any hour:
            </Text>
            <Text
              style={{
                fontFamily: F.display,
                fontWeight: '700',
                fontSize: fs(30),
                color: C.marigold,
                marginTop: 6,
              }}
            >
              {company.emergency}
            </Text>
          </View>

          <Text style={{ fontSize: fs(13), color: 'rgba(244,238,223,0.5)', marginTop: 18, lineHeight: fs(19) }}>
            This screen is at maximum contrast for reading in the dark. Your phone's brightness is
            yours to raise — the card needs no signal and no network.
          </Text>
        </View>

        <Pressable
          nativeID="film-night-done"
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Done — close the night card"
          style={({ pressed }) => ({
            marginTop: 30,
            minHeight: 56,
            borderRadius: 999,
            borderWidth: 2,
            borderColor: 'rgba(244,238,223,0.5)',
            alignItems: 'center',
            justifyContent: 'center',
            opacity: pressed ? 0.7 : 1,
          })}
        >
          <Text style={{ fontSize: fs(18), fontWeight: '800', color: C.cream }}>Done</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}