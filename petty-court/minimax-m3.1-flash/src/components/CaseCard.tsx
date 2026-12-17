import React, { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import Avatar from './Avatar';
import Icon from './icons';
import { Paper, Label } from './ui';
import { palette, fonts, radius, space } from '@/core/theme';
import { caseStatusColor, caseStatusLabel, displayName, lookOf } from '@/core/derive';
import type { CaseRecord, Look } from '@/core/types';

function CaseCardImpl({
  c,
  onPress,
  meLook,
  meName,
}: {
  c: CaseRecord;
  onPress: () => void;
  meLook: Look;
  meName: string;
}) {
  const statusColor = caseStatusColor(c);
  const plaintiff = displayName(c.plaintiffId, meName);
  const defendant = displayName(c.defendantId, meName);

  return (
    <Pressable onPress={onPress} style={({ pressed }) => [{ opacity: pressed ? 0.9 : 1 }]}>
      <Paper style={styles.card}>
        <View style={[styles.edge, { backgroundColor: statusColor }]} />
        <View style={styles.row}>
          <Text style={styles.number}>{c.number}</Text>
          <View style={[styles.status, { borderColor: statusColor }]}>
            <Text style={[styles.statusText, { color: statusColor }]} numberOfLines={1}>
              {caseStatusLabel(c)}
            </Text>
          </View>
        </View>

        <Text style={styles.title}>{c.chargeTitle}</Text>
        {!!c.article && <Text style={styles.article}>{c.article}</Text>}

        <View style={styles.rule} />

        <View style={styles.parties}>
          <Avatar look={lookOf(c.plaintiffId, meLook)} size={30} />
          <View style={styles.partyText}>
            <Text style={styles.partyName} numberOfLines={1}>
              {plaintiff}
            </Text>
            <Text style={styles.partyRole}>PLAINTIFF</Text>
          </View>
          <Text style={styles.vs}>v.</Text>
          <View style={styles.partyText}>
            <Text style={styles.partyName} numberOfLines={1}>
              {defendant}
            </Text>
            <Text style={styles.partyRole}>DEFENDANT</Text>
          </View>
          <Avatar look={lookOf(c.defendantId, meLook)} size={30} />
        </View>

        {!!c.statement && (
          <View style={styles.quote}>
            <Text style={styles.quoteText} numberOfLines={3}>
              “{c.statement}”
            </Text>
          </View>
        )}

        <View style={styles.foot}>
          <View style={styles.evidenceTag}>
            <Icon
              name={c.evidence.kind === 'photo' ? 'camera' : c.evidence.kind === 'sketch' ? 'pen' : 'quote'}
              size={13}
              color={palette.ink2}
              strokeWidth={2.4}
            />
            <Text style={styles.evidenceText}>
              {c.evidence.kind === 'photo'
                ? 'PHOTOGRAPH'
                : c.evidence.kind === 'sketch'
                  ? 'WITNESS SKETCH'
                  : 'STATEMENT'}
            </Text>
          </View>
          {c.sentence && !c.sentence.served ? (
            <Text style={styles.serving}>SENTENCE SERVING</Text>
          ) : c.forgiven ? (
            <Text style={styles.forgiven}>SETTLED</Text>
          ) : null}
        </View>
      </Paper>
    </Pressable>
  );
}

export const CaseCard = memo(CaseCardImpl);
export default CaseCard;

const styles = StyleSheet.create({
  card: {
    padding: space(3.5),
    borderRadius: radius.lg,
    overflow: 'hidden',
    marginBottom: space(3),
  },
  edge: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space(2),
    marginBottom: space(1.5),
  },
  number: {
    fontFamily: fonts.bodyBlack,
    fontSize: 11,
    letterSpacing: 1.8,
    color: palette.mute2,
  },
  status: {
    borderWidth: 2,
    borderRadius: radius.pill,
    paddingHorizontal: space(2),
    paddingVertical: 2,
    flexShrink: 1,
  },
  statusText: {
    fontFamily: fonts.bodyBlack,
    fontSize: 9.5,
    letterSpacing: 1,
  },
  title: {
    fontFamily: fonts.display,
    fontSize: 23,
    color: palette.ink,
    lineHeight: 27,
  },
  article: {
    fontFamily: fonts.bodySemi,
    fontSize: 11.5,
    color: palette.mute2,
    marginTop: 2,
  },
  rule: {
    height: 2,
    marginVertical: space(2.5),
    backgroundColor: palette.paper3,
  },
  parties: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(1.5),
  },
  partyText: {
    flexShrink: 1,
  },
  partyName: {
    fontFamily: fonts.bodyBlack,
    fontSize: 13,
    color: palette.ink,
  },
  partyRole: {
    fontFamily: fonts.bodyBold,
    fontSize: 8.5,
    letterSpacing: 1.2,
    color: palette.mute2,
  },
  vs: {
    fontFamily: fonts.display,
    fontSize: 15,
    color: palette.mute2,
    paddingHorizontal: space(0.5),
  },
  quote: {
    marginTop: space(2.5),
    backgroundColor: palette.paper2,
    borderRadius: radius.sm,
    borderLeftWidth: 4,
    borderLeftColor: palette.red,
    padding: space(2),
  },
  quoteText: {
    fontFamily: fonts.bodySemi,
    fontSize: 13,
    color: palette.ink2,
    lineHeight: 18,
  },
  foot: {
    marginTop: space(2.5),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  evidenceTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(1),
  },
  evidenceText: {
    fontFamily: fonts.bodyBlack,
    fontSize: 9.5,
    letterSpacing: 1.1,
    color: palette.ink2,
  },
  serving: {
    fontFamily: fonts.bodyBlack,
    fontSize: 9.5,
    letterSpacing: 1.1,
    color: palette.red,
  },
  forgiven: {
    fontFamily: fonts.bodyBlack,
    fontSize: 9.5,
    letterSpacing: 1.1,
    color: palette.green,
  },
});
