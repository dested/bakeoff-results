import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { router } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useStore } from '@/lib/store';
import { C, F, T, fmtDate, greeting, money, timeAgo } from '@/lib/theme';
import {
  AaButton,
  Banner,
  Btn,
  Card,
  NetChip,
  SectionLabel,
  StatusPill,
} from '@/components/ui';
import { Wordmark } from '@/components/Logo';

export default function HomeScreen() {
  const { fs, data, claims, draft, online } = useStore();
  const [whyOpen, setWhyOpen] = useState(false);

  const open = useMemo(
    () => claims.filter((c) => c.serverStatus !== 'closed' || c.localStatus),
    [claims]
  );
  const closed = useMemo(() => claims.filter((c) => c.serverStatus === 'closed'), [claims]);
  const waitingClaim = claims.find((c) => c.serverStatus === 'waiting_you');
  const bill = data.bill;
  const dueLabel = fmtDate(bill.dueDate, { weekday: 'short', month: 'short', day: 'numeric' });
  const daysToDue = Math.max(
    0,
    Math.ceil((new Date(bill.dueDate).getTime() - Date.now()) / 86400000)
  );

  return (
    <View style={{ flex: 1, backgroundColor: C.paper }}>
      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: 48 }}
        keyboardShouldPersistTaps="handled"
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', rowGap: 8 }}>
          <Wordmark size={fs(22)} />
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
            <NetChip />
            <AaButton />
          </View>
        </View>

        <Text
          accessibilityRole="header"
          style={[T.h1(fs), { marginTop: 22 }]}
        >
          {greeting()}, {data.customer.firstName}
        </Text>
        <Text style={[T.small(fs), { marginTop: 2 }]}>
          {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })} · Cedar Lake
        </Text>

        <View style={{ gap: 12, marginTop: 18 }}>
          {!online ? (
            <Banner
              nativeID="film-offline-banner"
              tone="amber"
              icon="signal-off"
              title="No signal"
              body="Everything here is saved on your phone. Claims you file now send themselves the moment the signal comes back."
            />
          ) : null}

          {waitingClaim ? (
            <Banner
              tone="amber"
              icon="alert-circle"
              title={`${waitingClaim.ref}: Dana is waiting on you`}
              body={waitingClaim.waitingOn?.detail || 'An adjuster needs something from you before they can move.'}
              actionLabel="Open it"
              onAction={() => router.push(`/claim/${waitingClaim.id}`)}
            />
          ) : null}

          {draft ? (
            <Banner
              tone="marigold"
              icon="pencil"
              title="You started a claim report"
              body="It's saved. Pick up where you left off, or start over."
              actionLabel="Finish it"
              onAction={() => router.push('/claim/new')}
            />
          ) : null}
        </View>

        <BtnBig onPress={() => router.push('/claim/new')} nativeID="film-report" fs={fs}>
          <MaterialCommunityIcons name="bandage" size={fs(30)} color={C.cream} />
          <View style={{ marginLeft: 14, flex: 1, minWidth: 0 }}>
            <Text style={{ fontSize: fs(21), fontWeight: '800', color: C.cream, fontFamily: F.display }}>
              Something happened
            </Text>
            <Text style={{ fontSize: fs(14), color: C.cream, opacity: 0.85, marginTop: 2 }}>
              Report a claim — about two minutes, one hand
            </Text>
          </View>
          <MaterialCommunityIcons name="arrow-right" size={fs(26)} color={C.cream} />
        </BtnBig>

        <View style={{ flexDirection: 'row', gap: 12, marginTop: 14 }}>
          <QuickCard
            icon="card-account-details"
            label="Insurance card"
            sub="Works with no signal"
            onPress={() => router.push('/card')}
          />
          <QuickCard
            icon="umbrella"
            label="Am I covered?"
            sub="Plain answers, your policies"
            onPress={() => router.push('/coverage')}
          />
        </View>

        <Card style={{ marginTop: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={T.small(fs)}>{bill.period} bill</Text>
              {bill.paid ? (
                <Text style={[T.h2(fs), { color: C.moss }]}>Paid ✓</Text>
              ) : (
                <Text style={[T.h1(fs), { fontFamily: F.display }]}>{money(bill.amount)}</Text>
              )}
              <Text style={[T.small(fs), { marginTop: 2 }]}>
                {bill.paid
                  ? `Receipt ${bill.paid.id} · thanks, ${data.customer.firstName}`
                  : `Due ${dueLabel} — ${daysToDue} day${daysToDue === 1 ? '' : 's'}`}
              </Text>
            </View>
            {!bill.paid ? (
              <Btn label="Pay" icon="lock-check-outline" kind="accent" size="md" onPress={() => router.push('/pay')} nativeID="film-pay" />
            ) : null}
          </View>
          {!bill.paid ? (
            <View style={{ marginTop: 10 }}>
              <PressableRow onPress={() => setWhyOpen((v) => !v)}>
                <MaterialCommunityIcons
                  name={whyOpen ? 'chevron-up' : 'chevron-down'}
                  size={fs(18)}
                  color={C.inkSoft}
                />
                <Text style={[T.small(fs), { marginLeft: 6, color: C.amber, fontWeight: '700' }]}>
                  {money(bill.amount - bill.previousAmount)} more than last time — why?
                </Text>
              </PressableRow>
              {whyOpen ? (
                <View style={{ marginTop: 10, backgroundColor: C.cardAlt, borderRadius: 14, padding: 14 }}>
                  <Text style={[T.small(fs), { marginBottom: 6 }]}>
                    Last bill: {money(bill.previousAmount)}
                  </Text>
                  {bill.changes.map((ch, i) => (
                    <View key={i} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3 }}>
                      <Text style={[T.small(fs), { flex: 1, paddingRight: 10 }]}>{ch.label}</Text>
                      <Text style={[T.small(fs), { fontWeight: '800', color: C.amber }]}>
                        +{money(ch.amount)}
                      </Text>
                    </View>
                  ))}
                  <Text style={[T.small(fs), { marginTop: 8, fontStyle: 'italic' }]}>{bill.note}</Text>
                </View>
              ) : null}
            </View>
          ) : null}
        </Card>

        {open.length > 0 ? (
          <View style={{ marginTop: 22 }}>
            <SectionLabel>Your claims</SectionLabel>
            <View style={{ gap: 10 }}>
              {open.map((c, i) => (
                <Card
                  key={c.id}
                  nativeID={i === 0 ? 'film-claim-open' : undefined}
                  onPress={() => router.push(`/claim/${c.id}`)}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={T.bodyBold(fs)}>{c.what}</Text>
                      <Text style={[T.small(fs), { marginTop: 2 }]}>
                        {c.ref} · {timeAgo(c.createdAt)}
                      </Text>
                    </View>
                    <StatusPill claim={c} />
                  </View>
                  {c.serverStatus === 'waiting_you' ? (
                    <Text style={[T.small(fs), { marginTop: 8, color: C.amber, fontWeight: '700' }]}>
                      Dana needs {c.waitingOn?.what || 'something'} from you
                    </Text>
                  ) : null}
                </Card>
              ))}
            </View>
          </View>
        ) : null}

        {closed.length > 0 ? (
          <View style={{ marginTop: 22 }}>
            <SectionLabel>Handled &amp; paid</SectionLabel>
            {closed.slice(0, 2).map((c) => (
              <Card key={c.id} onPress={() => router.push(`/claim/${c.id}`)} style={{ marginBottom: 10 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={T.bodyBold(fs)}>{c.what}</Text>
                    <Text style={[T.small(fs), { marginTop: 2 }]}>
                      {c.ref} · {c.amountPaid ? `${money(c.amountPaid)} paid` : 'Closed'}
                    </Text>
                  </View>
                  <StatusPill claim={c} />
                </View>
              </Card>
            ))}
          </View>
        ) : null}

        <Text
          style={[T.small(fs), { marginTop: 26, textAlign: 'center', color: C.inkFaint }]}
        >
          Harbor &amp; Pine Mutual · insuring Cedar Lake since 1987
          {'\n'}Questions? (800) 555-0114 · Mon–Sat, 7am–9pm
        </Text>
      </ScrollView>
    </View>
  );
}

