import React, { useMemo, useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { C, CATEGORY, CATEGORY_ORDER, F } from '@/theme';
import { PAD, Screen } from '@/components/Screen';
import { PageHeader, IconTile } from '@/components/CaseBits';
import { DoodleModal, DrawingPreview, pickEvidencePhoto } from '@/components/EvidencePad';
import { Avatar } from '@/components/Avatar';
import { Icon } from '@/components/Icon';
import { Button, Card, Divider, Field, Pill, Press, T } from '@/components/ui';
import { useCourt } from '@/state/store';
import {
  CRIMES,
  CRIME_BY_ID,
  FRIENDS,
  FRIEND_IDS,
  personFirst,
} from '@/lib/cast';
import type { CrimeCategory, EvidenceItem, FriendId } from '@/lib/types';
import { uid } from '@/lib/engine';
import { haptic } from '@/lib/haptics';
import { playSfx } from '@/lib/sfx';

type Filter = 'all' | CrimeCategory;

function FormSection({
  step,
  title,
  hint,
  children,
}: {
  step: number;
  title: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <View style={{ marginBottom: 24 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
        <View
          style={{
            width: 27,
            height: 27,
            borderRadius: 14,
            backgroundColor: C.ink,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text style={{ fontFamily: F.display, fontSize: 14, color: C.butter, lineHeight: 18 }}>{step}</Text>
        </View>
        <Text style={[T.serif, { fontSize: 21, lineHeight: 25, flex: 1 }]}>{title}</Text>
      </View>
      {hint ? <Text style={[T.small, { marginTop: 5, marginLeft: 36, fontSize: 12.5 }]}>{hint}</Text> : null}
      <View style={{ marginTop: 12 }}>{children}</View>
    </View>
  );
}

export default function FileScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ accused?: string }>();
  const { state, fileCase } = useCourt();
  const preAccused = FRIEND_IDS.find((id) => id === params.accused) ?? null;
  const [accusedId, setAccusedId] = useState<FriendId | null>(preAccused);
  const [crimeId, setCrimeId] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>('all');
  const [facts, setFacts] = useState('');
  const [factsDirty, setFactsDirty] = useState(false);
  const [evidence, setEvidence] = useState<EvidenceItem[]>([]);
  const [doodleOpen, setDoodleOpen] = useState(false);

  const crime = crimeId ? CRIME_BY_ID[crimeId] : null;
  const filtered = useMemo(
    () => (filter === 'all' ? CRIMES : CRIMES.filter((c) => c.category === filter)),
    [filter]
  );
  const formNo = String(state.nextCaseNo).padStart(4, '0');
  const ready = !!accusedId && !!crime && facts.trim().length >= 8;

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  const chooseCrime = (id: string) => {
    const next = CRIME_BY_ID[id];
    setCrimeId(id);
    if (!factsDirty || !facts.trim()) {
      setFacts(next.facts);
      setFactsDirty(false);
    }
  };

  const addDoodle = (paths: EvidenceItem['paths']) => {
    if (!paths || !paths.length) return;
    setEvidence((prev) => [
      ...prev,
      { id: uid('evd'), kind: 'drawing', paths, addedAt: Date.now() },
    ]);
  };

  const addPhoto = async () => {
    playSfx('tap');
    const uri = await pickEvidencePhoto();
    if (!uri) return;
    playSfx('page');
    haptic('success');
    setEvidence((prev) => [
      ...prev,
      { id: uid('evd'), kind: 'photo', dataUri: uri, addedAt: Date.now() },
    ]);
  };

  const removeEvidence = (id: string) => {
    playSfx('tap');
    haptic('light');
    setEvidence((prev) => prev.filter((e) => e.id !== id));
  };

  const submit = () => {
    if (!ready || !accusedId || !crime) return;
    playSfx('stamp');
    haptic('heavy');
    const id = fileCase({
      crimeId: crime.id,
      accusedId,
      facts: facts.trim(),
      evidence,
    });
    router.replace(`/case/${id}`);
  };

  const footer = (
    <View style={styles.footer}>
      <View style={{ flex: 1, marginRight: 12 }}>
        <Text style={[T.monoSmall, { color: C.tomatoDark, marginBottom: 2 }]}>CASE NO. {formNo}</Text>
        <Text style={[T.bodyBold, { fontSize: 13.5, color: C.ink }]} numberOfLines={1}>
          {accusedId && crime
            ? `You v. ${personFirst(accusedId)} · ${crime.charge}`
            : !accusedId
              ? 'Pick who you’re suing'
              : 'Pick the charge'}
        </Text>
        <Text style={[T.small, { fontSize: 11, color: C.inkSoft, marginTop: 1 }]} numberOfLines={1}>
          {ready ? 'Ready to file. The court is listening.' : 'Filing is binding. No take-backs.'}
        </Text>
      </View>
      <Button
        label="File the charges"
        variant="primary"
        size="md"
        icon="gavel"
        fullWidth={false}
        disabled={!ready}
        onPress={submit}
        sfx={null}
        testID="file-submit"
        style={{ minWidth: 176 }}
      />
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: C.paper }}>
      <Screen scroll footer={footer} contentStyle={{ paddingHorizontal: PAD }} testID="file-screen">
        <PageHeader
          kicker={`FORM NO. ${formNo}-A · PLAINTIFF: YOU`}
          title="File a case"
          onBack={goBack}
          backTestID="file-back"
        />

        <Text style={[T.quote, { fontSize: 14.5, lineHeight: 21, color: C.inkSoft, marginBottom: 20 }]}>
          Petty is the point. Keep it playful, keep it true, and remember: you’ll have to see these people at brunch.
        </Text>

        <FormSection step={1} title="Who are you suing?" hint="Choose a friend. Choose wisely. They all have lawyers.">
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', paddingTop: 4 }}>
            {FRIEND_IDS.map((id) => {
              const f = FRIENDS[id];
              const selected = accusedId === id;
              return (
                <Press
                  key={id}
                  testID={`file-accused-${id}`}
                  accessibilityLabel={`Sue ${f.name}`}
                  sfx="tap"
                  hapticKind="selection"
                  onPress={() => setAccusedId(id)}
                  style={{ width: '24%', alignItems: 'center', marginBottom: 12 }}
                >
                  <View
                    style={[
                      {
                        padding: 3,
                        borderRadius: 36,
                        borderWidth: 2.5,
                        borderColor: selected ? C.tomato : 'transparent',
                        backgroundColor: selected ? C.tomatoTint : 'transparent',
                      },
                    ]}
                  >
                    <Avatar id={id} size={56} border />
                    {selected ? (
                      <View style={styles.checkBadge}>
                        <Icon name="check" size={11} color={C.paperLight} strokeWidth={3} />
                      </View>
                    ) : null}
                  </View>
                  <Text
                    style={[
                      T.bodyBold,
                      { fontSize: 13, marginTop: 5, color: selected ? C.ink : C.ink },
                    ]}
                    numberOfLines={1}
                  >
                    {f.shortName}
                  </Text>
                  <Text style={[T.monoSmall, { fontSize: 7.5, letterSpacing: 0.7, color: selected ? C.tomatoDark : C.inkSoft, textAlign: 'center' }]} numberOfLines={1}>
                    {f.role}
                  </Text>
                </Press>
              );
            })}
          </View>
        </FormSection>

        <FormSection step={2} title="What did they do?" hint="Pick the charge that fits the crime. Twenty seconds of pettiness, max.">
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 7, paddingRight: 8, paddingVertical: 2 }}
            style={{ marginHorizontal: -PAD, paddingLeft: PAD, marginBottom: 12 }}
          >
            {(['all', ...CATEGORY_ORDER] as Filter[]).map((key) => {
              const active = filter === key;
              const label = key === 'all' ? 'All charges' : CATEGORY[key].label;
              return (
                <Press
                  key={key}
                  testID={`file-cat-${key}`}
                  sfx="tap"
                  hapticKind="selection"
                  onPress={() => setFilter(key)}
                  style={{
                    paddingHorizontal: 12,
                    height: 34,
                    borderRadius: 17,
                    borderWidth: 1.8,
                    borderColor: C.ink,
                    backgroundColor: active ? C.ink : C.card,
                    justifyContent: 'center',
                  }}
                >
                  <Text
                    style={{
                      fontFamily: F.monoBold,
                      fontSize: 9.5,
                      letterSpacing: 0.9,
                      textTransform: 'uppercase',
                      color: active ? C.butter : C.ink,
                    }}
                  >
                    {label}
                  </Text>
                </Press>
              );
            })}
          </ScrollView>

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}>
            {filtered.map((c) => {
              const selected = crimeId === c.id;
              const cat = CATEGORY[c.category];
              return (
                <Press
                  key={c.id}
                  testID={`file-crime-${c.id}`}
                  accessibilityLabel={c.charge}
                  sfx="tap"
                  hapticKind="selection"
                  onPress={() => chooseCrime(c.id)}
                  style={{ width: '48.6%', marginBottom: 10 }}
                >
                  <Card
                    tone={selected ? C.butterTint : C.card}
                    offset={3}
                    radius={16}
                    borderWidth={2}
                  >
                    <View style={{ padding: 11, minHeight: 124 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                        <IconTile name={c.icon} bg={selected ? C.butter : cat.tint} size={34} iconSize={19} />
                        <View
                          style={{
                            width: 20,
                            height: 20,
                            borderRadius: 10,
                            borderWidth: 1.8,
                            borderColor: C.ink,
                            backgroundColor: selected ? C.tomato : C.paperLight,
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          {selected ? <Icon name="check" size={11} color={C.paperLight} strokeWidth={3} /> : null}
                        </View>
                      </View>
                      <Text style={[T.serif, { fontSize: 15, lineHeight: 19, marginTop: 9 }]} numberOfLines={2}>
                        {c.charge}
                      </Text>
                      <Text style={[T.monoSmall, { fontSize: 8, marginTop: 5, color: C.inkSoft }]} numberOfLines={1}>
                        {cat.short} · § {c.statute.split('§')[1]?.split('—')[0]?.trim() ?? ''}
                      </Text>
                    </View>
                  </Card>
                </Press>
              );
            })}
          </View>
        </FormSection>

        <FormSection
          step={3}
          title="What happened?"
          hint={crime ? crime.evidenceLine : 'Pick a charge above and we’ll draft it for you. Edit it to make it yours.'}
        >
          <Field
            testID="file-facts-input"
            value={facts}
            onChangeText={(t) => {
              setFacts(t);
              setFactsDirty(true);
            }}
            placeholder={crime ? 'Tell the court what happened…' : 'Choose a charge first…'}
            multiline
            maxLength={240}
            inputStyle={{ minHeight: 92 }}
          />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}>
            <Text style={[T.small, { fontSize: 11.5, color: C.inkSoft }]}>First person. Be honest-ish.</Text>
            <Text style={[T.monoSmall, { color: facts.trim().length >= 8 ? C.inkSoft : C.inkFaint }]}>
              {facts.trim().length}/240
            </Text>
          </View>
        </FormSection>

        <FormSection
          step={4}
          title="Evidence locker"
          hint={
            crime
              ? crime.doodleIdea
              : 'Optional. A doodle or a photo goes a long way with this jury.'
          }
        >
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Press
              testID="file-add-doodle"
              accessibilityLabel="Add a doodle"
              sfx="tap"
              hapticKind="light"
              onPress={() => setDoodleOpen(true)}
              style={{ flex: 1 }}
            >
              <View style={styles.evidenceBtn}>
                <IconTile name="pen" bg={C.butterTint} size={36} iconSize={19} />
                <View style={{ marginLeft: 9, flex: 1 }}>
                  <Text style={[T.bodyBold, { fontSize: 13 }]}>Add doodle</Text>
                  <Text style={[T.small, { fontSize: 11, lineHeight: 14 }]}>Draw the scene</Text>
                </View>
              </View>
            </Press>
            <Press
              testID="file-add-photo"
              accessibilityLabel="Add a photo"
              sfx="tap"
              hapticKind="light"
              onPress={addPhoto}
              style={{ flex: 1 }}
            >
              <View style={styles.evidenceBtn}>
                <IconTile name="camera" bg={C.skyTint} size={36} iconSize={19} />
                <View style={{ marginLeft: 9, flex: 1 }}>
                  <Text style={[T.bodyBold, { fontSize: 13 }]}>Add photo</Text>
                  <Text style={[T.small, { fontSize: 11, lineHeight: 14 }]}>Receipts welcome</Text>
                </View>
              </View>
            </Press>
          </View>

          {evidence.length > 0 ? (
            <View style={{ marginTop: 12 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                <Pill label={`${evidence.length} exhibit${evidence.length === 1 ? '' : 's'} attached`} bg={C.sageTint} color={C.sageDeep} icon="check" />
                <Text style={[T.small, { fontSize: 11.5 }]}>The jury loves a visual.</Text>
              </View>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 10, paddingRight: 8, paddingVertical: 4 }}
                style={{ marginHorizontal: -4, paddingLeft: 4 }}
              >
                {evidence.map((e, i) => (
                  <View key={e.id} style={{ width: 92 }}>
                    <View style={styles.thumb}>
                      {e.kind === 'drawing' ? (
                        <View style={{ flex: 1, padding: 4 }}>
                          <DrawingPreview paths={e.paths ?? []} />
                        </View>
                      ) : (
                        <Image source={{ uri: e.dataUri }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
                      )}
                    </View>
                    <View style={[styles.removeBtn, { top: -7, right: -7 }]}>
                      <Press
                        testID={`file-remove-evidence-${i}`}
                        accessibilityLabel="Remove exhibit"
                        sfx="tap"
                        hapticKind="light"
                        onPress={() => removeEvidence(e.id)}
                        style={{
                          width: 24,
                          height: 24,
                          borderRadius: 12,
                          backgroundColor: C.ink,
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Icon name="close" size={12} color={C.paperLight} strokeWidth={2.8} />
                      </Press>
                    </View>
                    <Text style={[T.monoSmall, { fontSize: 8, marginTop: 5, textAlign: 'center' }]}>
                      EXHIBIT {String.fromCharCode(65 + i)}
                    </Text>
                  </View>
                ))}
              </ScrollView>
            </View>
          ) : null}
        </FormSection>

        <View style={{ alignItems: 'center', paddingTop: 2, paddingBottom: 8 }}>
          <Divider style={{ alignSelf: 'stretch', marginBottom: 12 }} />
          <Text style={[T.small, { fontSize: 11.5, textAlign: 'center', color: C.inkSoft }]}>
            By filing, you swear the facts are true-ish and the pettiness is intentional.
          </Text>
        </View>
      </Screen>

      <DoodleModal
        visible={doodleOpen}
        onClose={() => setDoodleOpen(false)}
        onAdd={addDoodle}
        idea={crime?.doodleIdea ?? 'Draw the scene of the crime.'}
        title="Exhibit A · Doodle"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  checkBadge: {
    position: 'absolute',
    right: -1,
    bottom: -1,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: C.tomato,
    borderWidth: 1.8,
    borderColor: C.paper,
    alignItems: 'center',
    justifyContent: 'center',
  },
  evidenceBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.paperLight,
    borderWidth: 2,
    borderColor: C.ink,
    borderRadius: 16,
    padding: 9,
    borderStyle: 'dashed',
  },
  thumb: {
    width: 92,
    height: 78,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: C.ink,
    backgroundColor: '#FFFDF8',
    overflow: 'hidden',
  },
  removeBtn: {
    position: 'absolute',
    zIndex: 3,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.paperLight,
    borderTopWidth: 2.5,
    borderTopColor: C.ink,
    paddingHorizontal: PAD,
    paddingTop: 11,
    paddingBottom: 11,
    shadowColor: C.ink,
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.12,
    shadowRadius: 0,
    elevation: 12,
  },
});
