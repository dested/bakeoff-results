// Things that happen on top of whatever screen you are on:
// the screen taking a hit, a friend serving you papers, the bailiff clearing his throat.
import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { FadeIn, FadeOut, SlideInLeft, SlideInUp, SlideOutUp, ZoomIn, useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, usePathname } from 'expo-router';
import { C, OUTLINE } from '@/theme';
import { BAILIFF } from '@/content/court';
import { Avatar, Bailiff, Icon, LogoMark } from '@/art';
import { Face } from './Face';
import { Btn, Card, Press, Stamp, T } from './kit';
import { useW } from './layout';
import { caseTitle, docketNo, label, quoted } from '@/engine/sim';
import { S, UI, on } from '@/engine/store';
import { loop, play, stop } from '@/sound';
import { haptic } from '@/haptics';
import { FILM } from '@/film/targets';

/** Wraps the whole app. `haptic('slam')` kicks it — the visible half of a haptic. */
export function ShakeView({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  useEffect(
    () =>
      on('shake', (power: number) => {
        const p = Math.max(0.1, Math.min(1, power ?? 0.5)) * 13;
        x.value = withSequence(withTiming(-p, { duration: 35 }), withTiming(p * 0.8, { duration: 55 }), withTiming(-p * 0.5, { duration: 55 }), withTiming(p * 0.25, { duration: 55 }), withTiming(0, { duration: 60 }));
        y.value = withSequence(withTiming(p * 0.7, { duration: 40 }), withTiming(-p * 0.4, { duration: 60 }), withTiming(p * 0.2, { duration: 60 }), withTiming(0, { duration: 70 }));
      }),
    [x, y],
  );
  const a = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }, { translateY: y.value }] }));
  return <Animated.View style={[style, a]}>{children}</Animated.View>;
}

interface Toast {
  key: number;
  who: 'bailiff' | 'jury' | 'ready';
  title: string;
  text: string;
  caseId?: string;
}

