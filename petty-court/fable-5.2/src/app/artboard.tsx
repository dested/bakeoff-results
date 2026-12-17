// Art test board. Open /artboard (everything) or /artboard?s=avatars|big|you|judge|bailiff|icons|props|stickers|logo
import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { C } from '@/theme';
import type { CrimeCat, PersonId } from '@/content/types';
import {
  Avatar, Bailiff, Burst, CrimeSticker, GAVEL_PIVOT, GavelArt, Icon, ICON_NAMES, Judge, LogoMark, Placard, ScalesArt, SoundBlock, YOU_LOOKS,
} from '@/art';
import type { JudgePose, Mood } from '@/art';

const IDS: PersonId[] = ['dev', 'bea', 'marcus', 'priya', 'ollie', 'jo', 'kenji', 'wren', 'you'];
const MOODS: Mood[] = ['neutral', 'happy', 'smug', 'shocked', 'angry', 'guilty', 'sad', 'sus'];
const POSES: JudgePose[] = ['idle', 'stern', 'bang', 'shocked', 'pleased'];
const CATS: CrimeCat[] = ['food', 'late', 'borrowed', 'texting', 'spoilers', 'home', 'vibes', 'promises'];
const BG: Record<string, string> = { dev: C.yellow, bea: C.red, marcus: C.blue, priya: C.violet, ollie: C.green, jo: C.pink, kenji: C.orange, wren: '#B9A7E8', you: C.paper };

const Label = ({ children }: { children: React.ReactNode }) => (
  <Text style={{ fontSize: 11, color: C.muted, textAlign: 'center' }}>{children}</Text>
);
const H = ({ children }: { children: React.ReactNode }) => (
  <Text style={{ fontSize: 18, fontWeight: '800', color: C.ink, marginTop: 18, marginBottom: 8 }}>{children}</Text>
);

function Section({ id, show, children }: { id: string; show: string | undefined; children: React.ReactNode }) {
  if (show && show !== id) return null;
  return (
    <View nativeID={id} style={{ padding: 12, backgroundColor: C.paper, alignSelf: 'flex-start' }}>
      <H>{id}</H>
      {children}
    </View>
  );
}

