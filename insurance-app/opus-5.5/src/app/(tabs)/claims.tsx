import { router } from 'expo-router';
import { Alert, Platform, Pressable, View } from 'react-native';
import { Delivery } from '../../components/Status';
import { CATEGORIES, type Claim } from '../../data/seed';
import { feedback } from '../../lib/feedback';
import { money, when } from '../../lib/format';
import { unreadFor } from '../../lib/sync';
import { needsYou, persist, setState, useStore } from '../../lib/store';
import { useTheme } from '../../theme';
import { Avatar, Btn, Card, Icon, Pill, Row, Screen, T } from '../../ui';

export default function Claims() {
  const { c } = useTheme();
  const s = useStore((x) => x);
  const pending = s.outbox.filter((i) => i.kind === 'claim').map((i) => s.local[i.id]).filter(Boolean);
  const open = s.world.claims.filter((x) => x.status === 'open').sort((a, b) => (needsYou(s, a) ? -1 : 0) - (needsYou(s, b) ? -1 : 0));
  const done = s.world.claims.filter((x) => x.status !== 'open');

  return (
    <Screen testID="claims">
      <T v="display" heading={1}>
        Your claims
      </T>
      <Btn kind="primary" size="lg" icon="alert" label="Something happened" sub="Start a new claim" onPress={() => router.push('/report')} testID="claims-new" />

      {s.draft ? (
        <Card tone="amber" testID="claims-draft">
          <T v="label">Not sent yet</T>
          <T v="h3">{CATEGORIES.find((x) => x.id === s.draft!.category)?.title ?? 'A claim you started'}</T>
          <T v="body">You started it {when(s.draft.startedAt)}. It’s saved on this phone.</T>
          <Btn kind="attention" label="Continue it" icon="arrow" onPress={() => router.push('/report?resume=1')} />
          <Btn
            kind="quiet"
            size="md"
            label="Throw it away"
            onPress={() => {
              const go = () => {
                setState({ draft: null });
                persist('draft');
              };
              if (Platform.OS === 'web') {
                if (typeof window !== 'undefined' && window.confirm('Throw away this claim? Nothing has been sent yet.')) go();
              } else {
                Alert.alert('Throw away this claim?', 'Nothing has been sent yet. This can’t be undone.', [
                  { text: 'Keep it', style: 'cancel' },
                  { text: 'Throw away', style: 'destructive', onPress: go },
                ]);
              }
            }}
          />
        </Card>
      ) : null}

      {pending.length ? (
        <View style={{ gap: 12 }}>
          <T v="h2" heading={2}>
            Waiting to send
          </T>
          {pending.map((lc) => (
            <Pressable key={lc.clientId} role="button" aria-label={`${lc.title}, saved on this phone`} onPress={() => router.push(`/claim/${lc.clientId}`)}>
              <Card>
                <T v="h3">{lc.title}</T>
                <T v="small" color={c.inkSoft}>
                  {[lc.where, when(lc.createdAt)].filter(Boolean).join(' · ')}
                </T>
                <Delivery clientId={lc.clientId} />
              </Card>
            </Pressable>
          ))}
        </View>
      ) : null}

      <View style={{ gap: 12 }}>
        <T v="h2" heading={2}>
          Being worked on
        </T>
        {open.length === 0 ? (
          <T v="body" color={c.inkSoft}>
            Nothing open right now.
          </T>
        ) : (
          open.map((cl) => <ClaimRow key={cl.id} claim={cl} unread={unreadFor(s, cl.id)} you={needsYou(s, cl)} />)
        )}
      </View>

      {done.length ? (
        <View style={{ gap: 12 }}>
          <T v="h2" heading={2}>
            Finished
          </T>
          {done.map((cl) => (
            <ClaimRow key={cl.id} claim={cl} unread={0} you={false} />
          ))}
        </View>
      ) : null}
    </Screen>
  );
}

function ClaimRow({ claim, unread, you }: { claim: Claim; unread: number; you: boolean }) {
  const { c } = useTheme();
  const paid = claim.money?.find((m) => /paid|pay you/i.test(m.label) && m.amount > 0);
  const current = claim.stages.find((x) => x.state === 'current');
  return (
    <Pressable
      testID={`claim-row-${claim.number}`}
      role="button"
      aria-label={`${claim.title}. ${you ? 'Waiting on you: ' + claim.waitingOn.text : claim.status === 'paid' ? 'Paid' : 'Being worked on'}. ${unread ? unread + ' new message' : ''}`}
      onPress={() => {
        feedback('tap');
        router.push(`/claim/${claim.id}`);
      }}>
      <Card tone={you ? 'amber' : 'plain'}>
        <Row style={{ justifyContent: 'space-between' }}>
          <T v="small" color={c.inkSoft}>
            {claim.number} · {when(claim.incidentAt)}
          </T>
          {you ? <Pill tone="amber" icon="alert" label="Waiting on you" /> : claim.status === 'paid' ? <Pill tone="good" icon="check" label="Paid" /> : unread ? <Pill tone="pine" icon="message" label={`${unread} new`} /> : null}
        </Row>
        <T v="h3">{claim.title}</T>
        {you ? (
          <T v="bodyBold">
            {claim.adjuster.first} needs: {claim.waitingOn.text.charAt(0).toLowerCase() + claim.waitingOn.text.slice(1)}
          </T>
        ) : claim.status === 'paid' ? (
          <T v="body">{paid ? `We paid you ${money(paid.amount, false)}.` : 'Finished.'}</T>
        ) : (
          <T v="body">{current ? `Now: ${current.title}. ${current.detail}` : claim.nextStep}</T>
        )}
        <Row gap={10} style={{ flexWrap: 'nowrap' }}>
          <Avatar initials={claim.adjuster.initials} tint={claim.adjuster.tint} size={32} />
          <T v="small" color={c.inkSoft} style={{ flex: 1 }}>
            {claim.adjuster.name}
          </T>
          <Icon name="next" size={22} color={c.inkSoft} />
        </Row>
      </Card>
    </Pressable>
  );
}