export function Overlays() {
  const ins = useSafeAreaInsets();
  const W = useW();
  const path = usePathname();
  const pathRef = useRef(path);
  pathRef.current = path;
  const [toast, setToast] = useState<Toast | null>(null);
  const [summons, setSummons] = useState<string | null>(null);
  const hide = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const show = (t: Omit<Toast, 'key'>, sound: 'ding' | 'snail' = 'ding') => {
      // never over a verdict, an open sheet or the filing wizard: the docket will still be there afterwards
      if (FILM.on || UI.showOpen || UI.sheets > 0 || pathRef.current.startsWith('/file')) return;
      if (t.caseId && pathRef.current.includes(t.caseId)) return; // you are already looking at it
      if (hide.current) clearTimeout(hide.current);
      setToast({ ...t, key: Date.now() });
      play(sound, { volume: 0.8 });
      haptic('select');
      hide.current = setTimeout(() => setToast(null), 5200);
    };
    const offs = [
      on('summons', (id: string) => {
        if (FILM.on) return;
        const serve = () => {
          if (UI.showOpen || UI.sheets > 0 || pathRef.current.startsWith('/file')) {
            setTimeout(serve, 1500);
            return;
          }
          setSummons(id);
          play('summons');
          haptic('warn');
        };
        serve();
      }),
      on('juryDuty', (id: string) => {
        const c = S.cases[id];
        if (c) show({ who: 'jury', title: 'Jury duty', text: `${caseTitle(c)}: ${c.charge}. Your vote is needed.`, caseId: id });
      }),
      on('ready', (id: string) => {
        const c = S.cases[id];
        if (c) show({ who: 'ready', title: 'The jury is back', text: `${caseTitle(c)}. The verdict is waiting for you.`, caseId: id });
      }),
      on('toast', (p: { who: 'bailiff'; text: string; caseId?: string }) => show({ who: 'bailiff', title: 'Bailiff Mo', text: p.text, caseId: p.caseId }, 'snail')),
    ];
    return () => offs.forEach((f) => f());
  }, []);

  // the court's theme tune plays wherever there is paperwork (filing, docket, records, rules) and
  // makes way for the room itself inside a trial. (The film conducts its own music.)
  const inCourt = path.startsWith('/case');
  useEffect(() => {
    if (FILM.on) return;
    if (inCourt) stop('theme', 500);
    else loop('theme', { volume: 0.3, fadeMs: 1200 });
  }, [inCourt]);

  const sc = summons ? S.cases[summons] : undefined;
  return (
    <>
      {toast ? (
        <Animated.View key={toast.key} entering={SlideInUp.springify().mass(1).stiffness(100).damping(15)} exiting={SlideOutUp.duration(200)} style={{ position: 'absolute', left: 10, right: 10, top: Math.max(ins.top, 8) + 58, zIndex: 80 }}>
          <Press
            onPress={() => {
              setToast(null);
              if (toast.caseId) router.push(`/case/${toast.caseId}`);
            }}
            sound="pop"
            scaleTo={0.97}>
            <Card style={{ padding: 10, flexDirection: 'row', alignItems: 'center', gap: 10 }} color={toast.who === 'bailiff' ? '#D8F7EA' : C.yellow} radius={18}>
              {toast.who === 'bailiff' ? <Bailiff size={46} /> : <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center' }}><Icon name={toast.who === 'jury' ? 'people' : 'gavel'} size={24} color={C.yellow} /></View>}
              <View style={{ flex: 1 }}>
                <T v="label">{toast.title}</T>
                <T v="bold" size={13.5} numberOfLines={3}>
                  {toast.text}
                </T>
              </View>
              <Icon name="chevron" size={18} color={C.ink} />
            </Card>
          </Press>
        </Animated.View>
      ) : null}

      {sc ? (
        <Animated.View entering={FadeIn.duration(160)} exiting={FadeOut.duration(160)} style={[StyleSheet.absoluteFill, { zIndex: 90, backgroundColor: 'rgba(18,14,34,0.86)', justifyContent: 'center', padding: 22 }]}>
          <Animated.View entering={ZoomIn.springify().mass(1).stiffness(100).damping(11)}>
            <Card color={C.paper} style={{ padding: 18 }}>
              <View style={{ alignItems: 'center' }}>
                <Stamp text="YOU'VE BEEN SERVED" color={C.red} size={W < 400 ? 16.5 : 21} rotate={-4} style={{ alignSelf: 'center' }} />
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 14 }}>
                <Face id={sc.plaintiff} size={66} mood="angry" />
                <View style={{ flex: 1 }}>
                  <T v="label" color={C.muted}>
                    {docketNo(sc)} · {caseTitle(sc)}
                  </T>
                  <T v="display" size={sc.charge.length > 22 ? 19 : 23}>
                    {sc.charge}
                  </T>
                </View>
              </View>
              <View style={{ backgroundColor: C.card, borderRadius: 14, borderWidth: 2.5, borderColor: C.ink, padding: 10, marginTop: 12 }}>
                <T v="label" color={C.muted}>
                  {label(sc.plaintiff)} alleges
                </T>
                <T v="bold" size={15}>
                  {quoted(sc.chip)}
                </T>
              </View>
              <Animated.View entering={SlideInLeft.delay(250).springify().mass(1).stiffness(100).damping(15)} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12 }}>
                <Bailiff size={52} />
                <T v="type" size={13} style={{ flex: 1 }}>
                  {BAILIFF.summons[sc.no % BAILIFF.summons.length]}
                </T>
              </Animated.View>
              <Btn label="FACE THE COURT" icon="gavel" size="lg" color={C.yellow} wide style={{ marginTop: 14 }} filmId="summons-go" onPress={() => { const id = sc.id; setSummons(null); router.push(`/case/${id}`); }} />
              <Btn label="Later. It will keep." size="sm" color={C.card} wide style={{ marginTop: 9 }} sound="unpop" onPress={() => setSummons(null)} />
            </Card>
          </Animated.View>
        </Animated.View>
      ) : null}
    </>
  );
}

/** The curtain-raiser: under two seconds, then out of the way. */
export function Curtain({ onDone }: { onDone: () => void }) {
  const [gone, setGone] = useState(false);
  useEffect(() => {
    const t1 = setTimeout(() => {
      play('gavel', { volume: 0.9 });
      haptic('thud');
    }, 380);
    const t2 = setTimeout(() => setGone(true), 1250);
    const t3 = setTimeout(onDone, 1500);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (gone) return null;
  return (
    <Animated.View exiting={SlideOutUp.duration(260)} style={[StyleSheet.absoluteFill, { zIndex: 100, backgroundColor: C.yellow, alignItems: 'center', justifyContent: 'center' }]}>
      <Animated.View entering={ZoomIn.delay(120).springify().mass(1).stiffness(100).damping(9)} style={{ alignItems: 'center' }}>
        <LogoMark size={128} />
        <T v="display" size={44} style={{ marginTop: 14, letterSpacing: 1 }}>
          TINY CLAIMS
        </T>
        <View style={{ backgroundColor: C.ink, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 4, marginTop: 6 }}>
          <T v="type" size={14} color={C.yellow}>
            The lowest court in the land
          </T>
        </View>
      </Animated.View>
    </Animated.View>
  );
}
