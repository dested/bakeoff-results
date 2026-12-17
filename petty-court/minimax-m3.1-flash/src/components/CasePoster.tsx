import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import Svg, { Path, Rect } from 'react-native-svg';

import Avatar from './Avatar';
import Icon from './icons';
import { palette, fonts, radius, space } from '@/core/theme';
import { displayName, lookOf } from '@/core/derive';
import type { CaseRecord, Look } from '@/core/types';

export const POSTER_W = 330;
export const POSTER_H = 440;

export function CasePoster({
  c,
  meLook,
  meName,
}: {
  c: CaseRecord;
  meLook: Look;
  meName: string;
}) {
  const guilty = c.verdict?.guilty ?? false;
  const stampColor = guilty ? palette.red : palette.green;
  const plaintiff = displayName(c.plaintiffId, meName);
  const defendant = displayName(c.defendantId, meName);

  return (
    <View style={styles.poster}>
      <View style={styles.inner}>
        <View style={styles.head}>
          <View style={{ flex: 1 }}>
            <Text style={styles.wordmark}>THE DOCKET</Text>
            <Text style={styles.tagline}>THE COURT OF SMALL GRIEVANCES</Text>
          </View>
          <View style={styles.noBox}>
            <Text style={styles.noText}>{c.number}</Text>
          </View>
        </View>

        <View style={styles.rule} />

        <Text style={styles.charge} numberOfLines={2}>
          {c.chargeTitle}
        </Text>
        <Text style={styles.article} numberOfLines={1}>
          {c.article}
        </Text>

        <View style={styles.people}>
          <View style={styles.person}>
            <Avatar look={lookOf(c.plaintiffId, meLook)} size={54} mood="smug" ring={palette.line} ringWidth={3} />
            <Text style={styles.personName} numberOfLines={1}>
              {plaintiff}
            </Text>
            <Text style={styles.personRole}>PLAINTIFF</Text>
          </View>
          <Text style={styles.vs}>v.</Text>
          <View style={styles.person}>
            <Avatar
              look={lookOf(c.defendantId, meLook)}
              size={54}
              mood={guilty ? 'guilty' : 'happy'}
              ring={palette.line}
              ringWidth={3}
            />
            <Text style={styles.personName} numberOfLines={1}>
              {defendant}
            </Text>
            <Text style={styles.personRole}>DEFENDANT</Text>
          </View>
        </View>

        <View style={styles.stampWrap}>
          <View style={[styles.stamp, { borderColor: stampColor }]}>
            <Text style={[styles.stampText, { color: stampColor }]}>
              {guilty ? 'GUILTY' : 'NOT GUILTY'}
            </Text>
          </View>
        </View>

        {c.sentence ? (
          <View style={styles.sentenceBox}>
            <Text style={styles.sentenceLabel}>SENTENCE</Text>
            <Text style={styles.sentenceText} numberOfLines={3}>
              {c.sentence.text}
            </Text>
          </View>
        ) : null}

        {c.evidence.kind === 'sketch' ? (
          <View style={styles.sketchBox}>
            <Svg width="100%" height="100%" viewBox="0 0 320 120">
              <Rect x={0} y={0} width={320} height={120} fill={palette.cream} />
              {c.evidence.paths.map((d, i) => (
                <Path
                  key={i}
                  d={d}
                  stroke={palette.ink}
                  strokeWidth={4}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  fill="none"
                />
              ))}
            </Svg>
          </View>
        ) : c.evidence.kind === 'photo' ? (
          <View style={styles.photoBox}>
            <Image source={{ uri: c.evidence.uri }} style={styles.photo} contentFit="cover" />
          </View>
        ) : (
          <View style={styles.quoteBox}>
            <Text style={styles.quoteText} numberOfLines={2}>
              “{c.statement || c.evidence.text}”
            </Text>
          </View>
        )}

        <View style={styles.tally}>
          <Text style={styles.tallyText}>
            JURY: {c.verdict?.guiltyVotes ?? 0} GUILTY · {c.verdict?.innocentVotes ?? 0} NOT GUILTY
          </Text>
        </View>

        <View style={styles.foot}>
          <Icon name="scales" size={15} color={palette.mute2} strokeWidth={2.2} />
          <Text style={styles.footText} numberOfLines={1}>
            No appeal shall be heard for 24 hours. Posted in good faith.
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  poster: {
    width: POSTER_W,
    minHeight: POSTER_H,
    backgroundColor: palette.paper,
    borderWidth: 4,
    borderColor: palette.line,
    borderRadius: radius.lg,
    overflow: 'hidden',
  },
  inner: { flex: 1, padding: space(3.5) },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: space(2) },
  wordmark: {
    fontFamily: fonts.display,
    fontSize: 24,
    color: palette.ink,
    letterSpacing: 1.2,
    lineHeight: 26,
  },
  tagline: {
    fontFamily: fonts.bodyBlack,
    fontSize: 7.5,
    letterSpacing: 1.2,
    color: palette.red,
  },
  noBox: {
    borderWidth: 2,
    borderColor: palette.ink,
    borderRadius: radius.sm,
    paddingHorizontal: 6,
    paddingVertical: 3,
    backgroundColor: palette.paper2,
  },
  noText: { fontFamily: fonts.bodyBlack, fontSize: 10, letterSpacing: 1.2, color: palette.ink2 },
  rule: { height: 2, backgroundColor: palette.paper3, marginVertical: space(2) },
  charge: {
    fontFamily: fonts.display,
    fontSize: 25,
    color: palette.ink,
    lineHeight: 31,
    textAlign: 'center',
  },
  article: {
    fontFamily: fonts.bodySemi,
    fontSize: 9.5,
    color: palette.mute2,
    textAlign: 'center',
    marginTop: 5,
    marginBottom: 2,
  },
  people: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: space(2.5),
    gap: space(3),
  },
  person: { alignItems: 'center', width: 110 },
  personName: {
    fontFamily: fonts.bodyBlack,
    fontSize: 11.5,
    color: palette.ink,
    marginTop: 3,
  },
  personRole: {
    fontFamily: fonts.bodyBlack,
    fontSize: 7.5,
    letterSpacing: 1.2,
    color: palette.mute2,
  },
  vs: { fontFamily: fonts.display, fontSize: 15, color: palette.mute2 },
  stampWrap: { alignItems: 'center', marginTop: space(2.5) },
  stamp: {
    borderWidth: 4,
    borderRadius: 6,
    paddingHorizontal: space(4),
    paddingVertical: space(0.5),
    transform: [{ rotate: '-4deg' }],
  },
  stampText: { fontFamily: fonts.display, fontSize: 26, letterSpacing: 2 },
  sentenceBox: {
    marginTop: space(2.5),
    backgroundColor: palette.paper2,
    borderRadius: radius.sm,
    padding: space(2),
    borderLeftWidth: 4,
    borderLeftColor: palette.ink,
  },
  sentenceLabel: {
    fontFamily: fonts.bodyBlack,
    fontSize: 7.5,
    letterSpacing: 1.4,
    color: palette.mute2,
  },
  sentenceText: {
    fontFamily: fonts.bodyBold,
    fontSize: 11.5,
    color: palette.ink,
    lineHeight: 15,
    marginTop: 2,
  },
  sketchBox: {
    marginTop: space(2),
    height: 74,
    borderWidth: 2,
    borderColor: palette.paper3,
    borderRadius: radius.sm,
    overflow: 'hidden',
    backgroundColor: palette.cream,
  },
  photoBox: {
    marginTop: space(2),
    height: 74,
    borderWidth: 2,
    borderColor: palette.paper3,
    borderRadius: radius.sm,
    overflow: 'hidden',
  },
  photo: { width: '100%', height: '100%' },
  quoteBox: {
    marginTop: space(2),
    backgroundColor: palette.paper2,
    borderRadius: radius.sm,
    padding: space(2),
  },
  quoteText: {
    fontFamily: fonts.bodySemi,
    fontSize: 11,
    color: palette.ink2,
    lineHeight: 15,
    fontStyle: 'italic',
  },
  tally: { marginTop: space(2), alignItems: 'center' },
  tallyText: {
    fontFamily: fonts.bodyBlack,
    fontSize: 9,
    letterSpacing: 1.1,
    color: palette.ink2,
  },
  foot: {
    marginTop: 'auto',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(1.5),
    borderTopWidth: 2,
    borderTopColor: palette.paper3,
    paddingTop: space(2),
  },
  footText: {
    flex: 1,
    fontFamily: fonts.body,
    fontSize: 8.5,
    color: palette.mute2,
  },
});

export default CasePoster;
