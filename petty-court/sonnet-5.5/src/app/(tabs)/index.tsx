import { useRouter } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { Icon } from '@/art/icons';
import { Judge } from '@/art/Judge';
import { Wordmark } from '@/art/Logo';
import { Stamp } from '@/art/Stamp';
import { CONTENT } from '@/content';
import { fill } from '@/content/fill';
import { CAST } from '@/data/cast';
import { Rng } from '@/engine/rng';
import { nameOf } from '@/engine/world';
import type { CaseRec, FeedItem, SentenceRec } from '@/store/model';
import { actions, getState, useStore } from '@/store/store';
import { C, R } from '@/theme';
import { Btn } from '@/ui/Btn';
import { Card } from '@/ui/Card';
import { CaseRow } from '@/ui/CaseRow';
import { Person } from '@/ui/Person';
import { EvidenceCard } from '@/ui/Evidence';
import { Screen } from '@/ui/Screen';
import { ServeSheet } from '@/ui/ServeSheet';
import { T } from '@/ui/T';
import { Tap } from '@/ui/Tap';
import { dueLabel } from '../case/[id]';

function Section({ title, count, children, hint }: { title: string; count?: number; children: React.ReactNode; hint?: string }) {
  return (
    <View style={{ marginTop: 18 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8, paddingHorizontal: 16 }}>
        <T f="display" size={17} color={C.gold} ls={0.6}>
          {title}
        </T>
        {count ? (
          <View style={{ backgroundColor: C.red, borderRadius: 11, borderWidth: 2, borderColor: C.ink, minWidth: 22, height: 22, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 }}>
            <T f="uiHeavy" size={12} color={C.white} lh={14}>
              {count}
            </T>
          </View>
        ) : null}
        {hint ? (
          <T f="ui" size={12} color={C.mute2} style={{ flex: 1, textAlign: 'right' }}>
            {hint}
          </T>
        ) : null}
      </View>
      {children}
    </View>
  );
}

function Ticker() {
  const feed = useStore((s) => s.feed);
  const [i, setI] = useState(0);
  const lines = useMemo(() => {
    const s = getState();
    const infos = feed.filter((f) => f.kind === 'info' || f.kind === 'verdict').slice(0, 4);
    const rng = new Rng('ticker' + feed.length);
    const generic = Array.from({ length: 4 }).map(() => {
      const a = rng.pick(Object.keys(CAST)) as keyof typeof CAST;
      const b = rng.pick((Object.keys(CAST) as (keyof typeof CAST)[]).filter((x) => x !== a));
      return { who: a as string, text: fill(rng.pick(CONTENT.TICKER), { who: CAST[a].name, D: CAST[b].name, thing: rng.pick(CONTENT.CRIMES).thing }) };
    });
    return [...infos.map((f) => ({ who: (f.who ?? 'dev') as string, text: f.text })), ...generic];
  }, [feed.length]);
  useEffect(() => {
    const t = setInterval(() => setI((n) => n + 1), 4600);
    return () => clearInterval(t);
  }, []);
  const cur = lines[i % lines.length];
  if (!cur) return null;
  return (
    <View style={{ marginHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.plum2, borderRadius: 14, borderWidth: 2.5, borderColor: C.plum3, paddingHorizontal: 10, paddingVertical: 6 }}>
      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: C.green }} />
      <Person id={cur.who as any} size={30} mood="sus" />
      <T f="type" size={13} color={C.paper} lh={16} style={{ flex: 1 }} numberOfLines={2}>
        {cur.text}
      </T>
    </View>
  );
}

function ServedCard({ c, onOpen }: { c: CaseRec; onOpen: () => void }) {
  const s = getState();
  return (
    <Card tilt={-0.8} style={{ marginHorizontal: 16, marginBottom: 12, padding: 0, overflow: 'visible' }} pad={0}>
      <View style={{ padding: 14, paddingBottom: 10 }}>
        <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
          <Person id={c.plaintiff} size={64} mood="smug" />
          <View style={{ flex: 1 }}>
            <T f="display" size={13} color={C.red2} ls={0.5}>
              SUMMONS · {nameOf(s, c.plaintiff).toUpperCase()} v. {nameOf(s, 'you').toUpperCase()}
            </T>
            <T f="type" size={18} color={C.ink} lh={22} style={{ marginTop: 2 }}>
              "{c.chargeText}"
            </T>
          </View>
        </View>
        {c.fromGrudge ? (
          <T f="marker" size={13} color={C.plum3} style={{ marginTop: 6 }}>
            (it is, allegedly, about {c.fromGrudge})
          </T>
        ) : null}
      </View>
      <View style={{ borderTopWidth: 3, borderColor: C.ink, padding: 10, flexDirection: 'row', gap: 10, backgroundColor: C.paper2, borderBottomLeftRadius: 13, borderBottomRightRadius: 13 }}>
        <Btn label="Face the court" tone="red" size="md" grow film={`docket.served.${c.plaintiff}`} onPress={onOpen} />
      </View>
      <View pointerEvents="none" style={{ position: 'absolute', right: -6, top: -14 }}>
        <Stamp text="SERVED" color={C.red} width={96} rotate={10} />
      </View>
    </Card>
  );
}

