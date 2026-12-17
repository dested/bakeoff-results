import React, { useMemo } from 'react';
import { Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { C, CATEGORY } from '@/theme';
import { PAD, Screen } from '@/components/Screen';
import { SealMark } from '@/components/Brand';
import { Avatar } from '@/components/Avatar';
import { Icon } from '@/components/Icon';
import {
  Button,
  Card,
  Divider,
  FadeUp,
  Meter,
  Pill,
  Press,
  SectionHeading,
  Stamp,
  T,
} from '@/components/ui';
import {
  GrudgePill,
  IconTile,
  PageHeader,
  RecordVerdictPill,
} from '@/components/CaseBits';
import { useCourt } from '@/state/store';
import {
  formatShortDate,
  grudgeFor,
  grudgeTier,
  recordsFor,
} from '@/lib/engine';
import {
  FRIENDS,
  FRIEND_IDS,
  USER_BASE,
  personBg,
  personFirst,
  personName,
  personRole,
} from '@/lib/cast';
import type { FriendId, PersonId } from '@/lib/types';

const HEAT_COLOR: Record<string, string> = {
  cool: C.sage,
  warm: C.butter,
  hot: C.coral,
  hotter: C.tomato,
  boiling: C.ink,
};

function isPersonId(v: string): v is PersonId {
  return v === 'you' || (FRIEND_IDS as string[]).includes(v);
}

export default function RecordDetailScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const raw = Array.isArray(params.id) ? params.id[0] : params.id;
  const id = raw && isPersonId(raw) ? raw : null;
  const { state, film } = useCourt();

  const records = useMemo(() => (id ? recordsFor(state, id) : []), [state, id]);

  if (!id) {
    return (
      <Screen contentStyle={{ paddingHorizontal: PAD }} testID="record-detail-screen">
        <PageHeader
          kicker="PUBLIC RECORD"
          title="File not found"
          onBack={() => (router.canGoBack() ? router.back() : router.replace('/record'))}
          backTestID="record-detail-back"
        />
        <Card tone={C.card} offset={4} style={{ marginTop: 16 }}>
          <View style={{ padding: 20, alignItems: 'center' }}>
            <Text style={[T.serif, { fontSize: 20 }]}>That person isn’t in our records.</Text>
            <Text style={[T.small, { textAlign: 'center', marginTop: 4, marginBottom: 14 }]}>
              Either they’re innocent, or they lawyered up.
            </Text>
            <Button
              label="Back to the Record"
              variant="primary"
              icon="folder"
              onPress={() => router.replace('/record')}
              testID="record-detail-home"
            />
          </View>
        </Card>
      </Screen>
    );
  }

  const isYou = id === 'you';
  const friend = isYou ? null : FRIENDS[id as FriendId];
  const base = isYou ? USER_BASE : friend!;
  const fullName = isYou ? 'You' : personName(id);
  const first = isYou ? 'You' : personFirst(id);
  const role = isYou ? USER_BASE.role : personRole(id);
  const alias = isYou ? USER_BASE.alias : friend!.alias;
  const quote = isYou ? USER_BASE.quote : friend!.quote;
  const courtSays = isYou ? USER_BASE.courtSays : friend!.courtSays;
  const bg = personBg(id);
  const grudge = isYou ? null : grudgeFor(state, id as FriendId);
  const tier = grudge ? grudgeTier(grudge.heat) : null;
  const guiltyCount = records.filter((r) => r.verdict === 'guilty').length;
  const clearedCount = records.filter((r) => r.verdict === 'cleared').length;
  const pendingCount = records.filter((r) => r.verdict === 'pending').length;
  const fileNo = isYou ? 'YOU' : String(FRIEND_IDS.indexOf(id as FriendId) + 2).padStart(3, '0');

  const youFeuds = !isYou
    ? FRIEND_IDS.filter((fid) => FRIENDS[fid].grudges.some((l) => (l.withId as string) === 'you')).map((fid) => ({
        id: fid,
        heat: grudgeFor(state, fid).heat,
      }))
    : [];

  return (
    <Screen contentStyle={{ paddingHorizontal: PAD }} testID="record-detail-screen">
      <PageHeader
        kicker={`RAP SHEET · FILE NO. ${fileNo}`}
        title={`${isYou ? 'Your' : `${first}’s`} record`}
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/record'))}
        backTestID="record-detail-back"
        right={
          <Press
            testID="record-detail-avatar"
            sfx="tap"
            accessibilityLabel={fullName}
            onPress={() => undefined}
            style={{ width: 44, height: 44 }}
          >
            <Avatar id={id} size={42} border />
          </Press>
        }
      />

      <FadeUp>
        <Card tone={C.card} offset={5} radius={24} style={{ marginTop: 10 }}>
          <View style={{ borderRadius: 22, overflow: 'hidden' }}>
            <View style={{ backgroundColor: bg, height: 74, borderBottomWidth: 2, borderColor: C.ink }}>
              <View
                style={{
                  position: 'absolute',
                  top: 12,
                  right: 12,
                  backgroundColor: C.paperLight,
                  borderWidth: 1.8,
                  borderColor: C.ink,
                  borderRadius: 8,
                  paddingHorizontal: 7,
                  paddingVertical: 3,
                  transform: [{ rotate: '3deg' }],
                }}
              >
                <Text style={[T.monoBold, { fontSize: 9 }]}>FILE NO. {fileNo}</Text>
              </View>
              <View style={{ position: 'absolute', left: 14, top: 14, flexDirection: 'row', gap: 5 }}>
                {[C.butter, C.tomato, C.lilac].map((col) => (
                  <View key={col} style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: col, borderWidth: 1.2, borderColor: C.ink }} />
                ))}
              </View>
            </View>
            <View style={{ paddingHorizontal: 16, paddingBottom: 16 }}>
              <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginTop: -34 }}>
                <Avatar id={id} size={82} border />
                <View style={{ flex: 1, paddingTop: 42, paddingBottom: 2 }}>
                  <Text style={[T.display, { fontSize: 27, lineHeight: 30 }]} numberOfLines={1}>
                    {fullName}
                  </Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 5, flexWrap: 'wrap' }}>
                    <Pill label={alias} bg={C.butter} color={C.ink} />
                  </View>
                </View>
              </View>
              {role.toUpperCase() !== alias.toUpperCase() ? (
                <Text style={[T.monoSmall, { color: C.inkSoft, marginTop: 10 }]}>{role.toUpperCase()}</Text>
              ) : null}
              <Text style={[T.small, { fontSize: 13, lineHeight: 19, color: C.inkSoft, marginTop: 8 }]}>{base.bio}</Text>

              <View
                style={{
                  backgroundColor: C.paper,
                  borderWidth: 1.6,
                  borderColor: C.ink,
                  borderRadius: 14,
                  paddingHorizontal: 12,
                  paddingVertical: 10,
                  marginTop: 12,
                }}
              >
                <Text style={[T.quote, { fontSize: 15, lineHeight: 21.5, color: C.ink }]}>“{quote}”</Text>
              </View>

              {grudge && tier ? (
                <View style={{ marginTop: 14 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 7 }}>
                    <Text style={[T.monoBold, { color: C.inkSoft }]}>GRUDGE LEVEL · {grudge.heat}/100</Text>
                    <GrudgePill heat={grudge.heat} />
                  </View>
                  <Meter progress={grudge.heat / 100} color={HEAT_COLOR[tier.key]} height={11} />
                  <Text style={[T.small, { fontSize: 12.5, lineHeight: 18, color: C.inkSoft, marginTop: 7 }]}>
                    {grudge.note}
                  </Text>
                </View>
              ) : (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
                  <Pill label={`${guiltyCount} GUILTY`} bg={C.tomatoTint} color={C.tomatoDark} />
                  <Pill label={`${clearedCount} CLEARED`} bg={C.sageTint} color={C.sageDeep} />
                  {pendingCount > 0 ? <Pill label={`${pendingCount} PENDING`} bg={C.butterTint} color={C.ink} /> : null}
                </View>
              )}
            </View>
          </View>
        </Card>
      </FadeUp>

      {!isYou && friend ? (
        <FadeUp delay={60} style={{ marginTop: 24 }}>
          <SectionHeading
            kicker="BEEF LEDGER"
            title="Open feuds"
            right={<Pill label={`${friend.grudges.length} on file`} bg={C.tomatoTint} color={C.tomatoDark} />}
          />
          <Text style={[T.small, { marginTop: 6, marginBottom: 12, color: C.inkSoft }]}>
            {first} keeps receipts. These are the relationships currently under review.
          </Text>
          {friend.grudges.length === 0 ? (
            <Card tone={C.card} offset={3}>
              <View style={{ padding: 14 }}>
                <Text style={[T.small, { color: C.inkSoft }]}>
                  {first} claims to have no feuds. The court has questions.
                </Text>
              </View>
            </Card>
          ) : (
            friend.grudges.map((l, i) => {
              const otherName = (l.withId as string) === 'you' ? 'You' : personFirst(l.withId);
              return (
                <Press
                  key={`${l.withId}-${i}`}
                  testID={`feud-${l.withId}`}
                  sfx="tap"
                  hapticKind="light"
                  onPress={() => router.push(`/record/${l.withId}`)}
                  style={{ marginBottom: 10 }}
                >
                  <Card tone={C.card} offset={3} radius={18}>
                    <View style={{ padding: 12 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                          <Avatar id={id} size={34} border />
                          <View style={{ marginLeft: -10 }}>
                            <Avatar id={l.withId} size={34} border />
                          </View>
                        </View>
                        <Text style={[T.bodyBold, { fontSize: 13.5, flex: 1 }]} numberOfLines={1}>
                          {first} vs. {otherName}
                        </Text>
                        <Icon name="chevronRight" size={16} color={C.inkSoft} strokeWidth={2.2} />
                      </View>
                      <Text style={[T.body, { fontSize: 13, lineHeight: 19, color: C.ink, marginTop: 8 }]}>{l.text}</Text>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 }}>
                        <Pill label={l.status} bg={C.butterTint} color={C.ink} />
                      </View>
                    </View>
                  </Card>
                </Press>
              );
            })
          )}

          {youFeuds.length > 0 ? (
            <View style={{ marginTop: 8 }}>
              <Text style={[T.monoBold, { color: C.inkSoft, marginBottom: 8 }]}>WHO’S MAD AT {first.toUpperCase()}</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 }}>
                {youFeuds.map((f) => (
                  <Press
                    key={f.id}
                    testID={`incoming-feud-${f.id}`}
                    sfx="tap"
                    onPress={() => router.push(`/record/${f.id}`)}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}
                  >
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 6,
                        backgroundColor: C.card,
                        borderWidth: 1.6,
                        borderColor: C.ink,
                        borderRadius: 999,
                        paddingLeft: 3,
                        paddingRight: 9,
                        paddingVertical: 3,
                      }}
                    >
                      <Avatar id={f.id} size={24} />
                      <Text style={[T.bodyBold, { fontSize: 12 }]}>{personFirst(f.id)}</Text>
                      <Text style={[T.monoSmall, { color: C.tomatoDark }]}>{f.heat}°</Text>
                    </View>
                  </Press>
                ))}
              </View>
            </View>
          ) : null}
        </FadeUp>
      ) : null}

      <FadeUp delay={100} style={{ marginTop: isYou ? 20 : 24 }}>
        <SectionHeading kicker="FROM THE BENCH" title="The court’s read" />
        <Card tone={C.butterTint} offset={4} radius={20} style={{ marginTop: 12 }}>
          <View style={{ padding: 15 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 }}>
              <SealMark size={30} color={C.ink} accent={C.tomato} />
              <Text style={[T.monoBold, { color: C.tomatoDark }]}>
                THE HONOURABLE JUDGE PIGEON, PRESIDING
              </Text>
            </View>
            <Text style={[T.quote, { fontSize: 15, lineHeight: 22, color: C.ink }]}>
              {courtSays}
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12 }}>
              <Text style={[T.monoSmall, { color: C.inkSoft }]}>ENTERED INTO THE PERMANENT RECORD</Text>
              <Stamp label="So noted" color={C.inkSoft} fontSize={11} rotate="-3deg" borderWidth={1.8} />
            </View>
          </View>
        </Card>
      </FadeUp>

      <FadeUp delay={140} style={{ marginTop: 26 }}>
        <SectionHeading
          kicker="RAP SHEET"
          title={isYou ? 'Your priors' : `${first}’s priors`}
          right={<Pill label={`${records.length} entries`} bg={C.card} />}
        />
        <Text style={[T.small, { marginTop: 6, marginBottom: 12, color: C.inkSoft }]}>
          {isYou
            ? 'Everything the court remembers about you. It remembers a lot.'
            : `Everything the court remembers about ${first}. It remembers a lot.`}
        </Text>
        {records.length === 0 ? (
          <Card tone={C.card} offset={3}>
            <View style={{ padding: 16, alignItems: 'center' }}>
              <Text style={[T.serif, { fontSize: 18 }]}>A clean record. Suspicious.</Text>
              <Text style={[T.small, { textAlign: 'center', marginTop: 3 }]}>
                Nobody’s this innocent by accident.
              </Text>
            </View>
          </Card>
        ) : (
          records.map((r, i) => {
            const cat = CATEGORY[r.category];
            const inner = (
              <Card tone={C.card} offset={3} radius={18}>
                <View style={{ padding: 12 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
                    <IconTile name={r.icon} bg={cat.tint} size={40} />
                    <View style={{ flex: 1 }}>
                      <Text style={[T.bodyBold, { fontSize: 14, lineHeight: 19 }]}>{r.charge}</Text>
                      <Text style={[T.monoSmall, { color: C.inkSoft, marginTop: 3 }]}>
                        {cat.short} · {r.date}
                      </Text>
                    </View>
                    <RecordVerdictPill verdict={r.verdict} />
                  </View>
                  {r.sentence ? (
                    <View
                      style={{
                        backgroundColor: r.verdict === 'guilty' ? C.tomatoTint : C.paper,
                        borderWidth: 1.4,
                        borderColor: C.ink,
                        borderRadius: 11,
                        paddingHorizontal: 10,
                        paddingVertical: 8,
                        marginTop: 9,
                      }}
                    >
                      <Text style={[T.monoSmall, { color: C.tomatoDark, marginBottom: 2 }]}>SENTENCE</Text>
                      <Text style={[T.body, { fontSize: 12.5, lineHeight: 18, color: C.ink }]}>{r.sentence}</Text>
                    </View>
                  ) : null}
                  {r.note ? (
                    <Text style={[T.small, { fontSize: 12.5, lineHeight: 18, color: C.inkSoft, marginTop: r.sentence ? 7 : 8 }]}>
                      {r.note}
                    </Text>
                  ) : null}
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 9 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      {r.served && r.verdict === 'guilty' ? (
                        <Pill label="SERVED" bg={C.sageTint} color={C.sageDeep} icon="check" />
                      ) : null}
                      {r.statusLabel ? (
                        <Text style={[T.monoSmall, { color: C.inkFaint }]}>{r.statusLabel.toUpperCase()}</Text>
                      ) : null}
                    </View>
                    {r.caseId ? (
                      <Text style={[T.bodyBold, { fontSize: 12, color: C.tomatoDark }]}>View case →</Text>
                    ) : null}
                  </View>
                </View>
              </Card>
            );
            return (
              <FadeUp key={r.id} delay={40 + i * 30}>
                {r.caseId ? (
                  <Press
                    testID={`record-entry-${r.id}`}
                    accessibilityLabel={r.charge}
                    sfx="tap"
                    hapticKind="light"
                    onPress={() => router.push(`/case/${r.caseId}`)}
                    style={{ marginBottom: 11 }}
                  >
                    {inner}
                  </Press>
                ) : (
                  <View testID={`record-entry-${r.id}`} style={{ marginBottom: 11 }}>
                    {inner}
                  </View>
                )}
              </FadeUp>
            );
          })
        )}
      </FadeUp>

      {!isYou && friend ? (
        <FadeUp delay={180} style={{ marginTop: 14 }}>
          <Card tone={C.ink} shadowColor={C.tomato} offset={4} radius={20}>
            <View style={{ padding: 15 }}>
              <Text style={[T.monoBold, { color: C.butter }]}>SEEN SOMETHING?</Text>
              <Text style={[T.serif, { color: C.paperLight, fontSize: 19, lineHeight: 24, marginTop: 4 }]}>
                {first} looks guilty of something new.
              </Text>
              <Text style={[T.small, { color: '#C9BCA9', fontSize: 12.5, lineHeight: 18, marginTop: 4, marginBottom: 12 }]}>
                Don’t let it go. That’s how grudges are born.
              </Text>
              <Button
                label={`File against ${first}`}
                variant="butter"
                size="md"
                icon="gavel"
                onPress={() => router.push(`/file?accused=${id}`)}
                testID={`record-file-${id}`}
              />
            </View>
          </Card>
        </FadeUp>
      ) : (
        <FadeUp delay={180} style={{ marginTop: 14 }}>
          <Button
            label="Back to the Record"
            variant="secondary"
            size="md"
            icon="folder"
            onPress={() => router.replace('/record')}
            testID="record-detail-home"
          />
        </FadeUp>
      )}

      {film ? null : (
        <View style={{ alignItems: 'center', marginTop: 24, paddingBottom: 4 }}>
          <Text style={[T.monoSmall, { color: C.inkFaint, textAlign: 'center' }]}>
            THIS FILE IS A MATTER OF PUBLIC RECORD · UPDATED {formatShortDate(state.seededAt).toUpperCase()}
          </Text>
        </View>
      )}
    </Screen>
  );
}
