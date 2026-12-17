// A rap sheet: priors, grudges, and what it all says about a person.
import React, { useRef, useState } from 'react';
import { Platform, ScrollView, TextInput, View } from 'react-native';
import Animated, { FadeInDown, ZoomIn } from 'react-native-reanimated';
import { router, useLocalSearchParams } from 'expo-router';
import { C, F, OUTLINE } from '@/theme';
import { FRIEND_BY_ID } from '@/content/cast';
import { CAT_LABEL } from '@/content/crimes';
import type { FriendId, PersonId } from '@/content/types';
import { Avatar, Icon, LogoMark, YOU_LOOKS } from '@/art';
import { Face } from '@/ui/Face';
import { Btn, Card, Header, Pill, Press, Screen, Stamp, T } from '@/ui/kit';
import { useW, type ViewRef } from '@/ui/layout';
import { everyone, isFriend, removeGuest, caseTitle, docketNo, friendSuesYou, label } from '@/engine/sim';
import { grudgeWord, rapSheet, type RapSheet } from '@/engine/records';
import { S, changed, useCourt } from '@/engine/store';
import { isUnkindName } from '@/engine/filter';
import type { Case } from '@/engine/types';
import { shareView } from '@/share';
import { play } from '@/sound';
import { haptic } from '@/haptics';

const GRUDGE_TAILS = ['It has not been forgotten.', 'Noted. In ink.', 'This will come up again.', 'There is a list. This is on it.'];

function Tile({ n, text, color }: { n: number | string; text: string; color: string }) {
  return (
    <View style={{ flex: 1, backgroundColor: color, borderRadius: 16, borderWidth: OUTLINE, borderColor: C.ink, paddingVertical: 8, alignItems: 'center', boxShadow: `0px 3px 0px ${C.ink}` }}>
      <T v="display" size={26}>
        {n}
      </T>
      <T v="label" size={8.5} center numberOfLines={1} style={{ letterSpacing: 0.6 }}>
        {text}
      </T>
    </View>
  );
}

function Flames({ level }: { level: number }) {
  const n = Math.max(1, Math.min(5, Math.round(level)));
  return (
    <View style={{ flexDirection: 'row', gap: 2 }}>
      {[1, 2, 3, 4, 5].map((i) => (
        <View key={i} style={{ width: 13, height: 9, borderRadius: 3, borderWidth: 1.5, borderColor: C.ink, backgroundColor: i <= n ? (n >= 4 ? C.red : n >= 3 ? C.orange : C.yellow) : C.card }} />
      ))}
    </View>
  );
}

function Prior({ c, role }: { c: Case; role: 'accused' | 'filed' }) {
  const st = c.sentence?.status;
  const stamp =
    st === 'overturned' ? { t: 'OVERTURNED', col: C.green } : c.outcome === 'guilty' ? { t: 'GUILTY', col: C.red } : c.outcome === 'notGuilty' ? { t: 'NOT GUILTY', col: C.green } : c.outcome === 'settled' ? { t: 'SETTLED', col: C.blue } : { t: 'OPEN', col: C.violet };
  return (
    <Press onPress={() => router.push(`/case/${c.id}`)} sound="pop" scaleTo={0.98}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 9, borderBottomWidth: 2, borderColor: C.line }}>
        <Face id={role === 'accused' ? c.plaintiff : c.defendant} look={S.you.look} size={30} />
        <View style={{ flex: 1 }}>
          <T v="black" size={14.5} numberOfLines={1}>
            {c.charge}
          </T>
          <T v="type" size={11.5} color={C.muted} numberOfLines={1}>
            {docketNo(c)} · {caseTitle(c)}
            {c.sentence ? ` · ${c.sentence.title}${st === 'served' ? ' (served)' : st === 'owed' || st === 'proof' ? ' (OUTSTANDING)' : ''}` : ''}
          </T>
        </View>
        <Stamp text={stamp.t} color={stamp.col} size={stamp.t.length > 7 ? 8.5 : 10.5} rotate={-6} />
      </View>
    </Press>
  );
}

