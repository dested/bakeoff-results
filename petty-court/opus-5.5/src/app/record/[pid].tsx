import type { HostRef, ScrollRef } from '@/film/targets';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { registerTarget } from '@/film/targets';
import { Pressable, ScrollView, TextInput, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CrimeIcon } from '@/art/CrimeIcon';
import { Icon } from '@/art/Icons';
import { YOU_LOOK_COUNTS } from '@/art/Face';
import { sfx } from '@/audio/sfx';
import { CRIMES } from '@/data/crimes';
import { PEOPLE } from '@/data/people';
import { nameMid, nameVerb, summarize, tidyReason } from '@/engine/record';
import { bookingNo, caseNo, nameOf } from '@/engine/text';
import type { CrimeCategory, PersonId } from '@/engine/types';
import { chargeTitle, crimeOf } from '@/engine/world';
import { mutate, resetWorld, useWorld } from '@/store/store';
import { FaceOf } from '@/ui/CaseBits';
import { haptic } from '@/ui/feedback';
import { IconBtn } from '@/ui/IconBtn';
import { Btn, Card, Press, Rise, SectionLabel, Stamp, Txt } from '@/ui/kit';
import { Mugshot } from '@/ui/Mugshot';
import { C } from '@/ui/theme';

const CAT_LABEL: Record<CrimeCategory, string> = {
  food: 'Food crimes',
  late: 'Lateness',
  borrow: 'Borrowing',
  chat: 'Group chat',
  home: 'Household',
  spoiler: 'Spoilers',
  social: 'Social',
  misc: 'Misc.',
};

