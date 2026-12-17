import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, TextInput, View, useWindowDimensions } from 'react-native';
import Animated, { Easing, runOnJS, useAnimatedReaction, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { G, Path, Polygon, Text as SvgText } from 'react-native-svg';
import { Icon } from '@/art/icons';
import { Judge } from '@/art/Judge';
import { Stamp } from '@/art/Stamp';
import { haptics, music, sfx } from '@/audio';
import { CONTENT } from '@/content';
import { APPEAL_STYLES, appealOdds } from '@/engine/court';
import { checkText } from '@/engine/safety';
import { Rng } from '@/engine/rng';
import { ms } from '@/film/flag';
import { actions, getState, useStore } from '@/store/store';
import type { AppealRec } from '@/store/model';
import { C, F } from '@/theme';
import { Btn } from '@/ui/Btn';
import { noOutline } from '@/ui/noOutline';
import { Confetti } from '@/ui/Confetti';
import { Pop } from '@/ui/Pop';
import { Screen } from '@/ui/Screen';
import { Slam } from '@/ui/Slam';
import { T } from '@/ui/T';
import { Tap } from '@/ui/Tap';

const SEG: { o: AppealRec['outcome']; label: string; color: string; fg: string }[] = [
  { o: 'overturned', label: 'OVERTURNED', color: C.green, fg: C.ink },
  { o: 'upheld', label: 'UPHELD', color: C.plum3, fg: C.paper },
  { o: 'reduced', label: 'REDUCED', color: C.teal, fg: C.ink },
  { o: 'backfire', label: 'BACKFIRE', color: C.red, fg: C.white },
  { o: 'overturned', label: 'OVERTURNED', color: C.green, fg: C.ink },
  { o: 'upheld', label: 'UPHELD', color: C.plum3, fg: C.paper },
  { o: 'reduced', label: 'REDUCED', color: C.teal, fg: C.ink },
  { o: 'backfire', label: 'BACKFIRE', color: C.red, fg: C.white },
];

function Wheel({ size, rot }: { size: number; rot: SharedValue<number> }) {
  const r = size / 2;
  const st = useAnimatedStyle(() => ({ transform: [{ rotate: `${rot.value}deg` }] }));
  const n = SEG.length;
  const arc = (i: number) => {
    const a0 = ((i / n) * 360 - 90) * (Math.PI / 180);
    const a1 = (((i + 1) / n) * 360 - 90) * (Math.PI / 180);
    return `M${r} ${r} L${r + Math.cos(a0) * (r - 6)} ${r + Math.sin(a0) * (r - 6)} A${r - 6} ${r - 6} 0 0 1 ${r + Math.cos(a1) * (r - 6)} ${r + Math.sin(a1) * (r - 6)} Z`;
  };
  return (
    <View style={{ width: size, height: size + 22, alignItems: 'center' }}>
      <Animated.View style={[{ width: size, height: size, marginTop: 20 }, st]}>
        <Svg width={size} height={size}>
          {SEG.map((s, i) => (
            <G key={i}>
              <Path d={arc(i)} fill={s.color} stroke={C.ink} strokeWidth={4} strokeLinejoin="round" />
              <SvgText
                x={r + Math.cos((((i + 0.5) / n) * 360 - 90) * (Math.PI / 180)) * (r * 0.62)}
                y={r + Math.sin((((i + 0.5) / n) * 360 - 90) * (Math.PI / 180)) * (r * 0.62) + 4}
                fontFamily={F.display}
                fontSize={size * 0.05}
                fill={s.fg}
                textAnchor="middle"
                transform={`rotate(${((i + 0.5) / n) * 360} ${r + Math.cos((((i + 0.5) / n) * 360 - 90) * (Math.PI / 180)) * (r * 0.62)} ${r + Math.sin((((i + 0.5) / n) * 360 - 90) * (Math.PI / 180)) * (r * 0.62)})`}
              >
                {s.label}
              </SvgText>
            </G>
          ))}
          <G>
            <Path d={`M${r - 22} ${r} a22 22 0 1 0 44 0 a22 22 0 1 0 -44 0`} fill={C.gold} stroke={C.ink} strokeWidth={5} />
          </G>
        </Svg>
      </Animated.View>
      <View style={{ position: 'absolute', top: 0 }}>
        <Svg width={44} height={44}>
          <Polygon points="22,40 4,6 40,6" fill={C.gold} stroke={C.ink} strokeWidth={4} strokeLinejoin="round" />
        </Svg>
      </View>
    </View>
  );
}

export default function Appeal() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { width: winW, height: H } = useWindowDimensions();
  const W = Math.min(winW, 480);
  const c = useStore((s) => s.cases[id!]);
  const sen = useStore((s) => (c?.sentenceId ? s.sentences[c.sentenceId] : undefined));
  const [ground, setGround] = useState('');
  const [style, setStyle] = useState<AppealRec['style']>('technical');
  const [stage, setStage] = useState<'form' | 'wheel' | 'result'>(c?.appeal ? 'result' : 'form');
  const [result, setResult] = useState<AppealRec | null>(c?.appeal ?? null);
  const [err, setErr] = useState('');
  const [burst, setBurst] = useState(0);
  const rot = useSharedValue(0);
  const lastSeg = useRef(0);
  const grounds = useMemo(() => (c ? new Rng(c.id + 'g').shuffle(CONTENT.APPEAL_GROUNDS[c.category]).slice(0, 4) : []), [c?.id]);
  const custom = ground.length > 0 && !grounds.includes(ground);
  const odds = c ? appealOdds(getState(), c, style, custom) : null;

  const tick = () => {
    sfx.play('wheelTick', { volume: 0.6 });
    haptics.select();
  };
  useAnimatedReaction(
    () => Math.floor(rot.value / 45),
    (cur, prev) => {
      if (prev !== null && cur !== prev) runOnJS(tick)();
    },
  );

  useEffect(() => {
    music.play('suspense');
    return () => music.play('lobby');
  }, []);

  if (!c || !c.sentenceId) {
    return (
      <Screen>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <T f="display" size={22} color={C.gold}>
            NOTHING TO APPEAL
          </T>
          <Btn label="Back" onPress={() => router.back()} style={{ marginTop: 14 }} />
        </View>
      </Screen>
    );
  }

  const file = () => {
    const g = ground.trim() || grounds[0];
    if (custom) {
      const chk = checkText(g, { min: 3, max: 100 });
      if (!chk.ok) {
        setErr(chk.hint ?? '');
        sfx.play('buzzer');
        return;
      }
    }
    sfx.play('stamp');
    haptics.heavy();
    const rec = actions.fileAppeal(id!, g, style, custom);
    if (!rec) return;
    setResult(rec);
    setStage('wheel');
    // spin to a segment that matches the outcome
    const idxs = SEG.map((s, i) => (s.o === rec.outcome ? i : -1)).filter((i) => i >= 0);
    const seg = idxs[Math.floor(new Rng(id + 'w').next() * idxs.length)];
    const center = ((seg + 0.5) / SEG.length) * 360;
    const target = 360 * 6 - center;
    rot.value = 0;
    setTimeout(() => {
      sfx.play('whoosh');
      rot.value = withTiming(target, { duration: ms(5200), easing: Easing.out(Easing.cubic) });
    }, ms(500));
    setTimeout(() => {
      setStage('result');
      setBurst((b) => b + 1);
      const good = rec.outcome === 'overturned' || rec.outcome === 'reduced';
      sfx.play('gavel');
      haptics.heavy();
      if (rec.outcome === 'backfire') {
        sfx.play('buzzer');
        sfx.play('sadTrombone');
        haptics.error();
      } else if (good) {
        sfx.play('fanfare');
        haptics.success();
      } else sfx.play('groan');
    }, ms(5900));
  };

  const R = result;
  const colors = R?.outcome === 'overturned' ? C.green : R?.outcome === 'reduced' ? C.teal : R?.outcome === 'upheld' ? C.plum4 : C.red;
  const wheelSize = Math.min(W - 60, 330);
  const judgeMood = !R ? 'neutral' : R.outcome === 'backfire' ? 'angry' : R.outcome === 'upheld' ? 'smug' : 'shock';
  const pct = (n: number) => `${Math.round(n * 100)}%`;
  const stamp = R?.outcome === 'overturned' ? 'OVERTURNED' : R?.outcome === 'reduced' ? 'REDUCED' : R?.outcome === 'upheld' ? 'UPHELD' : 'BACKFIRE';

  return (
    <Screen
      scroll
      bottomPad={24}
      contentStyle={{ paddingHorizontal: 16 }}
      overlay={stage === 'result' && burst ? <Confetti kind={R?.outcome === 'backfire' || R?.outcome === 'upheld' ? 'ash' : 'party'} w={W} h={H} burstKey={burst} count={46} /> : null}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 8 }}>
        <Tap onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: C.plum3, borderWidth: 3, borderColor: C.ink, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="arrow-left" size={21} color={C.paper} />
        </Tap>
        <View>
          <T f="display" size={22} color={C.gold}>
            COURT OF APPEALS
          </T>
          <T f="marker" size={13} color={C.mute}>
            "{c.title}", the appeal. Same Judge. New hat.
          </T>
        </View>
      </View>

      {stage === 'form' ? (
        <View style={{ gap: 12 }}>
          <View style={{ backgroundColor: C.gold, borderRadius: 14, borderWidth: 3, borderColor: C.ink, padding: 12 }}>
            <T f="uiHeavy" size={11} color={C.ink} upper ls={1}>
              You are appealing
            </T>
            <T f="marker" size={17} color={C.ink} lh={22}>
              {sen?.text}
            </T>
          </View>
          <T f="uiHeavy" size={13} color={C.mute} upper ls={1.2}>
            1 · Grounds for appeal
          </T>
          <View style={{ gap: 8 }}>
            {grounds.map((g) => (
              <Tap key={g} film="appeal.ground" onPress={() => setGround(g)} sound="tick" style={{ backgroundColor: ground === g ? C.gold : C.plum2, borderRadius: 14, borderWidth: 3, borderColor: C.ink, padding: 10 }}>
                <T f="uiBold" size={15} color={ground === g ? C.ink : C.paper}>
                  {g}
                </T>
              </Tap>
            ))}
            <TextInput
              value={custom ? ground : ''}
              onChangeText={(t) => { setGround(t); setErr(''); }}
              placeholder="...or write your own (a little better odds)"
              placeholderTextColor="#8A74AE"
              maxLength={100}
              style={{ backgroundColor: C.paper, borderRadius: 14, borderWidth: 3, borderColor: C.ink, paddingHorizontal: 12, height: 46, fontFamily: F.type, fontSize: 15, color: C.ink, ...noOutline }}
            />
            {err ? (
              <T f="uiBold" size={12} color={C.pink}>
                {err}
              </T>
            ) : null}
          </View>
          <T f="uiHeavy" size={13} color={C.mute} upper ls={1.2}>
            2 · Style
          </T>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {APPEAL_STYLES.map((st) => (
              <Tap key={st.id} film={`appeal.style.${st.id}`} onPress={() => setStyle(st.id)} sound="pop" wrapStyle={{ flex: 1 }} style={{ backgroundColor: style === st.id ? C.gold : C.plum2, borderRadius: 14, borderWidth: 3, borderColor: C.ink, padding: 10, minHeight: 112 }}>
                <T f="display" size={15} color={style === st.id ? C.ink : C.paper}>
                  {st.label}
                </T>
                <T f="ui" size={11} color={style === st.id ? C.ink : C.mute} lh={14} style={{ marginTop: 2 }}>
                  {st.sub}
                </T>
              </Tap>
            ))}
          </View>
          {odds ? (
            <View style={{ backgroundColor: C.plum2, borderRadius: 14, borderWidth: 2.5, borderColor: C.plum3, padding: 10 }}>
              <T f="uiHeavy" size={11} color={C.mute} upper ls={1}>
                The honest odds ({style})
              </T>
              <View style={{ flexDirection: 'row', height: 22, borderRadius: 11, overflow: 'hidden', borderWidth: 2.5, borderColor: C.ink, marginTop: 6 }}>
                <View style={{ flex: odds.overturned, backgroundColor: C.green }} />
                <View style={{ flex: odds.reduced, backgroundColor: C.teal }} />
                <View style={{ flex: odds.upheld, backgroundColor: C.plum4 }} />
                <View style={{ flex: odds.backfire, backgroundColor: C.red }} />
              </View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 }}>
                <T f="uiBold" size={11} color={C.green}>
                  Overturned {pct(odds.overturned)}
                </T>
                <T f="uiBold" size={11} color={C.teal}>
                  Reduced {pct(odds.reduced)}
                </T>
                <T f="uiBold" size={11} color={C.mute}>
                  Upheld {pct(odds.upheld)}
                </T>
                <T f="uiBold" size={11} color={'#FF8A80'}>
                  Backfire {pct(odds.backfire)}
                </T>
              </View>
            </View>
          ) : null}
          <Btn label="File the appeal" size="xl" tone="red" icon="scales" film="appeal.file" onPress={file} />
          <T f="ui" size={12} color={C.mute2} center>
            Appeals can backfire. That is not a bug. That is the law.
          </T>
        </View>
      ) : (
        <View style={{ alignItems: 'center', gap: 10 }}>
          <Judge mood={judgeMood} size={130} />
          {stage === 'wheel' ? (
            <>
              <T f="display" size={20} color={C.gold} center>
                THE WHEEL OF APPEALS
              </T>
              <Wheel size={wheelSize} rot={rot} />
            </>
          ) : R ? (
            <>
              <Slam rot={-5} from={3.2}>
                <Stamp text={stamp} color={colors === C.plum4 ? C.plum3 : colors} width={Math.min(W - 40, 340)} />
              </Slam>
              {R.headline ? (
                <T f="display" size={20} color={C.red} center>
                  {R.headline.toUpperCase()}
                </T>
              ) : null}
              <View style={{ backgroundColor: C.paper, borderRadius: 14, borderWidth: 3, borderColor: C.ink, padding: 14, width: '100%' }}>
                <T f="uiBold" size={16} color={C.ink} lh={21}>
                  {R.text}
                </T>
                <T f="ui" size={13} color={C.plum3} style={{ marginTop: 6 }}>
                  {R.outcome === 'overturned'
                    ? 'The sentence is wiped. The Judge will never speak of this.'
                    : R.outcome === 'reduced'
                      ? 'You have a smaller sentence now. Check the docket.'
                      : R.outcome === 'upheld'
                        ? 'Same sentence. At least you got to say it out loud.'
                        : 'Extra sentence added to the docket. The Judge was warned about this.'}
                </T>
              </View>
              <Btn label="Back to the docket" tone="gold" size="lg" film="appeal.back" onPress={() => router.replace('/')} />
            </>
          ) : null}
        </View>
      )}
    </Screen>
  );
}
