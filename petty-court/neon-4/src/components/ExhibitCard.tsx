import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import Svg, { Line, Path, Rect } from 'react-native-svg';
import { Exhibit } from '../data/types';
import { Colors, Fonts, Radii } from '../theme/tokens';
import { ReenactmentArt } from './CourtSeal';
import { pointsToSvgPath, renderSketchStampSvg } from './SketchCanvas';

interface ExhibitCardProps {
  exhibit: Exhibit;
  label?: string;
  compact?: boolean;
}

export const ExhibitCard: React.FC<ExhibitCardProps> = ({
  exhibit,
  label = 'EXHIBIT A',
  compact = false,
}) => {
  return (
    <View style={[styles.card, compact && styles.cardCompact]}>
      {/* Yellow masking tape accent at top center */}
      <View style={styles.tape} />

      <View style={styles.topRow}>
        <View style={styles.exhibitBadge}>
          <Text style={styles.exhibitBadgeText}>{label}</Text>
        </View>
        <Text style={styles.metaText}>
          {exhibit.kind === 'quote'
            ? `${exhibit.source} • ${exhibit.timestamp}`
            : exhibit.kind === 'sketch'
              ? 'FORENSIC SKETCH'
              : exhibit.takenAt}
        </Text>
      </View>

      {exhibit.kind === 'quote' && (
        <View style={styles.quoteWrap}>
          <Text style={styles.quoteMark}>“</Text>
          <Text style={[styles.quoteText, compact && { fontSize: 15 }]}>
            {exhibit.quote}
          </Text>
        </View>
      )}

      {exhibit.kind === 'sketch' && (
        <View style={styles.sketchFrame}>
          <Svg
            width="100%"
            height={compact ? 128 : 175}
            viewBox="0 0 320 205"
            preserveAspectRatio="xMidYMid meet"
          >
            <Rect width="320" height="205" fill="#FDFBF4" />
            {[40, 80, 120, 160, 200, 240, 280].map((x) => (
              <Line key={x} x1={x} y1={0} x2={x} y2={205} stroke="#E4ECEF" strokeWidth={0.9} />
            ))}
            {[41, 82, 123, 164].map((y) => (
              <Line key={y} x1={0} y1={y} x2={320} y2={y} stroke="#E4ECEF" strokeWidth={0.9} />
            ))}
            {exhibit.strokes.map((s, i) => (
              <Path
                key={i}
                d={pointsToSvgPath(s.points)}
                fill="none"
                stroke={s.color}
                strokeWidth={s.width}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ))}
            {exhibit.stamps.map((st) => renderSketchStampSvg(st))}
          </Svg>
          {exhibit.caption ? <Text style={styles.caption}>{exhibit.caption}</Text> : null}
        </View>
      )}

      {exhibit.kind === 'photo' && (
        <View style={styles.polaroid}>
          <View style={styles.photoBox}>
            {exhibit.uri ? (
              <Image source={{ uri: exhibit.uri }} style={styles.photoImg} resizeMode="cover" />
            ) : (
              <ReenactmentArt
                sceneId={exhibit.reenactmentId ?? 'empty_fries'}
                width={compact ? 250 : 290}
                height={compact ? 140 : 170}
              />
            )}
          </View>
          <Text style={styles.caption}>{exhibit.caption}</Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.paperWhite,
    borderWidth: 2,
    borderColor: Colors.ink,
    borderRadius: Radii.md,
    padding: 13,
    paddingTop: 15,
    position: 'relative',
    shadowColor: Colors.ink,
    shadowOffset: { width: 2, height: 3 },
    shadowOpacity: 0.9,
    shadowRadius: 0,
    elevation: 3,
  },
  cardCompact: {
    padding: 10,
    paddingTop: 12,
  },
  tape: {
    position: 'absolute',
    top: -8,
    alignSelf: 'center',
    width: 68,
    height: 15,
    backgroundColor: 'rgba(246, 220, 94, 0.88)',
    borderWidth: 1,
    borderColor: 'rgba(28, 22, 19, 0.25)',
    transform: [{ rotate: '-2deg' }],
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
    gap: 8,
  },
  exhibitBadge: {
    backgroundColor: Colors.highlighter,
    borderWidth: 1.5,
    borderColor: Colors.ink,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 4,
  },
  exhibitBadgeText: {
    fontFamily: Fonts.monoBold,
    fontSize: 10,
    color: Colors.ink,
    letterSpacing: 0.8,
  },
  metaText: {
    fontFamily: Fonts.mono,
    fontSize: 9.5,
    color: Colors.inkMuted,
    flexShrink: 1,
    textAlign: 'right',
  },
  quoteWrap: {
    backgroundColor: Colors.parchment,
    borderLeftWidth: 4,
    borderLeftColor: Colors.crimson,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 6,
  },
  quoteMark: {
    fontFamily: Fonts.displayBlack,
    fontSize: 28,
    lineHeight: 24,
    color: Colors.crimson,
    marginBottom: -4,
  },
  quoteText: {
    fontFamily: Fonts.displayItalic,
    fontSize: 16.5,
    lineHeight: 22,
    color: Colors.ink,
  },
  sketchFrame: {
    borderWidth: 1.5,
    borderColor: Colors.borderSoft,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: '#FDFBF4',
  },
  polaroid: {
    backgroundColor: '#FFFDF8',
    borderWidth: 1.5,
    borderColor: Colors.borderSoft,
    borderRadius: 6,
    padding: 7,
    paddingBottom: 9,
    alignItems: 'center',
  },
  photoBox: {
    width: '100%',
    borderRadius: 4,
    overflow: 'hidden',
    alignItems: 'center',
    backgroundColor: Colors.parchmentWarm,
  },
  photoImg: {
    width: '100%',
    height: 170,
  },
  caption: {
    fontFamily: Fonts.mono,
    fontSize: 11,
    color: Colors.inkSoft,
    textAlign: 'center',
    marginTop: 7,
    paddingHorizontal: 6,
  },
});
