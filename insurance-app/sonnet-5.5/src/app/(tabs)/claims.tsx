import React from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { Card, PageHeader, Pill, Row, Screen, SectionTitle } from '../../ui/Layout';
import { Button } from '../../ui/Button';
import { Icon } from '../../ui/Icon';
import { T } from '../../ui/Text';
import { goClaim, StatusPill } from '../../ui/bits';
import { ago, dateShort, plural } from '../../lib/format';
import { discardDraft, localSummary, startDraft, unreadFor, useOnline, useStore } from '../../lib/store';
import { kindInfo } from '../../lib/kinds';
import type { ClaimSummary } from '../../types';

function ClaimCard({ c, local }: { c: ClaimSummary; local?: boolean }) {
  const s = useStore((x) => x);
  const info = kindInfo(c.kind);
  const unread = local ? 0 : unreadFor(c, s);
  const waiting = c.waitingOn === 'you';
  const tone = local ? 'warn' : waiting ? 'warn' : 'plain';
  return (
    <Card tone={tone} testID={local ? 'claim-local' : `claim-${c.id}`} onPress={() => goClaim(c.id)} a11yLabel={`${c.title}. ${c.statusLabel}. ${c.headline}${unread ? `. ${plural(unread, 'new message')}` : ''}`}>
      <View style={{ gap: 8 }}>
        <Row style={{ alignItems: 'flex-start' }} gap={12}>
          <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: waiting || local ? 'rgba(0,0,0,0.08)' : 'rgba(31,90,70,0.12)', alignItems: 'center', justifyContent: 'center' }}>
            <Icon name={info.icon} size={28} color={waiting || local ? 'warnInk' : 'brand'} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <T v="heading" color={waiting || local ? 'warnInk' : 'ink'}>
              {c.title}
            </T>
            <T v="small" color={waiting || local ? 'warnInk' : 'inkSoft'}>
              {local ? `Saved ${ago(c.reportedAt)}` : `${c.number} · reported ${dateShort(c.reportedAt)}`}
            </T>
          </View>
          <Icon name="chevron-right" size={26} color={waiting || local ? 'warnInk' : 'inkSoft'} />
        </Row>
        <Row wrap gap={8}>
          {local ? <Pill tone="warn" icon="cloud-off-outline" label="Not sent yet" /> : <StatusPill status={c.status} label={c.statusLabel} />}
          {unread > 0 ? <Pill tone="danger" icon="message-text" label={`${unread} new message${unread === 1 ? '' : 's'}`} /> : null}
        </Row>
        <T v="body" color={waiting || local ? 'warnInk' : 'ink'}>
          {c.headline.replace(/^Waiting on you:\s*/i, 'Needs from you: ')}
        </T>
      </View>
    </Card>
  );
}

export default function Claims() {
  const me = useStore((s) => s.me);
  const queue = useStore((s) => s.queue);
  const draft = useStore((s) => s.draft);
  const online = useOnline();
  const needs = me.claims.filter((c) => c.waitingOn === 'you');
  const active = me.claims.filter((c) => c.waitingOn !== 'you' && c.status !== 'paid' && c.status !== 'closed');
  const done = me.claims.filter((c) => c.status === 'paid' || c.status === 'closed');
  return (
    <Screen>
      <PageHeader title="Your claims" />
      <Button
        testID="claims-report"
        variant="lantern"
        icon="alert-circle-outline"
        label="Something happened"
        sub="Report a new claim"
        onPress={() => {
          startDraft();
          router.push('/claim/new');
        }}
      />

      {queue.length > 0 && (
        <>
          <SectionTitle>Saved on your phone</SectionTitle>
          <T v="body">{online ? 'Sending now.' : 'These have not been sent yet. They will go by themselves when you have signal.'}</T>
          {queue.map((q) => (
            <ClaimCard key={q.sub.clientId} c={localSummary(q)} local />
          ))}
        </>
      )}

      {draft && draft.kind ? (
        <Card tone="lake" testID="claims-draft">
          <View style={{ gap: 8 }}>
            <T v="heading">Unfinished claim</T>
            <T v="body">
              {kindInfo(draft.kind).title}. You stopped {ago(draft.updatedAt)}.
            </T>
            <Row wrap>
              <Button size="md" label="Finish it" icon="arrow-right" onPress={() => router.push('/claim/new')} />
              <Button size="md" variant="quiet" label="Throw it away" onPress={() => discardDraft()} />
            </Row>
          </View>
        </Card>
      ) : null}

      {needs.length > 0 && (
        <>
          <SectionTitle>Waiting on you</SectionTitle>
          {needs.map((c) => (
            <ClaimCard key={c.id} c={c} />
          ))}
        </>
      )}
      {active.length > 0 && (
        <>
          <SectionTitle>In progress</SectionTitle>
          {active.map((c) => (
            <ClaimCard key={c.id} c={c} />
          ))}
        </>
      )}
      {done.length > 0 && (
        <>
          <SectionTitle>Finished</SectionTitle>
          {done.map((c) => (
            <ClaimCard key={c.id} c={c} />
          ))}
        </>
      )}
      {!me.claims.length && !queue.length ? <T v="body">You have no claims. We hope it stays that way.</T> : null}
    </Screen>
  );
}
