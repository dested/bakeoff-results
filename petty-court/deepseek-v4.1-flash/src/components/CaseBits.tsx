import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { C, CATEGORY, F } from '@/theme';
import type { CourtCase, IconName, PersonId } from '@/lib/types';
import {
  caseCaption,
  caseNeedsYou,
  caseStatusLabel,
  formatRelative,
  grudgeTier,
  sentenceProgress,
  userVote,
  voteLabel,
} from '@/lib/engine';
import { personFirst, personName } from '@/lib/cast';
import { Avatar, AvatarPair } from './Avatar';
import { Icon } from './Icon';
import { Card, Divider, Pill, Press, Stamp, T } from './ui';
import { PAD } from './Screen';

export function actionLabel(c: CourtCase): string {
  if (c.phase === 'plea' && c.accusedId === 'you') return 'Plea due';
  if (c.phase === 'voting' && c.juryIds.includes('you') && !userVote(c)) return 'Your vote';
  if (c.phase === 'deliberating') return 'Verdict ready';
  if (c.phase === 'serving' && c.accusedId === 'you') return 'Serve sentence';
  return caseStatusLabel(c);
}

export function statusColors(c: CourtCase): { bg: string; fg: string } {
  if (caseNeedsYou(c)) {
    if (c.phase === 'deliberating') return { bg: C.ink, fg: C.butter };
    if (c.phase === 'serving') return { bg: C.butter, fg: C.ink };
    return { bg: C.tomato, fg: C.paperLight };
  }
  if (c.phase === 'closed') {
    return c.verdict?.guilty ? { bg: C.tomatoTint, fg: C.tomatoDark } : { bg: C.sageTint, fg: C.sageDeep };
  }
  if (c.phase === 'serving') return { bg: C.sageTint, fg: C.sageDeep };
  if (c.phase === 'voting') return { bg: C.butterTint, fg: C.ink };
  return { bg: C.paperDeep, fg: C.inkSoft };
}

export function caseMeta(c: CourtCase): string {
  switch (c.phase) {
    case 'filed':
      return `Serving papers on ${personFirst(c.accusedId)}…`;
    case 'plea':
      return c.accusedId === 'you' ? 'The court is waiting on you' : `Waiting on ${personFirst(c.accusedId)}`;
    case 'voting':
      return `Jury ${c.votes.length}/5 voted`;
    case 'deliberating':
      return 'Jury 5/5 · verdict is in';
    case 'serving': {
      const p = sentenceProgress(c.sentence);
      return `${p.done}/${p.total} tasks served`;
    }
    case 'closed': {
      if (c.verdict) return `${c.verdict.yes}–${c.verdict.no} · closed ${formatRelative(c.closedAt ?? c.createdAt)}`;
      return 'Closed';
    }
    default:
      return '';
  }
}

export function IconTile({
  name,
  bg,
  size = 46,
  iconSize,
  color = C.ink,
}: {
  name: IconName;
  bg: string;
  size?: number;
  iconSize?: number;
  color?: string;
}) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.3,
        backgroundColor: bg,
        borderWidth: 1.8,
        borderColor: C.ink,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Icon name={name} size={iconSize ?? size * 0.54} color={color} strokeWidth={2.1} />
    </View>
  );
}

export function CaseCard({ c, onPress }: { c: CourtCase; onPress: () => void }) {
  const cat = CATEGORY[c.category];
  const sc = statusColors(c);
  const needs = caseNeedsYou(c);
  return (
    <Press
      testID={`case-card-${c.caseNo}`}
      accessibilityLabel={`Case ${c.caseNo}: ${caseCaption(c)}`}
      onPress={onPress}
      sfx="tap"
      hapticKind="light"
      style={{ marginBottom: 14 }}
    >
      <Card tone={C.card} offset={4} radius={22}>
        <View style={{ paddingHorizontal: 14, paddingTop: 12, paddingBottom: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
              <Text style={T.monoBold}>No. {c.caseNo}</Text>
              {needs ? <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: C.tomato }} /> : null}
            </View>
            <Text style={[T.monoSmall, { color: C.inkSoft }]}>{cat.short}</Text>
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 9 }}>
            <IconTile name={c.icon} bg={cat.tint} size={46} />
            <View style={{ flex: 1 }}>
              <Text style={[T.serif, { fontSize: 20, lineHeight: 24 }]} numberOfLines={1}>
                {caseCaption(c)}
              </Text>
              <Text style={[T.small, { color: C.inkSoft, marginTop: 1 }]} numberOfLines={1}>
                {c.charge}
              </Text>
            </View>
            {c.verdict ? (
              <Stamp
                label={c.verdict.guilty ? 'Guilty' : 'Not guilty'}
                color={c.verdict.guilty ? C.guilty : C.innocent}
                fontSize={12}
                rotate="-5deg"
                borderWidth={2}
                style={{ opacity: c.phase === 'closed' ? 0.95 : 0.75 }}
              />
            ) : null}
          </View>

          <Divider style={{ marginTop: 11, marginBottom: 10 }} />

          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <AvatarPair left={c.complainantId} right={c.accusedId} size={28} />
            <Text
              style={[T.monoSmall, { flex: 1, marginLeft: 9, marginRight: 8, color: C.inkSoft }]}
              numberOfLines={1}
            >
              {caseMeta(c)}
            </Text>
            <Pill label={actionLabel(c)} bg={sc.bg} color={sc.fg} />
          </View>
        </View>
      </Card>
    </Press>
  );
}

