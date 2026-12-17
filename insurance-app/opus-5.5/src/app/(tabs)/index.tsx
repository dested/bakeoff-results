import { router } from 'expo-router';
import { Alert, Linking, Platform, Pressable, View } from 'react-native';
import { Delivery, SignalStrip } from '../../components/Status';
import { CATEGORIES } from '../../data/seed';
import { feedback } from '../../lib/feedback';
import { date, daysUntil, greeting, money, time, when } from '../../lib/format';
import { unreadFor } from '../../lib/sync';
import { needsYou, persist, setState, useStore } from '../../lib/store';
import { useTheme } from '../../theme';
import { Avatar, Btn, Card, Icon, IconBtn, Mark, Pill, Row, Screen, T } from '../../ui';

function confirmAsk(title: string, msg: string, yes: string, onYes: () => void) {
  if (Platform.OS === 'web') {
    // eslint-disable-next-line no-alert
    if (typeof window !== 'undefined' && window.confirm(`${title}\n\n${msg}`)) onYes();
    return;
  }
  Alert.alert(title, msg, [
    { text: 'Keep it', style: 'cancel' },
    { text: yes, style: 'destructive', onPress: onYes },
  ]);
}

export default function Home() {
  const { c, mode } = useTheme();
  const world = useStore((s) => s.world);
  const draft = useStore((s) => s.draft);
  const outbox = useStore((s) => s.outbox);
  const local = useStore((s) => s.local);
  const sent = useStore((s) => s.sent);
  const state = useStore((s) => s);

  const pendingClaims = outbox.filter((i) => i.kind === 'claim').map((i) => local[i.id]).filter(Boolean);
  // Claims sent from this phone in the last day stay on the home screen.
  const recentSent = Object.entries(sent)
    .filter(([, v]) => Date.now() - new Date(v.sentAt).getTime() < 24 * 3600 * 1000)
    .map(([clientId, v]) => ({ clientId, v, lc: local[clientId], claim: world.claims.find((x) => x.id === v.serverId) }))
    .filter((x) => x.lc)
    .sort((a, b) => b.v.sentAt.localeCompare(a.v.sentAt));

  const needsYouList = world.claims.filter((x) => needsYou(state, x));
  const bill = world.bill;
  const dueIn = daysUntil(bill.dueDate);
  const draftCat = draft?.category ? CATEGORIES.find((x) => x.id === draft.category) : undefined;

  return (
    <Screen testID="home">
      <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
        <Row gap={10} style={{ flex: 1, flexWrap: 'nowrap' }}>
          <Mark size={44} bg={c.pine} tree={mode === 'dark' ? '#0E1814' : '#F4EFE4'} />
          <T v="h2" style={{ flexShrink: 1 }}>
            Harbor &amp; Pine
          </T>
        </Row>
        <IconBtn icon="settings" label="Settings and text size" onPress={() => router.push('/settings')} testID="open-settings" />
      </Row>

      <T v="display" heading={1} testID="greeting">
        {greeting()}, {world.customer.first}.
      </T>

      <Btn
        testID="report-start"
        kind="primary"
        size="xl"
        icon="alert"
        label={draft ? 'Something happened' : 'Something happened'}
        sub="Report it here. About two minutes."
        onPress={() => router.push('/report')}
        hint="Starts a claim. Works without signal."
      />
      <Btn
        testID="card-open"
        kind="pine"
        size="xl"
        icon="card"
        label="Insurance card"
        sub="To show the police. Works without signal."
        onPress={() => router.push('/card')}
      />

      <SignalStrip />

      {draft ? (
        <Card tone="amber" testID="draft-card">
          <Row gap={10}>
            <Icon name="edit" size={24} color={c.ink} />
            <T v="h3" style={{ flex: 1 }}>
              You started a claim {when(draft.startedAt)}
            </T>
          </Row>
          <T v="body">{draftCat ? `${draftCat.title}. ` : ''}It’s saved on this phone. Pick up where you left off.</T>
          <Btn testID="draft-continue" kind="attention" label="Continue the claim" icon="arrow" onPress={() => router.push('/report?resume=1')} />
          <Btn
            kind="quiet"
            size="md"
            label="Throw it away"
            onPress={() =>
              confirmAsk('Throw away this claim?', 'Nothing has been sent yet. This can’t be undone.', 'Throw away', () => {
                setState({ draft: null });
                persist('draft');
              })
            }
          />
        </Card>
      ) : null}

      {pendingClaims.map((lc) => (
        <Pressable key={lc.clientId} role="button" aria-label={`${lc.title}. Saved on this phone, waiting to send.`} onPress={() => router.push(`/claim/${lc.clientId}`)}>
          <Card testID="pending-claim">
            <T v="label" color={c.inkSoft}>
              Your claim {when(lc.createdAt)}
            </T>
            <T v="h3">{lc.title}</T>
            <Delivery clientId={lc.clientId} />
          </Card>
        </Pressable>
      ))}

      {recentSent.map(({ clientId, lc, claim }) => {
        const unread = claim ? unreadFor(state, claim.id) : 0;
        const last = claim ? [...claim.messages].reverse().find((m) => m.from === 'adjuster') : undefined;
        return (
          <Pressable
            key={clientId}
            role="button"
            aria-label={`${lc.title}. Sent. ${claim ? claim.adjuster.name + ' has it.' : ''} ${unread ? unread + ' new message.' : ''}`}
            onPress={() => {
              feedback('tap');
              router.push(`/claim/${claim ? claim.id : clientId}`);
            }}
            testID="recent-claim">
            <Card>
              <Row style={{ justifyContent: 'space-between' }}>
                <T v="label" color={c.inkSoft}>
                  Your claim {when(lc.createdAt)}
                </T>
                {unread ? <Pill tone="amber" icon="message" label={`${unread} new`} /> : null}
              </Row>
              <T v="h3">{lc.title}</T>
              <Delivery clientId={clientId} />
              {claim ? (
                <Row gap={12} style={{ flexWrap: 'nowrap', alignItems: 'flex-start' }}>
                  <Avatar initials={claim.adjuster.initials} tint={claim.adjuster.tint} size={44} />
                  <View style={{ flex: 1 }}>
                    <T v="bodyBold">{claim.adjuster.name} has it</T>
                    <T v="small" color={c.inkSoft} numberOfLines={3}>
                      {last ? `“${last.text}”` : claim.nextStep}
                    </T>
                  </View>
                </Row>
              ) : null}
            </Card>
          </Pressable>
        );
      })}

      {needsYouList.map((cl) => (
        <Card tone="amber" key={cl.id} testID="needs-you">
          <Row gap={10} style={{ flexWrap: 'nowrap' }}>
            <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: c.amber, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="hourglass" size={22} color={c.amberInk} stroke={2.4} />
            </View>
            <T v="label" color={c.ink} style={{ flex: 1 }}>
              {cl.adjuster.first} is waiting on you
            </T>
          </Row>
          <T v="h3">{cl.waitingOn.text}</T>
          <T v="body">{cl.waitingOn.why}</T>
          <Btn
            testID="needs-you-open"
            kind="attention"
            icon={cl.waitingOn.action?.kind === 'photo' ? 'camera' : 'message'}
            label={cl.waitingOn.action?.label ?? 'Open the claim'}
            onPress={() => router.push(`/claim/${cl.id}?act=photo`)}
          />
          <T v="small" color={c.inkSoft}>
            {cl.title} · {cl.number}
          </T>
        </Card>
      ))}

      <Pressable
        role="button"
        testID="home-bill"
        aria-label={bill.status === 'paid' ? 'Bill paid' : `Bill: ${money(bill.amount)} due ${date(bill.dueDate)}. Up ${money(bill.amount - bill.previousAmount)} from last time.`}
        onPress={() => {
          feedback('tap');
          router.push('/bill');
        }}>
        <Card>
          <Row style={{ justifyContent: 'space-between' }}>
            <T v="label" color={c.inkSoft}>
              Your bill
            </T>
            {bill.status === 'paid' ? <Pill tone="good" icon="check" label="Paid" /> : dueIn <= 7 ? <Pill tone="amber" label={dueIn <= 0 ? 'Due today' : `Due in ${dueIn} days`} /> : null}
          </Row>
          {bill.status === 'paid' ? (
            <T v="h3">Paid, thank you. Nothing due until next month.</T>
          ) : (
            <>
              <T v="title">{money(bill.amount)}</T>
              <T v="body">
                Due {new Date(bill.dueDate).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}.{' '}
                {bill.amount > bill.previousAmount ? `That’s ${money(bill.amount - bill.previousAmount)} more than last month. See why →` : ''}
              </T>
            </>
          )}
        </Card>
      </Pressable>

      <View style={{ gap: 10 }}>
        <T v="h2" heading={2}>
          Your cover
        </T>
        {world.policies.map((p) => (
          <Pressable
            key={p.id}
            role="button"
            aria-label={`${p.name}: ${p.item}. What's covered.`}
            onPress={() => {
              feedback('tap');
              router.push(`/policy/${p.id}`);
            }}
            style={({ pressed }) => ({
              flexDirection: 'row',
              alignItems: 'center',
              gap: 14,
              minHeight: 64,
              paddingHorizontal: 16,
              paddingVertical: 10,
              borderRadius: 16,
              backgroundColor: pressed ? c.surfaceAlt : c.surface,
              borderWidth: 1,
              borderColor: c.line,
            })}>
            <Icon name={p.id === 'car' ? 'car' : p.id === 'home' ? 'house' : 'boat'} size={28} color={c.pine} />
            <View style={{ flex: 1 }}>
              <T v="bodyBold">{p.item}</T>
              <T v="small" color={c.inkSoft}>
                {p.name} · you pay the first {money(p.youPay[0].amount, false)}
              </T>
            </View>
            <Icon name="next" size={22} color={c.inkSoft} />
          </Pressable>
        ))}
      </View>

      {(() => {
        const head = world.policies.find((p) => p.id === 'home')?.heads[0];
        if (!head) return null;
        return (
          <Pressable
            role="button"
            testID="home-heads"
            aria-label={`Good to know before spring: ${head.title}. ${head.text} Tap to see what else is and isn't covered.`}
            onPress={() => {
              feedback('tap');
              router.push('/coverage');
            }}>
            <Card tone="amber">
              <Row gap={10} style={{ flexWrap: 'nowrap' }}>
                <Icon name="info" size={24} color={c.ink} />
                <T v="label" style={{ flex: 1 }}>
                  Good to know before spring
                </T>
              </Row>
              <T v="h3">{head.title}</T>
              <T v="body">{head.text}</T>
              <T v="bodyBold" color={c.lake}>
                What else isn’t covered →
              </T>
            </Card>
          </Pressable>
        );
      })()}

      <Card tone="alt">
        <T v="bodyBold">Rather talk to someone?</T>
        <T v="body">Claims line, day and night. A person in Pine Landing answers.</T>
        <Btn
          icon="phone"
          label={`Call ${world.company.claimsPhone}`}
          onPress={() => Linking.openURL(`tel:${world.company.claimsPhoneDial}`).catch(() => {})}
          testID="call-claims"
        />
      </Card>
      <T v="small" color={c.inkSoft} center>
        Updated {state.worldFrom === 'live' && state.worldAt ? time(state.worldAt) : 'from this phone'}
      </T>
    </Screen>
  );
}