/** The part that gets shown round the table, and shared. */
const Mugshot = React.forwardRef<ViewRef, { r: RapSheet; W: number }>(function Mugshot({ r, W }, ref) {
  const id = r.id;
  const name = id === 'you' ? S.you.name.trim() || 'You' : label(id);
  const epithet = id === 'you' ? 'New in town' : isFriend(id) ? FRIEND_BY_ID[id].epithet : 'A real person, allegedly';
  const size = Math.min(150, W * 0.36);
  return (
    <View ref={ref} collapsable={false} style={{ backgroundColor: C.paper, padding: 4 }}>
      <View style={{ backgroundColor: C.card, borderRadius: 22, borderWidth: OUTLINE, borderColor: C.ink, overflow: 'hidden' }}>
        <View style={{ backgroundColor: C.ink, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 6 }}>
          <LogoMark size={22} />
          <T numberOfLines={1} style={{ fontFamily: F.display, fontSize: W < 400 ? 10.5 : 12.5, color: C.yellow, letterSpacing: 0.6, flex: 1 }}>TINY CLAIMS · RECORDS OFFICE</T>
          <T style={{ fontFamily: F.type, fontSize: 10, color: C.white }}>RAP SHEET</T>
        </View>
        <View style={{ flexDirection: 'row', padding: 12, gap: 12 }}>
          <View style={{ width: size + 16, backgroundColor: C.paper2, borderRadius: 14, borderWidth: 2.5, borderColor: C.ink, alignItems: 'center', paddingTop: 10, overflow: 'hidden' }}>
            {[0.14, 0.3, 0.46, 0.62].map((p) => (
              <View key={p} style={{ position: 'absolute', left: 0, right: 0, top: `${p * 100}%`, height: 2, backgroundColor: 'rgba(27,21,48,0.12)' }} />
            ))}
            <Face id={id} look={S.you.look} size={size} mood={r.owed ? 'guilty' : r.convictions >= 2 ? 'smug' : 'neutral'} />
            <View style={{ alignSelf: 'stretch', backgroundColor: C.ink, paddingVertical: 4, alignItems: 'center', marginTop: 8 }}>
              <T numberOfLines={1} style={{ fontFamily: F.type, fontSize: name.length > 9 ? 9 : 11, color: C.white, letterSpacing: name.length > 9 ? 0.3 : 1 }}>
                {name.toUpperCase()} · {String(r.convictions).padStart(2, '0')}-{String(r.accused).padStart(2, '0')}
              </T>
            </View>
          </View>
          <View style={{ flex: 1 }}>
            <T v="display" size={25} numberOfLines={1}>
              {name}
            </T>
            <T v="black" size={12} color={C.muted}>
              a.k.a. {epithet}
            </T>
            <View style={{ backgroundColor: C.yellow, borderRadius: 10, borderWidth: 2.5, borderColor: C.ink, paddingHorizontal: 8, paddingVertical: 4, marginTop: 8, alignSelf: 'flex-start', transform: [{ rotate: '-2deg' }] }}>
              <T v="label" size={8.5}>
                The court's diagnosis
              </T>
              <T v="title" size={r.title.length > 22 ? 14 : 16.5}>
                {r.title}
              </T>
            </View>
            <T v="type" size={12} style={{ marginTop: 8 }}>
              {r.diagnosis}
            </T>
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: 7, paddingHorizontal: 12, paddingBottom: 12 }}>
          <Tile n={r.convictions} text="Convictions" color="#FFD9D5" />
          <Tile n={r.acquittals} text="Got off" color="#CDF5E6" />
          <Tile n={r.filed} text="Cases filed" color="#E4DCFF" />
          <Tile n={r.owed} text="Owed" color={r.owed ? C.yellow : C.card} />
        </View>
        {r.topCat ? (
          <View style={{ paddingHorizontal: 12, paddingBottom: 10, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Icon name={r.topCat} size={16} color={C.ink} />
            <T v="small" size={12}>
              Specialises in: {CAT_LABEL[r.topCat]}. {r.served} sentence{r.served === 1 ? '' : 's'} served.
            </T>
          </View>
        ) : null}
        <View style={{ backgroundColor: '#D8F7EA', borderTopWidth: 2.5, borderColor: C.ink, padding: 10, flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <Icon name="heart" size={20} color={C.ink} />
          <View style={{ flex: 1 }}>
            <T v="label" size={8.5}>
              Character witness · by order of the court
            </T>
            <T v="bold" size={13}>
              {r.redeeming}
            </T>
          </View>
        </View>
      </View>
    </View>
  );
});

export default function RapSheetScreen() {
  useCourt();
  const W = useW();
  const { id: raw } = useLocalSearchParams<{ id: string }>();
  const id = (everyone().includes(raw as PersonId) ? raw : 'you') as PersonId;
  const r = rapSheet(id);
  const shot = useRef<ViewRef>(null);
  const [shared, setShared] = useState<string | null>(null);
  const [sure, setSure] = useState(false);
  const nv = r.votesG + r.votesN;
  const name = id === 'you' ? S.you.name.trim() || 'You' : label(id);

  return (
    <Screen>
      <Header kicker="Records Office" title={id === 'you' && !S.you.name.trim() ? 'Your rap sheet' : `${name}${name.endsWith('s') ? "'" : "'s"} rap sheet`} />
      <ScrollView testID="rap-scroll" automaticallyAdjustKeyboardInsets keyboardDismissMode="on-drag" contentContainerStyle={{ paddingHorizontal: 12, paddingBottom: 40 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <Animated.View entering={ZoomIn.springify().mass(1).stiffness(100).damping(14)}>
          <Mugshot ref={shot} r={r} W={W} />
        </Animated.View>

        <View style={{ paddingHorizontal: 4 }}>
          <View style={{ flexDirection: 'row', gap: 9, marginTop: 10 }}>
            <Btn
              label={shared === 'saved' ? 'Saved' : shared === 'shared' ? 'Sent' : id === 'you' ? 'Share rap sheet' : 'Share it'}
              icon={shared ? 'check' : 'share'}
              color={shared ? C.green : C.yellow}
              style={{ flex: 1 }}
              filmId="rap-share"
              onPress={async () => {
                const res = await shareView(shot, `rap-sheet-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`);
                setShared(res.how);
                if (res.ok) play('served');
              }}
            />
            {id !== 'you' ? <Btn label="Sue them" icon="gavel" color={C.red} textColor={C.white} style={{ flex: 1 }} onPress={() => router.push(`/file?who=${id}`)} /> : null}
          </View>

          {id === 'you' ? (
            <Card style={{ padding: 12, marginTop: 14 }} radius={18}>
              <T v="label" color={C.muted}>
                Your name on the paperwork (optional)
              </T>
              <View style={{ backgroundColor: C.paper, borderRadius: 12, borderWidth: 2.5, borderColor: C.ink, paddingHorizontal: 10, marginTop: 6 }}>
                <TextInput
                  value={S.you.name}
                  onChangeText={(t) => {
                    if (isUnkindName(t.replace(/\S+$/, ''))) return; // only finished words are judged
                    S.you.name = t.slice(0, 14);
                    changed();
                  }}
                  onBlur={() => {
                    if (isUnkindName(S.you.name)) {
                      S.you.name = '';
                      changed();
                    }
                  }}
                  autoCorrect={false}
                  autoCapitalize="words"
                  placeholder="You"
                  placeholderTextColor={C.muted}
                  maxLength={14}
                  allowFontScaling={false}
                  returnKeyType="done"
                  style={{ fontFamily: F.black, fontSize: 17, color: C.ink, paddingVertical: 9, ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null) }}
                />
              </View>
              <T v="label" color={C.muted} style={{ marginTop: 12, marginBottom: 6 }}>
                Your face
              </T>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                {Array.from({ length: YOU_LOOKS }, (_, i) => (
                  <Press key={i} sound="pop" hap="select" onPress={() => { S.you.look = i; changed(); }}>
                    <View style={{ borderRadius: 40, borderWidth: 3, borderColor: S.you.look === i ? C.red : 'transparent', padding: 1 }}>
                      <Face id="you" look={i} size={Math.min(48, (W - 80) / YOU_LOOKS - 8)} mood={S.you.look === i ? 'happy' : 'neutral'} />
                    </View>
                  </Press>
                ))}
              </View>
            </Card>
          ) : null}

          {id !== 'you' && !isFriend(id) ? (
            <Card style={{ padding: 12, marginTop: 14 }} radius={18} color="#F1ECFF">
              <T v="label" color={C.muted}>
                {name}'s off switch
              </T>
              <T v="body" size={13.5} style={{ marginTop: 2 }}>
                {name} is a real person, so {name} gets the last word. This removes them and every case that mentions them. No questions asked.
              </T>
              <Btn
                label={sure ? `Really remove ${name}? Tap again` : `Remove ${name} from the court`}
                icon="trash"
                size="sm"
                color={sure ? C.red : C.card}
                textColor={sure ? C.white : C.ink}
                style={{ marginTop: 10, alignSelf: 'flex-start' }}
                sound="pop"
                onPress={() => {
                  if (!sure) return setSure(true);
                  removeGuest(id);
                  router.replace('/records');
                }}
              />
            </Card>
          ) : null}

          {nv > 0 ? (
            <View style={{ marginTop: 16 }}>
              <T v="title" size={17}>
                On the jury
              </T>
              <View style={{ flexDirection: 'row', height: 30, borderRadius: 12, borderWidth: OUTLINE, borderColor: C.ink, overflow: 'hidden', marginTop: 6 }}>
                {r.votesG > 0 ? (
                  <View style={{ flex: r.votesG, backgroundColor: C.red, alignItems: 'center', justifyContent: 'center' }}>
                    <T v="black" size={12} color={C.white}>
                      {r.votesG} guilty
                    </T>
                  </View>
                ) : null}
                {r.votesN > 0 ? (
                  <View style={{ flex: r.votesN, backgroundColor: C.green, alignItems: 'center', justifyContent: 'center' }}>
                    <T v="black" size={12}>
                      {r.votesN} not
                    </T>
                  </View>
                ) : null}
              </View>
              {r.juror ? (
                <T v="type" size={12.5} style={{ marginTop: 6 }}>
                  {r.juror.title}. {r.juror.diagnosis}
                </T>
              ) : null}
            </View>
          ) : null}

          {r.grudges.length ? (
            <View style={{ marginTop: 16 }}>
              <T v="title" size={17}>
                Holds a grudge against
              </T>
              {r.grudges.map((g, i) => (
                <Animated.View key={g.about} entering={FadeInDown.delay(i * 50)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8 }}>
                  <Face id={g.about} look={S.you.look} size={36} mood="sus" />
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <T v="black" size={14.5}>
                        {label(g.about)}
                      </T>
                      <Flames level={g.level} />
                      <T v="small" size={11.5} color={C.muted}>
                        {grudgeWord(g.level)}
                      </T>
                    </View>
                    <T v="type" size={12} color={C.muted}>
                      {g.why ? `${label(g.about)} ${g.why}. ${GRUDGE_TAILS[i % GRUDGE_TAILS.length]}` : 'Reasons predate this court. Nobody will say.'}
                    </T>
                  </View>
                </Animated.View>
              ))}
            </View>
          ) : null}

          {r.heldBy.length ? (
            <View style={{ marginTop: 16 }}>
              <T v="title" size={17}>
                Is not forgiven by
              </T>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
                {r.heldBy.map((g) => (
                  <View key={g.holder} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.card, borderRadius: 999, borderWidth: 2.5, borderColor: C.ink, paddingRight: 10, padding: 3 }}>
                    <Face id={g.holder} look={S.you.look} size={28} mood="angry" />
                    <T v="black" size={13}>
                      {label(g.holder)}
                    </T>
                    <Flames level={g.level} />
                  </View>
                ))}
              </View>
            </View>
          ) : null}

          <View style={{ marginTop: 16 }}>
            <T v="title" size={17}>
              Priors
            </T>
            {r.priors.length ? r.priors.slice(0, 8).map((c) => <Prior key={c.id} c={c} role="accused" />) : (
              <T v="type" size={13} color={C.muted} style={{ marginTop: 6 }}>
                Nothing. Clean. Suspiciously clean.
              </T>
            )}
          </View>
          {r.filedCases.length ? (
            <View style={{ marginTop: 16 }}>
              <T v="title" size={17}>
                Cases they brought
              </T>
              {r.filedCases.slice(0, 6).map((c) => (
                <Prior key={c.id} c={c} role="filed" />
              ))}
            </View>
          ) : null}
        </View>
      </ScrollView>
    </Screen>
  );
}