export function GrudgePill({ heat, size = 'md' }: { heat: number; size?: 'md' | 'sm' }) {
  const tier = grudgeTier(heat);
  const palette: Record<string, { bg: string; fg: string }> = {
    cool: { bg: C.sageTint, fg: C.sageDeep },
    warm: { bg: C.butterTint, fg: C.ink },
    hot: { bg: C.tomatoTint, fg: C.tomatoDark },
    hotter: { bg: C.tomato, fg: C.paperLight },
    boiling: { bg: C.ink, fg: C.butter },
  };
  const p = palette[tier.key];
  return <Pill label={tier.label} bg={p.bg} color={p.fg} />;
}

export function VotePill({ vote }: { vote: 'guilty' | 'not_guilty' }) {
  const guilty = vote === 'guilty';
  return (
    <Pill
      label={voteLabel(vote)}
      bg={guilty ? C.guilty : C.innocent}
      color={C.paperLight}
      borderColor={C.ink}
    />
  );
}

export function RecordVerdictPill({ verdict }: { verdict: 'guilty' | 'cleared' | 'pending' }) {
  if (verdict === 'guilty') return <Pill label="Guilty" bg={C.tomato} color={C.paperLight} />;
  if (verdict === 'cleared') return <Pill label="Cleared" bg={C.sageTint} color={C.sageDeep} />;
  return <Pill label="Pending" bg={C.butterTint} color={C.ink} />;
}

export function PageHeader({
  kicker,
  title,
  onBack,
  right,
  backTestID,
}: {
  kicker: string;
  title: string;
  onBack: () => void;
  right?: React.ReactNode;
  backTestID?: string;
}) {
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingHorizontal: PAD,
        paddingBottom: 8,
        paddingTop: 2,
      }}
    >
      <Press
        testID={backTestID ?? 'back-button'}
        accessibilityLabel="Go back"
        sfx="tap"
        hapticKind="light"
        onPress={onBack}
        style={{ width: 42, height: 42 }}
      >
        <View
          style={{
            width: 40,
            height: 40,
            borderRadius: 20,
            backgroundColor: C.card,
            borderWidth: 2,
            borderColor: C.ink,
            alignItems: 'center',
            justifyContent: 'center',
            shadowColor: C.ink,
            shadowOffset: { width: 2.5, height: 2.5 },
            shadowOpacity: 1,
            shadowRadius: 0,
            elevation: 4,
          }}
        >
          <Icon name="back" size={19} color={C.ink} strokeWidth={2.4} />
        </View>
      </Press>
      <View style={{ flex: 1 }}>
        <Text style={[T.mono, { color: C.tomatoDark }]} numberOfLines={1}>
          {kicker}
        </Text>
        <Text style={[T.serif, { fontSize: 19, lineHeight: 23 }]} numberOfLines={1}>
          {title}
        </Text>
      </View>
      {right ?? null}
    </View>
  );
}

export function PartyChip({
  id,
  label,
  align = 'left',
  tag,
}: {
  id: PersonId;
  label: string;
  align?: 'left' | 'right';
  tag?: string;
}) {
  const isYou = id === 'you';
  return (
    <View style={{ flex: 1, alignItems: align === 'right' ? 'flex-end' : 'flex-start' }}>
      <Text style={[T.monoSmall, { color: C.inkSoft, marginBottom: 5 }]}>{label}</Text>
      <View style={{ flexDirection: align === 'right' ? 'row-reverse' : 'row', alignItems: 'center', gap: 8 }}>
        <Avatar id={id} size={42} border />
        <View style={{ alignItems: align === 'right' ? 'flex-end' : 'flex-start', flexShrink: 1 }}>
          <Text style={[T.bodyBold, { fontSize: 14.5 }]} numberOfLines={1}>
            {isYou ? 'You' : personName(id)}
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 1 }}>
            {tag ? (
              <View
                style={{
                  backgroundColor: C.ink,
                  borderRadius: 5,
                  paddingHorizontal: 4,
                  paddingVertical: 1.5,
                }}
              >
                <Text style={{ fontFamily: F.monoBold, fontSize: 7.5, letterSpacing: 0.8, color: C.butter }}>
                  {tag}
                </Text>
              </View>
            ) : null}
            <Text style={[T.small, { fontSize: 12, color: C.inkSoft }]} numberOfLines={1}>
              {isYou ? 'The Main Character' : label === 'COMPLAINANT' ? 'Complainant' : 'Accused'}
            </Text>
          </View>
        </View>
      </View>
    </View>
  );
}

export const sectionPad = { paddingHorizontal: PAD };