export default function RapSheet() {
  const { pid } = useLocalSearchParams<{ pid: string }>();
  const id = (pid ?? 'you') as PersonId;
  const w = useWorld();
  const insets = useSafeAreaInsets();
  const { width: winW } = useWindowDimensions();
  const W = Math.min(winW, 520);
  const s = summarize(w, id);
  const p = PEOPLE[id];
  const [confirmReset, setConfirmReset] = useState(false);
  const scrollRef = useRef<ScrollRef>(null);
  useEffect(() => registerTarget('rap-scroll', { ref: { current: null }, scrollTo: (y) => scrollRef.current?.scrollTo({ y, animated: true }) }), []);
  if (!p) return null;
  const catMax = Math.max(1, ...Object.values(s.categoryCounts).map((x) => x ?? 0));

  return (
    <View style={{ flex: 1, backgroundColor: C.paper, paddingTop: insets.top }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 8 }}>
        <IconBtn name="back" filmId="rap-back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/record'))} />
        <Txt v="display" size={20} style={{ flex: 1 }}>
          Rap sheet
        </Txt>
        <IconBtn name="share" filmId="rap-share" onPress={() => router.push(`/share/rec-${id}`)} />
      </View>
      <ScrollView ref={scrollRef} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 40 }}>
        <Rise>
          <View style={{ flexDirection: 'row', gap: 14, alignItems: 'flex-start' }}>
            <Pressable
              disabled={id !== 'you'}
              onPress={() => {
                mutate((wd) => {
                  const L = wd.youLook;
                  const keys = ['hair', 'skin', 'hairColor', 'extra'] as const;
                  const k = keys[Math.floor(Math.random() * keys.length)];
                  // a new object, so every memoised face notices
                  wd.youLook = { ...L, [k]: (L[k] + 1) % (YOU_LOOK_COUNTS[k] || 1) };
                });
                sfx('boing');
                haptic('light');
              }}>
              <Mugshot id={id} size={W * 0.44} name={nameOf(id)} mood={s.convicted > s.acquitted ? 'smug' : 'neutral'} no={bookingNo(id)} tint={p.color + '30'} />
              {id === 'you' ? (
                <Txt v="bold" size={11} color={C.ink3} center style={{ marginTop: 4 }}>
                  tap to change your face
                </Txt>
              ) : null}
            </Pressable>
            <View style={{ flex: 1 }}>
              <Txt v="black" size={26} lh={28}>
                {nameOf(id)}
              </Txt>
              <Txt v="bold" size={13} color={C.ink2}>
                {p.tag}
              </Txt>
              <View style={{ marginTop: 10, backgroundColor: C.ink, paddingHorizontal: 10, paddingVertical: 8, borderRadius: 10, transform: [{ rotate: '-1.5deg' }] }}>
                <Txt v="type" size={10.5} color={C.mustard}>
                  KNOWN AS
                </Txt>
                <Txt v="display" size={20} color={C.paper} lh={23}>
                  {s.title}
                </Txt>
              </View>
              <Txt v="ui" size={13.5} color={C.ink2} style={{ marginTop: 8 }}>
                {s.titleNote}
              </Txt>
            </View>
          </View>
        </Rise>

        {id === 'you' ? (
          <Card style={{ marginTop: 16 }} pad={10}>
            <Txt v="type" size={11} color={C.ink2}>
              NAME ON THE RECORD
            </Txt>
            <TextInput
              value={w.youName === 'You' ? '' : w.youName}
              placeholder="You"
              placeholderTextColor={C.ink3}
              maxLength={16}
              onChangeText={(t) =>
                mutate((wd) => {
                  wd.youName = t.trim() ? t.slice(0, 16) : 'You';
                })
              }
              style={{ fontFamily: 'BricolageGrotesque_800ExtraBold', fontSize: 20, color: C.ink, paddingVertical: 4 }}
            />
          </Card>
        ) : (
          <Txt v="type" size={15} lh={21} style={{ marginTop: 16 }}>
            {p.bio}
          </Txt>
        )}

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 16 }}>
          <Stat label="Convicted" value={s.convicted} color={C.red} W={W} />
          <Stat label="Acquitted" value={s.acquitted} color={C.green} W={W} />
          <Stat label="Cases filed" value={s.filed} color={C.mustard} W={W} />
          <Stat label="Won" value={s.won} color={C.card} W={W} />
          <Stat label="Served" value={s.served} color={C.card} W={W} />
          <Stat label="Outstanding" value={s.outstanding} color={s.outstanding ? C.pink : C.card} W={W} />
        </View>

        <SectionLabel>In court</SectionLabel>
        <Card>
          <Txt v="display" size={19}>
            {s.style}
          </Txt>
          <Txt v="ui" size={14} color={C.ink2}>
            {s.styleNote}
          </Txt>
          {s.juryDuty > 0 ? (
            <View style={{ marginTop: 12 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Txt v="black" size={12} upper spacing={1}>
                  On a jury, votes guilty
                </Txt>
                <Txt v="black" size={12}>
                  {s.guiltRate}%
                </Txt>
              </View>
              <View style={{ height: 16, borderRadius: 8, borderWidth: 2, borderColor: C.ink, marginTop: 4, overflow: 'hidden', backgroundColor: C.green }}>
                <View style={{ width: `${s.guiltRate}%`, height: '100%', backgroundColor: C.red, borderRightWidth: s.guiltRate > 0 && s.guiltRate < 100 ? 2 : 0, borderColor: C.ink }} />
              </View>
              <Txt v="ui" size={12} color={C.ink3} style={{ marginTop: 4 }}>
                {s.juryDuty === 1 ? '1 jury served' : `${s.juryDuty} juries served`}
              </Txt>
            </View>
          ) : null}
          {s.appeals > 0 ? (
            <Txt v="bold" size={13} style={{ marginTop: 8 }}>
              Appeals: {s.appeals} · won {s.appealsWon}
              {s.contempt ? ` · ${s.contempt} contempt of court` : ''}
            </Txt>
          ) : null}
        </Card>

        {Object.keys(s.categoryCounts).length > 0 ? (
          <>
            <SectionLabel>Known for</SectionLabel>
            <Card>
              {(Object.entries(s.categoryCounts) as [CrimeCategory, number][])
                .sort((a, b) => b[1] - a[1])
                .map(([k, v]) => {
                  const icon = CRIMES.find((c) => c.category === k)?.icon ?? 'gavel';
                  return (
                    <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 4 }}>
                      <CrimeIcon name={icon} size={28} />
                      <Txt v="bold" size={14} style={{ width: 92 }}>
                        {CAT_LABEL[k]}
                      </Txt>
                      <View style={{ flex: 1, height: 14, borderRadius: 7, backgroundColor: C.paper2, overflow: 'hidden', borderWidth: 2, borderColor: C.ink }}>
                        <View style={{ width: `${(v / catMax) * 100}%`, height: '100%', backgroundColor: C.red }} />
                      </View>
                      <Txt v="black" size={14} style={{ width: 22, textAlign: 'right' }}>
                        {v}
                      </Txt>
                    </View>
                  );
                })}
            </Card>
          </>
        ) : null}

        {(s.beefOut.length > 0 || s.beefIn.length > 0) && <SectionLabel>Beef</SectionLabel>}
        {s.beefOut.map((b) => (
          <BeefRow key={'o' + b.to} a={id} b={b.to} level={b.level} reason={b.reason} dir="out" />
        ))}
        {s.beefIn.map((b) => (
          <BeefRow key={'i' + b.from} a={b.from} b={id} level={b.level} reason={b.reason} dir="in" />
        ))}

        {s.judgeNote ? (
          <View style={{ marginTop: 20, flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
            <Txt v="display" size={40} color={C.ink3} lh={40}>
              “
            </Txt>
            <View style={{ flex: 1 }}>
              <Txt v="type" size={16} lh={22}>
                {s.judgeNote}
              </Txt>
              <Txt v="black" size={12} color={C.ink2} style={{ marginTop: 4 }}>
                — Judge Roo, for the record
              </Txt>
            </View>
          </View>
        ) : null}

        <Btn
          label={id === 'you' ? 'Share your record' : `Share ${nameOf(id)}'s record`}
          sub="a mugshot for the group chat"
          icon={<Icon name="share" size={20} color={C.ink} />}
          color={C.mustard}
          full
          style={{ marginTop: 20 }}
          onPress={() => router.push(`/share/rec-${id}`)}
        />

        <SectionLabel>Case history</SectionLabel>
        {s.cases.length === 0 ? (
          <Txt v="ui" size={14} color={C.ink3}>
            A clean record. Suspicious.
          </Txt>
        ) : null}
        {s.cases.slice(0, 30).map((c) => {
          const other = c.plaintiff === id ? c.defendant : c.plaintiff;
          const role = c.plaintiff === id ? 'sued' : 'sued by';
          return (
            <Press key={c.id} onPress={() => router.push(`/case/${c.id}`)} shadow={3} style={{ marginBottom: 8 }} faceStyle={{ padding: 10, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <CrimeIcon name={crimeOf(c).icon} size={34} />
              <View style={{ flex: 1 }}>
                <Txt v="black" size={14} numberOfLines={1}>
                  {role} {nameMid(other)} · {caseNo(c.no)}
                </Txt>
                <Txt v="ui" size={12.5} color={C.ink2} numberOfLines={1}>
                  {c.nickname ? c.nickname + ' · ' : ''}
                  {chargeTitle(c)}
                </Txt>
              </View>
              {c.verdictSeen && c.verdict ? (
                <Stamp text={c.verdict === 'guilty' ? 'Guilty' : 'Free'} color={c.verdict === 'guilty' ? C.red : C.green} size={12} rotate={-6} />
              ) : (
                <Txt v="black" size={11} color={C.ink3} upper>
                  {c.status === 'dismissed' ? 'recess' : 'pending'}
                </Txt>
              )}
            </Press>
          );
        })}

        {id === 'you' ? (
          <View style={{ marginTop: 26, alignItems: 'center' }}>
            {!confirmReset ? (
              <Pressable onPress={() => setConfirmReset(true)}>
                <Txt v="bold" size={13} color={C.ink3}>
                  Start over with a clean record
                </Txt>
              </Pressable>
            ) : (
              <Btn
                label="Wipe everything. Fresh start."
                size="sm"
                color={C.red}
                textColor={C.white}
                onPress={() => {
                  resetWorld();
                  router.replace('/');
                }}
              />
            )}
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

function Stat({ label, value, color, W }: { label: string; value: number; color: string; W: number }) {
  const w = (W - 32 - 20) / 3;
  return (
    <View style={{ width: w }}>
      <Card color={color} pad={8} shadow={3} radius={14}>
        <Txt v="display" size={28} lh={32} color={color === C.red || color === C.green ? C.white : C.ink}>
          {value}
        </Txt>
        <Txt v="black" size={10.5} upper spacing={0.8} color={color === C.red || color === C.green ? C.white : C.ink2}>
          {label}
        </Txt>
      </Card>
    </View>
  );
}

function BeefRow({ a, b, level, reason, dir }: { a: PersonId; b: PersonId; level: number; reason: string; dir: 'in' | 'out' }) {
  return (
    <Card style={{ marginBottom: 8 }} pad={10} shadow={3}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <FaceOf id={a} size={36} mood="angry" />
        <Txt v="black" size={13} color={C.red}>
          →
        </Txt>
        <FaceOf id={b} size={36} mood="neutral" />
        <View style={{ flex: 1, marginLeft: 4 }}>
          <Txt v="black" size={13}>
            {dir === 'out' ? `Holds a grudge against ${nameMid(b)}` : `${nameVerb(a, 'holds', 'hold')} a grudge`}
          </Txt>
          <View style={{ flexDirection: 'row', gap: 2, marginTop: 3 }}>
            {Array.from({ length: 10 }, (_, i) => (
              <View key={i} style={{ width: 9, height: 6, borderRadius: 2, backgroundColor: i < Math.round(level) ? C.red : C.paper3 }} />
            ))}
          </View>
        </View>
      </View>
      {reason ? (
        <Txt v="type" size={13} color={C.ink2} style={{ marginTop: 6 }}>
          {tidyReason(reason)}
        </Txt>
      ) : null}
    </Card>
  );
}