export default function Docket() {
  const router = useRouter();
  const cases = useStore((s) => s.cases);
  const order = useStore((s) => s.caseOrder);
  const sentences = useStore((s) => s.sentences);
  const feed = useStore((s) => s.feed);
  const first = useStore((s) => s.flags.firstCaseFiled);
  const settings = useStore((s) => s.settings);
  const [serving, setServing] = useState<string | null>(null);
  const list = order.map((id) => cases[id]).filter(Boolean);
  const served = list.filter((c) => c.status === 'served');
  const jury = list.filter((c) => c.status === 'jury');
  const inCourt = list.filter((c) => c.status === 'trial' && !c.votes);
  const unrevealed = list.filter((c) => c.status === 'decided' && !c.revealed && c.role !== 'juror');
  const mySentences = Object.values(sentences).filter((x) => x.owner === 'you' && x.status === 'pending' && cases[x.caseId]?.revealed);
  const mine = Object.values(sentences).filter((x) => x.owner !== 'you' && x.about === 'you' && x.status === 'pending' && cases[x.caseId]?.revealed);
  const servedForYou = Object.values(sentences)
    .filter((x) => x.owner !== 'you' && x.about === 'you' && x.status === 'served' && x.proof)
    .sort((a, b) => (b.servedAt ?? 0) - (a.servedAt ?? 0))
    .slice(0, 2);
  const recent = list.filter((c) => c.status === 'decided' && c.revealed).slice(0, 5);
  const s = getState();
  const jline = useMemo(() => new Rng('hero' + Math.floor(Date.now() / 60000)).pick(CONTENT.JUDGE.open.filter((l) => !l.includes('{'))), []);
  const news = feed.filter((f) => f.kind !== 'info').slice(0, 5);
  const empty = !served.length && !mySentences.length && !jury.length && !recent.length;

  return (
    <Screen scroll bottomPad={96} overlay={serving ? <ServeSheet visible onClose={() => setServing(null)} sentenceId={serving} /> : null}>
      <View style={{ paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
        <Wordmark width={230} layout="inline" />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Tap
            onPress={() => {
              const on = !(settings.sound || settings.music);
              actions.setSetting('sound', on);
              actions.setSetting('music', on);
            }}
            film="docket.mute"
            style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: C.plum3, borderWidth: 3, borderColor: C.ink, alignItems: 'center', justifyContent: 'center' }}
          >
            <Icon name="bell" size={21} color={settings.sound || settings.music ? C.paper : C.mute2} />
            {!(settings.sound || settings.music) ? <View style={{ position: 'absolute', width: 28, height: 3, backgroundColor: C.red, borderRadius: 2, transform: [{ rotate: '-45deg' }] }} /> : null}
          </Tap>
          <Tap onPress={() => router.push('/rules')} film="docket.rules" style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: C.plum3, borderWidth: 3, borderColor: C.ink, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="book" size={21} color={C.paper} />
          </Tap>
        </View>
      </View>
      <Ticker />

      {!served.length ? (
        <View style={{ marginHorizontal: 16, marginTop: 14, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.gold, borderRadius: 18, borderWidth: 3, borderColor: C.ink, padding: 10, paddingLeft: 4, boxShadow: `0px 4px 0px 0px ${C.ink}` }}>
          <Judge mood="smug" size={84} bench={false} />
          <View style={{ flex: 1 }}>
            <T f="display" size={15} color={C.ink} lh={18}>
              COURT IS IN SESSION
            </T>
            <T f="uiBold" size={13} color={C.ink} lh={17} style={{ marginTop: 2 }}>
              {jline}
            </T>
          </View>
          <Btn label="File" tone="red" size="sm" icon="stamp" film="docket.file" onPress={() => router.push('/file')} />
        </View>
      ) : null}

      {served.length ? (
        <Section title="YOU'VE BEEN SERVED" count={served.length}>
          {served.map((c) => (
            <ServedCard key={c.id} c={c} onOpen={() => router.push(`/case/${c.id}`)} />
          ))}
        </Section>
      ) : null}

      {inCourt.length ? (
        <Section title="STILL IN COURT" count={inCourt.length} hint="you left mid-trial. the Judge waited.">
          {inCourt.map((c) => (
            <Tap key={c.id} onPress={() => router.push(`/case/${c.id}`)} style={{ marginHorizontal: 16, marginBottom: 8 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.plum2, borderRadius: 16, borderWidth: 3, borderColor: C.ink, padding: 10 }}>
                <Person id={c.defendant} size={44} mood="sweat" />
                <View style={{ flex: 1 }}>
                  <T f="uiHeavy" size={12} color={C.gold} ls={0.5}>
                    YOU v. {nameOf(s, c.defendant).toUpperCase()}
                  </T>
                  <T f="type" size={14} color={C.paper} lh={17} numberOfLines={2}>
                    "{c.chargeText}"
                  </T>
                </View>
                <Btn label="Back to court" tone="gold" size="sm" onPress={() => router.push(`/case/${c.id}`)} />
              </View>
            </Tap>
          ))}
        </Section>
      ) : null}

      {unrevealed.length ? (
        <Section title="VERDICT IN">
          {unrevealed.map((c) => (
            <Tap key={c.id} onPress={() => router.push(`/case/${c.id}`)} style={{ marginHorizontal: 16, marginBottom: 8 }}>
              <Card tone="gold">
                <T f="display" size={16} color={C.ink}>
                  THE JURY HAS VOTED: {c.title.toUpperCase()}
                </T>
              </Card>
            </Tap>
          ))}
        </Section>
      ) : null}

      {mySentences.length ? (
        <Section title="YOUR SENTENCES" count={mySentences.length} hint="small, funny, voluntary">
          {mySentences.map((sn) => (
            <SentenceCard key={sn.id} sn={sn} onServe={() => setServing(sn.id)} onOpen={() => router.push(`/case/${sn.caseId}`)} />
          ))}
        </Section>
      ) : null}

      {jury.length ? (
        <Section title="JURY DUTY" count={jury.length} hint="you vote. they notice.">
          {jury.map((c) => (
            <Tap key={c.id} onPress={() => router.push(`/case/${c.id}`)} film={`docket.jury.${c.id}`} style={{ marginHorizontal: 16, marginBottom: 8 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.plum2, borderRadius: 16, borderWidth: 3, borderColor: C.ink, padding: 10, boxShadow: `0px 3px 0px 0px ${C.ink}` }}>
                <View style={{ width: 70, height: 46 }}>
                  <View style={{ position: 'absolute', left: 0 }}>
                    <Person id={c.plaintiff} size={44} mood="proud" />
                  </View>
                  <View style={{ position: 'absolute', left: 26 }}>
                    <Person id={c.defendant} size={44} mood="sweat" />
                  </View>
                </View>
                <View style={{ flex: 1 }}>
                  <T f="uiHeavy" size={12} color={C.gold} ls={0.5}>
                    {nameOf(s, c.plaintiff).toUpperCase()} v. {nameOf(s, c.defendant).toUpperCase()}
                  </T>
                  <T f="type" size={14} color={C.paper} lh={17} numberOfLines={2}>
                    "{c.chargeText}"
                  </T>
                </View>
                <Icon name="chevron-right" size={22} color={C.gold} />
              </View>
            </Tap>
          ))}
        </Section>
      ) : null}

      {servedForYou.length ? (
        <Section title="SERVED, FOR YOU" hint="proof of payment">
          {servedForYou.map((sn) => (
            <Card key={sn.id} tilt={0.7} style={{ marginHorizontal: 16, marginBottom: 12 }}>
              <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                <EvidenceCard ev={sn.proof!} label="PROOF" size={112} tilt={-3} />
                <View style={{ flex: 1 }}>
                  <T f="uiHeavy" size={12} color={C.plum3} upper ls={0.8}>
                    {nameOf(s, sn.owner)} served: {sn.short}
                  </T>
                  <T f="marker" size={16} color={C.ink} lh={20} style={{ marginTop: 3 }}>
                    {sn.proofCaption}
                  </T>
                </View>
              </View>
              <View pointerEvents="none" style={{ position: 'absolute', right: -4, top: -16 }}>
                <Stamp text="SERVED" color={C.green2} width={96} rotate={10} />
              </View>
            </Card>
          ))}
        </Section>
      ) : null}

      {mine.length ? (
        <Section title="OWED TO YOU" hint="friends serving their time">
          {mine.map((sn) => (
            <View key={sn.id} style={{ marginHorizontal: 16, marginBottom: 8, flexDirection: 'row', gap: 10, alignItems: 'center', backgroundColor: C.plum2, borderRadius: 14, padding: 10, borderWidth: 2.5, borderColor: C.plum3 }}>
              <Person id={sn.owner} size={40} mood="sweat" />
              <View style={{ flex: 1 }}>
                <T f="uiHeavy" size={12} color={C.mute}>
                  {nameOf(s, sn.owner)} is serving: {sn.short}
                </T>
                <T f="ui" size={12} color={C.mute2}>
                  Due {dueLabel(sn.due)}
                </T>
              </View>
            </View>
          ))}
        </Section>
      ) : null}

      {empty ? (
        <View style={{ alignItems: 'center', marginTop: 24, paddingHorizontal: 24 }}>
          <Judge mood="sleepy" size={150} />
          <T f="display" size={22} color={C.gold} center style={{ marginTop: 6 }}>
            COURT IS OPEN
          </T>
          <T f="uiBold" size={15} color={C.paper} center style={{ marginTop: 6 }}>
            Nothing on the docket. Somebody ate your fries and you know it.
          </T>
          <Btn label="File a case" size="lg" tone="red" icon="stamp" style={{ marginTop: 14 }} onPress={() => router.push('/file')} />
        </View>
      ) : null}

      {recent.length ? (
        <Section title="ON THE RECORD">
          {recent.map((c) => (
            <CaseRow key={c.id} c={c} />
          ))}
        </Section>
      ) : null}

      {news.length ? (
        <Section title="COURT NEWS">
          {news.map((f) => (
            <FeedRow key={f.id} f={f} />
          ))}
        </Section>
      ) : null}

    </Screen>
  );
}

