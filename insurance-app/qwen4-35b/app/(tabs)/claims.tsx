import React, { useMemo } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { router } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useStore } from '@/lib/store';
import { C, T, fmtDate, money, timeAgo } from '@/lib/theme';
import { Banner, Btn, Card, SectionLabel, StatusPill } from '@/components/ui';

export default function ClaimsScreen() {
  const { fs, claims, draft } = useStore();

  const open = useMemo(
    () => claims.filter((c) => c.serverStatus !== 'closed' || c.localStatus),
    [claims]
  );
  const closed = useMemo(() => claims.filter((c) => c.serverStatus === 'closed'), [claims]);

  return (
    <View style={{ flex: 1, backgroundColor: C.paper }}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 48 }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' }}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text accessibilityRole="header" style={[T.h1(fs)]}>
              Your claims
            </Text>
            <Text style={[T.small(fs), { marginTop: 4 }]}>
              What happened, what's next, who has it.
            </Text>
          </View>
          <Btn
            label="Report"
            icon="plus"
            kind="primary"
            size="sm"
            onPress={() => router.push('/claim/new')}
          />
        </View>

        {draft ? (
          <View style={{ marginTop: 16 }}>
            <Banner
              tone="marigold"
              icon="pencil"
              title="You started a claim report"
              body="It's saved on this phone. Pick up where you left off."
              actionLabel="Finish it"
              onAction={() => router.push('/claim/new')}
            />
          </View>
        ) : null}

        {open.length > 0 ? (
          <View style={{ marginTop: 18 }}>
            <SectionLabel>Open</SectionLabel>
            <View style={{ gap: 12 }}>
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
                        {c.ref} · reported {timeAgo(c.createdAt)}
                      </Text>
                    </View>
                    <StatusPill claim={c} />
                    <MaterialCommunityIcons name="chevron-right" size={fs(22)} color={C.inkFaint} />
                  </View>
                  {c.serverStatus === 'waiting_you' ? (
                    <View style={{ marginTop: 10, backgroundColor: C.amberSoft, borderRadius: 12, padding: 10 }}>
                      <Text style={{ fontSize: fs(14.5), color: C.amber, fontWeight: '800' }}>
                        Waiting on you: {c.waitingOn?.what}
                      </Text>
                      <Text style={{ fontSize: fs(13.5), color: C.ink, marginTop: 2 }}>
                        {c.waitingOn?.detail}
                      </Text>
                    </View>
                  ) : null}
                  {c.localStatus === 'queued' ? (
                    <Text style={[T.small(fs), { marginTop: 8, color: C.marigoldDeep, fontWeight: '700' }]}>
                      Saved on this phone — it will send itself when there's signal.
                    </Text>
                  ) : null}
                </Card>
              ))}
            </View>
          </View>
        ) : null}

        {closed.length > 0 ? (
          <View style={{ marginTop: 22 }}>
            <SectionLabel>Paid &amp; closed</SectionLabel>
            <View style={{ gap: 10 }}>
              {closed.map((c) => (
                <Card key={c.id} onPress={() => router.push(`/claim/${c.id}`)}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={T.bodyBold(fs)}>{c.what}</Text>
                      <Text style={[T.small(fs), { marginTop: 2 }]}>
                        {c.ref} · {c.closedAt ? fmtDate(c.closedAt) : 'closed'}
                        {c.amountPaid ? ` · ${money(c.amountPaid)} paid` : ''}
                      </Text>
                    </View>
                    <StatusPill claim={c} />
                  </View>
                </Card>
              ))}
            </View>
          </View>
        ) : null}

        {open.length === 0 && closed.length === 0 ? (
          <Card style={{ marginTop: 20, alignItems: 'center', padding: 28 }}>
            <MaterialCommunityIcons name="check-circle-outline" size={fs(40)} color={C.moss} />
            <Text style={[T.h2(fs), { marginTop: 10, textAlign: 'center' }]}>No claims yet</Text>
            <Text style={[T.small(fs), { marginTop: 6, textAlign: 'center' }]}>
              Hopefully it stays that way. If something happens, the report takes about two minutes —
              even with no signal.
            </Text>
            <View style={{ marginTop: 14 }}>
              <Btn label="Report something" kind="primary" onPress={() => router.push('/claim/new')} />
            </View>
          </Card>
        ) : null}
      </ScrollView>
    </View>
  );
}