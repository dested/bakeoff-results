// One policy in plain words: what it is, the honest "good to know" first,
// what you'd pay yourself, what's covered / depends / isn't, and the limits.
import { router, useLocalSearchParams } from 'expo-router';
import { Linking, View } from 'react-native';
import type { CoverageItem, PolicyKind, Verdict } from '../../data/seed';
import { date, money } from '../../lib/format';
import { useStore } from '../../lib/store';
import { useTheme } from '../../theme';
import { Btn, Card, Divider, Icon, IconBtn, Screen, T, type IconName } from '../../ui';

const KIND_ICON: Record<PolicyKind, IconName> = { car: 'car', home: 'house', boat: 'boat' };

export default function PolicyScreen() {
  const params = useLocalSearchParams<{ id: string }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;
  const { c, scale } = useTheme();
  const policy = useStore((s) => s.world.policies.find((p) => p.id === id));
  const company = useStore((s) => s.world.company);
  const back = () => (router.canGoBack() ? router.back() : router.replace('/coverage'));
  const call = () => Linking.openURL('tel:' + company.servicePhoneDial).catch(() => {});
  const stack = scale > 1.4;

  if (!policy) {
    return (
      <Screen onBack={back}>
        <T v="title" heading={1}>
          We couldn’t find that policy
        </T>
        <T>Your policies are all on the Cover tab.</T>
        <Btn kind="pine" label="Show my policies" onPress={() => router.replace('/coverage')} />
      </Screen>
    );
  }

  const ic = Math.min(scale, 1.4);

  return (
    <Screen onBack={back} right={<IconBtn icon="phone" label={`Call us: ${company.servicePhone}`} onPress={call} testID="policy-call-top" color={c.pine} />} testID={`policy-screen-${policy.id}`}>
      {/* Header */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View
          style={{
            width: Math.round(52 * ic),
            height: Math.round(52 * ic),
            borderRadius: 999,
            backgroundColor: c.pineSoft,
            alignItems: 'center',
            justifyContent: 'center',
          }}>
          <Icon name={KIND_ICON[policy.id]} size={Math.round(28 * ic)} color={c.pine} stroke={2.2} />
        </View>
        <T v="label" color={c.inkSoft} style={{ flexShrink: 1 }}>
          Your {policy.name.toLowerCase()} policy
        </T>
      </View>
      <View style={{ gap: 4 }}>
        <T v="display" heading={1}>
          {policy.item}
        </T>
        <T color={c.inkSoft}>{policy.itemDetail}</T>
      </View>

      {/* What it is */}
      <Card>
        <T v="h3" heading={2}>
          What it covers
        </T>
        <T>{policy.summary}</T>
        <Divider />
        <Fact label="Policy number" value={policy.number} selectable />
        <Fact label="Covered from" value={`${date(policy.starts, true)} to ${date(policy.ends, true)}`} />
      </Card>

      {/* Good to know */}
      {policy.heads.length ? (
        <>
          <SectionTitle icon="alert" iconColor={c.amberInk} iconBg={c.amber} title="Good to know" sub="Before anything happens." />
          {policy.heads.map((h, i) => (
            <Card key={i} tone="amber">
              <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
                <View style={{ paddingTop: 2 }}>
                  <Icon name="alert" size={Math.round(24 * ic)} color={c.ink} stroke={2.2} />
                </View>
                <View style={{ flex: 1, gap: 4 }}>
                  <T v="bodyBold">{h.title}</T>
                  <T>{h.text}</T>
                </View>
              </View>
            </Card>
          ))}
        </>
      ) : null}

      {/* You pay */}
      <SectionTitle
        icon="dollar"
        iconColor={c.pine}
        iconBg={c.pineSoft}
        title="What you’d pay yourself"
        sub="When something happens, you pay the first part of the cost. We pay the rest, up to the limits below."
      />
      {policy.youPay.map((y, i) => (
        <Card key={i}>
          <T v="huge" color={c.pine}>
            {money(y.amount, false)}
          </T>
          <T v="bodyBold">{y.label}</T>
          {y.text ? <T color={c.inkSoft}>{y.text}</T> : null}
        </Card>
      ))}

      {/* Covered / depends / not covered */}
      <VerdictList verdict="yes" title="Covered" items={policy.covered} />
      <VerdictList verdict="depends" title="It depends" items={policy.depends} />
      <VerdictList verdict="no" title="Not covered" items={policy.notCovered} />

      {/* Limits */}
      <SectionTitle icon="cover" iconColor={c.pine} iconBg={c.pineSoft} title="How much we’d pay at most" sub="The most we pay for each kind of claim." />
      <Card>
        {policy.limits.map((l, i) => (
          <View key={i} style={{ gap: 4 }}>
            {i > 0 ? <Divider /> : null}
            <View style={{ flexDirection: stack ? 'column' : 'row', alignItems: stack ? 'flex-start' : 'baseline', gap: stack ? 2 : 12 }}>
              <T style={stack ? undefined : { flex: 1 }}>{l.label}</T>
              <T v="big" color={c.pine}>
                {money(l.amount, false)}
              </T>
            </View>
            {l.text ? (
              <T v="small" color={c.inkSoft}>
                {l.text}
              </T>
            ) : null}
          </View>
        ))}
      </Card>

      {/* Call */}
      <Card tone="alt" style={{ marginTop: 8 }}>
        <T v="h3" heading={2}>
          Questions about this policy?
        </T>
        <T>Call us and we’ll go through it with you.</T>
        <Btn kind="secondary" icon="phone" label={`Call ${company.servicePhone}`} onPress={call} testID="policy-call" />
      </Card>
    </Screen>
  );
}

function Fact({ label, value, selectable }: { label: string; value: string; selectable?: boolean }) {
  const { c } = useTheme();
  return (
    <View style={{ gap: 0 }}>
      <T v="label" color={c.inkSoft}>
        {label}
      </T>
      <T v="bodyBold" selectable={selectable}>
        {value}
      </T>
    </View>
  );
}

function SectionTitle({ icon, iconColor, iconBg, title, sub }: { icon: IconName; iconColor: string; iconBg: string; title: string; sub?: string }) {
  const { c, scale } = useTheme();
  const ic = Math.min(scale, 1.4);
  return (
    <View style={{ gap: 4, marginTop: 16 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ width: Math.round(40 * ic), height: Math.round(40 * ic), borderRadius: 999, backgroundColor: iconBg, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={icon} size={Math.round(22 * ic)} color={iconColor} stroke={2.6} />
        </View>
        <T v="h2" heading={2} style={{ flexShrink: 1 }}>
          {title}
        </T>
      </View>
      {sub ? <T color={c.inkSoft}>{sub}</T> : null}
    </View>
  );
}

function VerdictList({ verdict, title, items }: { verdict: Verdict; title: string; items: CoverageItem[] }) {
  const { c, scale } = useTheme();
  if (!items.length) return null;
  const look = {
    yes: { icon: 'check' as IconName, fg: c.good, bg: c.goodSoft, edge: c.good },
    depends: { icon: 'info' as IconName, fg: c.ink, bg: c.amberSoft, edge: c.amber },
    no: { icon: 'x' as IconName, fg: c.bad, bg: c.badSoft, edge: c.bad },
  }[verdict];
  const ic = Math.min(scale, 1.4);
  return (
    <>
      <SectionTitle icon={look.icon} iconColor={look.fg} iconBg={look.bg} title={title} />
      <Card style={{ borderLeftWidth: 8, borderLeftColor: look.edge }} testID={`list-${verdict}`}>
        {items.map((it, i) => (
          <View key={i} style={{ gap: 4 }}>
            {i > 0 ? <Divider /> : null}
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
              <View
                style={{
                  width: Math.round(32 * ic),
                  height: Math.round(32 * ic),
                  borderRadius: 999,
                  backgroundColor: look.bg,
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginTop: 1,
                }}>
                <Icon name={look.icon} size={Math.round(20 * ic)} color={look.fg} stroke={2.8} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <T v="bodyBold">{it.title}</T>
                {it.text ? <T color={c.inkSoft}>{it.text}</T> : null}
              </View>
            </View>
          </View>
        ))}
      </Card>
    </>
  );
}