function FeedRow({ f }: { f: FeedItem }) {
  const router = useRouter();
  return (
    <Tap onPress={() => (f.caseId ? router.push(`/case/${f.caseId}`) : undefined)} sound="tick" style={{ marginHorizontal: 16, marginBottom: 6 }}>
      <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center', backgroundColor: C.plum2, borderRadius: 14, padding: 8, borderWidth: 2, borderColor: C.plum3 }}>
        {f.who ? <Person id={f.who} size={36} /> : null}
        <T f="ui" size={13} color={C.paper} lh={17} style={{ flex: 1 }} numberOfLines={3}>
          {f.text}
        </T>
      </View>
    </Tap>
  );
}

function SentenceCard({ sn, onServe, onOpen }: { sn: SentenceRec; onServe: () => void; onOpen: () => void }) {
  const s = getState();
  return (
    <View style={{ marginHorizontal: 16, marginBottom: 10, backgroundColor: C.gold, borderRadius: R.md, borderWidth: 3, borderColor: C.ink, padding: 12, boxShadow: `0px 4px 0px 0px ${C.ink}` }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        {sn.about !== 'you' ? <Person id={sn.about} size={34} mood="sus" /> : null}
        <T f="uiHeavy" size={11} color={C.ink} upper ls={0.8} style={{ flex: 1 }}>
          Owed to {nameOf(s, sn.about)} · due {dueLabel(sn.due)}
        </T>
        {sn.nags > 0 ? (
          <View style={{ backgroundColor: C.ink, borderRadius: 9, paddingHorizontal: 7, paddingVertical: 1 }}>
            <T f="uiHeavy" size={10} color={C.gold}>
              {sn.nags} nudge{sn.nags > 1 ? 's' : ''}
            </T>
          </View>
        ) : null}
      </View>
      <T f="marker" size={18} color={C.ink} lh={23} style={{ marginTop: 6 }}>
        {sn.text}
      </T>
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
        <Btn label="I served it" tone="green" size="sm" grow icon="check" film={`docket.serve.${sn.id}`} onPress={onServe} />
        <Btn label="Details" tone="paper" size="sm" onPress={onOpen} />
      </View>
    </View>
  );
}