function BtnBig({
  children,
  onPress,
  nativeID,
  fs,
}: {
  children: React.ReactNode;
  onPress: () => void;
  nativeID?: string;
  fs: (n: number) => number;
}) {
  const [pressed, setPressed] = useState(false);
  return (
    <Pressable
      nativeID={nativeID}
      accessibilityRole="button"
      accessibilityLabel="Something happened — report a claim"
      onPress={onPress}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      style={{
        backgroundColor: C.pine,
        borderRadius: 22,
        padding: fs(18),
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 18,
        opacity: pressed ? 0.88 : 1,
        shadowColor: C.pineDeep,
        shadowOpacity: 0.25,
        shadowRadius: 12,
        shadowOffset: { width: 0, height: 6 },
        elevation: 4,
      }}
    >
      {children}
    </Pressable>
  );
}

function QuickCard({
  icon,
  label,
  sub,
  onPress,
}: {
  icon: React.ComponentProps<typeof MaterialCommunityIcons>['name'];
  label: string;
  sub: string;
  onPress: () => void;
}) {
  const { fs } = useStore();
  return (
    <Card onPress={onPress} style={{ flex: 1 }}>
      <MaterialCommunityIcons name={icon} size={fs(26)} color={C.pine} />
      <Text style={[T.bodyBold(fs), { marginTop: 8 }]}>{label}</Text>
      <Text style={[T.small(fs), { marginTop: 2 }]}>{sub}</Text>
    </Card>
  );
}

function PressableRow({ children, onPress }: { children: React.ReactNode; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', minHeight: 40 }}>
      {children}
    </Pressable>
  );
}