export default function Artboard() {
  const p = useLocalSearchParams<{ s?: string; n?: string; dark?: string }>();
  const s = typeof p.s === 'string' ? p.s : undefined;
  const big = p.n ? Number(p.n) : 160;
  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.paper }} contentContainerStyle={{ paddingBottom: 60 }}>
      <Section id="avatars" show={s}>
        <View style={{ flexDirection: 'row' }}>
          <View style={{ width: 54 }} />
          {MOODS.map((m) => (
            <View key={m} style={{ width: 72 }}><Label>{m}</Label></View>
          ))}
        </View>
        {IDS.map((id) => (
          <View key={id} style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6 }}>
            <View style={{ width: 54 }}><Label>{id}</Label></View>
            {MOODS.map((m) => (
              <View key={m} style={{ width: 72, alignItems: 'center' }}>
                <Avatar id={id} size={64} mood={m} />
              </View>
            ))}
          </View>
        ))}
        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 10, flexWrap: 'wrap', width: 640 }}>
          {IDS.map((id) => (
            <View key={id} style={{ marginRight: 6 }}><Avatar id={id} size={36} /></View>
          ))}
          {IDS.map((id) => (
            <View key={id + 'g'} style={{ marginRight: 6 }}><Avatar id={id} size={36} mood="guilty" /></View>
          ))}
        </View>
      </Section>

      <Section id="big" show={s}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', width: big * 3 + 60 }}>
          {IDS.map((id) => (
            <View key={id} style={{ margin: 6, alignItems: 'center' }}>
              <Avatar id={id} size={big} />
              <Label>{id}</Label>
            </View>
          ))}
        </View>
      </Section>

      <Section id="moods" show={s}>
        {IDS.map((id) => (
          <View key={id} style={{ flexDirection: 'row', marginBottom: 6 }}>
            {MOODS.map((m) => (
              <View key={m} style={{ alignItems: 'center', marginRight: 6 }}>
                <Avatar id={id} size={120} mood={m} />
                <Label>{id} {m}</Label>
              </View>
            ))}
          </View>
        ))}
      </Section>

      <Section id="you" show={s}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', width: 3 * 172 }}>
          {Array.from({ length: YOU_LOOKS }, (_, i) => (
            <View key={i} style={{ margin: 6, alignItems: 'center' }}>
              <Avatar id="you" look={i} size={160} />
              <Label>look {i}</Label>
            </View>
          ))}
        </View>
        <View style={{ flexDirection: 'row', backgroundColor: C.ink, padding: 8, marginTop: 8 }}>
          {IDS.map((id) => (
            <View key={id} style={{ marginRight: 4 }}><Avatar id={id} size={56} bg={false} mood="happy" /></View>
          ))}
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', width: 640, marginTop: 8 }}>
          {MOODS.map((m) => (
            <View key={m} style={{ marginRight: 4 }}><Avatar id="you" look={MOODS.indexOf(m) % YOU_LOOKS} size={64} mood={m} /></View>
          ))}
        </View>
      </Section>

      <Section id="judge" show={s}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', width: 3 * 212 }}>
          {POSES.map((pose) => (
            <View key={pose} style={{ margin: 6, alignItems: 'center' }}>
              <Judge size={200} pose={pose} />
              <Label>{pose}</Label>
            </View>
          ))}
          <View style={{ margin: 6, alignItems: 'center', flexDirection: 'row' }}>
            {POSES.map((pose) => <Judge key={pose} size={56} pose={pose} />)}
          </View>
        </View>
      </Section>

      <Section id="bailiff" show={s}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end' }}>
          {(['idle', 'stern', 'happy'] as const).map((m) => (
            <View key={m} style={{ margin: 6, alignItems: 'center' }}>
              <Bailiff size={200} mood={m} />
              <Label>{m}</Label>
            </View>
          ))}
          <Bailiff size={56} />
        </View>
      </Section>

      <Section id="icons" show={s}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', width: 640 }}>
          {ICON_NAMES.map((n) => (
            <View key={n} style={{ width: 80, height: 64, alignItems: 'center' }}>
              <Icon name={n} size={28} />
              <Label>{n}</Label>
            </View>
          ))}
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', width: 640, backgroundColor: C.ink, padding: 8 }}>
          {ICON_NAMES.map((n) => (
            <View key={n} style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name={n} size={22} color={C.yellow} />
            </View>
          ))}
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', width: 640, marginTop: 8 }}>
          {ICON_NAMES.map((n) => (
            <View key={n} style={{ width: 64, height: 64, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name={n} size={52} />
            </View>
          ))}
        </View>
      </Section>

      <Section id="props" show={s}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', width: 660, alignItems: 'flex-end' }}>
          <View style={{ margin: 6, alignItems: 'center' }}>
            <View>
              <GavelArt size={200} />
              <View style={{ position: 'absolute', left: GAVEL_PIVOT.x * 200 - 5, top: GAVEL_PIVOT.y * 200 - 5, width: 10, height: 10, borderRadius: 5, backgroundColor: 'magenta' }} />
            </View>
            <Label>GavelArt (+pivot)</Label>
          </View>
          <View style={{ margin: 6, alignItems: 'center' }}><SoundBlock size={160} /><Label>SoundBlock</Label></View>
          <View style={{ margin: 6, alignItems: 'center' }}><GavelArt size={56} /><SoundBlock size={56} /></View>
          {[-1, -0.4, 0, 1].map((t) => (
            <View key={t} style={{ margin: 6, alignItems: 'center' }}><ScalesArt size={140} tilt={t} /><Label>tilt {t}</Label></View>
          ))}
          <View style={{ margin: 6, alignItems: 'center' }}><Burst size={160} color={C.red} /><Label>Burst</Label></View>
          <View style={{ margin: 6, alignItems: 'center' }}><Burst size={120} color={C.green} points={10} /><Label>Burst 10</Label></View>
          <View style={{ margin: 6, alignItems: 'center' }}><Burst size={60} color={C.yellow} points={16} /><Label>Burst 16</Label></View>
          <View style={{ margin: 6, alignItems: 'center' }}>
            <View style={{ width: 220, height: 180, alignItems: 'center', justifyContent: 'flex-end' }}>
              <View style={{ position: 'absolute', left: 0, top: 0 }}><Placard width={220} height={180} /></View>
              <View><Avatar id="dev" size={150} mood="guilty" bg={false} /></View>
            </View>
            <Label>Placard</Label>
          </View>
        </View>
      </Section>

      <Section id="stickers" show={s}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', width: 4 * 172 }}>
          {CATS.map((c) => (
            <View key={c} style={{ margin: 6, alignItems: 'center' }}>
              <CrimeSticker cat={c} size={160} />
              <Label>{c}</Label>
            </View>
          ))}
        </View>
        <View style={{ flexDirection: 'row' }}>
          {CATS.map((c) => <CrimeSticker key={c} cat={c} size={56} />)}
        </View>
      </Section>

      <Section id="logo" show={s}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end' }}>
          <View nativeID="logo-big"><LogoMark size={256} /></View>
          <View nativeID="logo-bleed" style={{ marginLeft: 12 }}><LogoMark size={256} bleed /></View>
          <View style={{ marginLeft: 12 }}><LogoMark size={120} /></View>
          <View style={{ marginLeft: 12 }}><LogoMark size={60} /></View>
          <View style={{ marginLeft: 12 }}><LogoMark size={32} /></View>
        </View>
      </Section>
    </ScrollView>
  );
}
