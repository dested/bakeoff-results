import { useRouter } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { TapRing } from '../components/TapRing';
import { colors, fonts } from '../lib/theme';
import { getTapTarget, subscribeTapTargets } from './taps';
import { trigger } from './triggers';
import { playSound, unlockAudio, warmAudio } from './audio';
import * as Haptics from './haptics';
import { useStore } from './store';
import { crimes } from './content';
import type { Case, Evidence } from './types';

type TapId = string;

const fryStrokes: number[][] = [
  [20, 140, 28, 110, 34, 70, 40, 40, 48, 60, 52, 100, 58, 130],
  [70, 145, 76, 112, 82, 78, 90, 52, 98, 82, 104, 118, 110, 142],
  [124, 148, 130, 118, 138, 86, 148, 62, 158, 92, 164, 122, 170, 146],
  [30, 150, 60, 152, 100, 150, 150, 152, 190, 148],
];

export function FilmDirector() {
  const router = useRouter();
  const { dispatch } = useStore();
  const [tap, setTap] = useState<{ id: TapId; label: string } | null>(null);
  const [caption, setCaption] = useState<string>('');
  const [, setTick] = useState(0);
  const timers = useRef<number[]>([]);
  const caseId = useRef('filmcase01');

  useEffect(() => {
    const unsub = subscribeTapTargets(() => setTick((t) => t + 1));
    return unsub;
  }, []);

  useEffect(() => {
    return () => timers.current.forEach((t) => clearTimeout(t));
  }, []);

  useEffect(() => {
    let cancelled = false;
    const later = (ms: number, fn: () => void) => {
      const t = setTimeout(() => {
        if (!cancelled) fn();
      }, ms);
      timers.current.push(t);
    };

    const seed = () => {
      dispatch({ type: 'set_film', on: true });
      const now = Date.now();
      const seedCases: Case[] = [
        {
          id: 'filmseed1',
          createdAt: now - 86400000 * 3,
          category: 'time',
          crimeId: 'five_minutes',
          title: 'Was "five minutes away" for forty',
          charge: 'That the accused maintained a position of five minutes for a period in excess of half an hour.',
          plaintiffId: 'rosa',
          accusedId: 'tessa',
          evidence: { kind: 'sentence', text: 'I stood outside the cinema holding two tickets like a Victorian ghost.' },
          phase: 'served',
          plea: 'Time is a construct and I am a free person inside it.',
          votes: [],
          verdict: 'guilty',
          sentenceId: 's_five_minute_fine',
          sentenceText: 'For a week, must arrive five minutes early to everything and say "I am early" out loud.',
          servingsDone: 2,
          appealCount: 0,
          notes: ['Arrived early. Said it. The group chat found it unsettling. Good.'],
        },
        {
          id: 'filmseed2',
          createdAt: now - 86400000,
          category: 'property',
          crimeId: 'charger_march',
          title: 'Has had your charger since March',
          charge: 'That the accused took possession of the charger in March and has retained it through a season change.',
          plaintiffId: 'you',
          accusedId: 'marcus',
          evidence: { kind: 'sentence', text: 'The outlet is empty. The outlet has been empty since the spring.' },
          phase: 'serving',
          plea: 'It is not your charger. It is the charger.',
          votes: [],
          verdict: 'guilty',
          sentenceId: 's_charger_funeral',
          sentenceText: 'Must return the charger in person, gift-wrapped, with a handwritten apology to the cable.',
          servingsDone: 1,
          appealCount: 0,
          notes: ['Wrapped the charger in newspaper. Wrote "I am sorry I was not your home".'],
        },
      ];
      seedCases.forEach((c) => dispatch({ type: 'seed_case', c }));
    };

    const fireTap = (id: TapId, label: string, at: number, hold = 700) => {
      later(at, () => {
        setTap({ id, label });
        void playSound('pop', { volume: 0.55 });
        Haptics.tapLight();
      });
      later(at + hold, () => setTap(null));
    };

    seed();

    void warmAudio();
    unlockAudio();

    later(200, () => {
      void playSound('gavel_double', { volume: 0.55 });
      setCaption('A group chat. A crime. A court.');
    });

    later(1600, () => {
      setCaption('Somebody ate the fries.');
    });

    fireTap('file-case', 'TAKE SOMEONE TO COURT', 2200, 900);

    later(3200, () => {
      void playSound('whoosh', { volume: 0.45 });
      setCaption('File it. Thirty seconds. No account.');
      dispatch({ type: 'draft_reset' });
      router.push('/file');
    });

    later(4200, () => {
      dispatch({ type: 'draft_category', category: 'food' });
      void playSound('pop', { volume: 0.45 });
    });

    fireTap('cat-food', 'FOOD', 4000, 700);

    later(5200, () => {
      const crime = crimes.find((c) => c.id === 'fries_plate')!;
      dispatch({ type: 'draft_crime', crimeId: crime.id });
      void playSound('pop', { volume: 0.5 });
      setCaption('The charge: fries, eaten off the plate.');
    });

    fireTap('crime-fries_plate', 'THE CRIME', 5000, 900);

    later(6800, () => {
      const ev: Evidence = { kind: 'drawing', strokes: fryStrokes };
      dispatch({ type: 'draft_evidence', evidence: ev });
      void playSound('scribble', { volume: 0.55 });
      setCaption('Evidence: drawn with a finger. Exhibit A.');
    });

    fireTap('evidence-draw', 'DRAW', 6500, 800);

    later(8600, () => {
      dispatch({ type: 'draft_accused', accusedId: 'priya' });
      void playSound('pop', { volume: 0.5 });
      Haptics.tapMedium();
      setCaption('The accused: Priya "The Ferret" Kapoor.');
    });

    fireTap('accused-priya', 'THE ACCUSED', 8300, 900);

    later(10000, () => {
      void playSound('gavel_double', { volume: 0.8 });
      Haptics.tapHeavy();
      setCaption('Court is in session.');
      const id = caseId.current;
      dispatch({ type: 'file_case', caseId: id, at: Date.now() });
      later(280, () => router.push(`/trial/${id}`));
    });

    fireTap('submit-case', 'FILE THE CASE', 9700, 900);

    later(13200, () => {
      setCaption('The accused answers back.');
      void playSound('pop', { volume: 0.35 });
    });

    later(19000, () => {
      setCaption('Your friends are the jury.');
    });

    later(24500, () => {
      setCaption('They cannot resist commenting.');
    });

    fireTap('open-verdict', 'THE VERDICT', 29000, 1100);

    later(29200, () => {
      trigger('open-verdict');
    });

    later(30200, () => {
      setCaption('Order in the court.');
      void playSound('sting', { volume: 0.6 });
    });

    later(33400, () => {
      setCaption('GUILTY.');
    });

    later(37200, () => {
      void playSound('whoosh', { volume: 0.4 });
      setCaption('The sentence is silly and it will be served.');
    });

    fireTap('see-sentence', 'SEE THE SENTENCE', 36800, 900);

    later(38200, () => {
      router.push(`/sentence/${caseId.current}`);
    });

    later(41200, () => {
      setCaption('Serving it. Kevin the pigeon is watching.');
    });

    fireTap('serve-tick', 'SERVING', 42000, 800);

    later(42800, () => {
      dispatch({ type: 'tick_serving', caseId: caseId.current });
      void playSound('pop', { volume: 0.5 });
    });

    later(44400, () => {
      dispatch({ type: 'tick_serving', caseId: caseId.current });
      void playSound('pop', { volume: 0.5 });
      setTimeout(() => {
        dispatch({ type: 'finish_serving', caseId: caseId.current });
        void playSound('chime', { volume: 0.7 });
      }, 320);
    });

    later(45600, () => {
      setCaption('Served. Now make the poster.');
    });

    fireTap('make-poster', 'MAKE THE POSTER', 46500, 900);

    later(46800, () => {
      trigger('show-share');
      void playSound('chime', { volume: 0.65 });
    });

    later(51000, () => {
      setCaption('PETTY. Justice for fries.');
    });

    later(54000, () => {
      setCaption('Take someone to court tonight.');
    });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pos = tap ? getTapTarget(tap.id) : null;
  const fallback = tap ? fallbackPos(tap.id) : null;
  const x = pos?.x ?? fallback?.x ?? 215;
  const y = pos?.y ?? fallback?.y ?? 400;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {tap ? <TapRing x={x} y={y} active /> : null}
      {caption ? (
        <Animated.View key={caption} entering={FadeIn.duration(400)} exiting={FadeOut.duration(300)} style={styles.captionWrap}>
          <View style={styles.captionBox}>
            <Text style={styles.caption}>{caption}</Text>
          </View>
        </Animated.View>
      ) : null}
    </View>
  );
}

function fallbackPos(id: string): { x: number; y: number } {
  switch (id) {
    case 'file-case':
      return { x: 215, y: 250 };
    case 'submit-case':
      return { x: 215, y: 820 };
    case 'cat-food':
      return { x: 70, y: 420 };
    case 'crime-fries_plate':
      return { x: 215, y: 520 };
    case 'evidence-draw':
      return { x: 215, y: 700 };
    case 'accused-priya':
      return { x: 60, y: 860 };
    case 'open-verdict':
      return { x: 215, y: 800 };
    case 'see-sentence':
      return { x: 215, y: 760 };
    case 'serve-tick':
      return { x: 215, y: 700 };
    case 'make-poster':
      return { x: 215, y: 760 };
    default:
      return { x: 215, y: 400 };
  }
}

const styles = StyleSheet.create({
  captionWrap: {
    position: 'absolute',
    left: 18,
    right: 18,
    bottom: 48,
  },
  captionBox: {
    backgroundColor: 'rgba(26,15,10,0.82)',
    borderRadius: 999,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderWidth: 1.5,
    borderColor: 'rgba(226,169,59,0.55)',
    alignSelf: 'center',
  },
  caption: {
    fontFamily: fonts.bodyBold,
    fontSize: 13.5,
    color: colors.cream,
    letterSpacing: 0.3,
    textAlign: 'center',
  },
});
