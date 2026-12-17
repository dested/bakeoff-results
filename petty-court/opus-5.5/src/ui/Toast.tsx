import { router, usePathname } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Face } from '@/art/Face';
import { Judge } from '@/art/Judge';
import { sfx } from '@/audio/sfx';
import { chargeTitle } from '@/engine/world';
import { nameOf } from '@/engine/text';
import type { PersonId } from '@/engine/types';
import { getViewing, getWorld, onWorldEvent } from '@/store/store';
import { haptic } from './feedback';
import { ND, Txt } from './kit';
import { BORDER, C } from './theme';

interface ToastMsg {
  key: number;
  who: PersonId | 'judge';
  title: string;
  body: string;
  caseId?: string;
  color: string;
}

let push: ((t: Omit<ToastMsg, 'key'>) => void) | null = null;
let holding = false;
let currentPath = '/';
let held: Omit<ToastMsg, 'key'> | null = null;
export function toast(t: Omit<ToastMsg, 'key'>) {
  if (holding) {
    held = t; // the latest news waits for the show to finish
    return;
  }
  push?.(t);
}

/** Nothing interrupts the verdict show: banners wait, and the latest one plays when it's over. */
export function holdToasts(on: boolean) {
  holding = on;
  if (!on && held) {
    const t = held;
    held = null;
    setTimeout(() => push?.(t), 700);
  }
}

export function ToastHost() {
  const insets = useSafeAreaInsets();
  const [msg, setMsg] = useState<ToastMsg | null>(null);
  const y = useRef(new Animated.Value(-240)).current;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const path = usePathname();
  const firstPath = useRef(true);

  // a banner belongs to the screen it arrived on: moving on clears it
  useEffect(() => {
    currentPath = path;
    if (firstPath.current) {
      firstPath.current = false;
      return;
    }
    if (timer.current) clearTimeout(timer.current);
    Animated.timing(y, { toValue: -240, duration: 160, useNativeDriver: ND }).start(({ finished }) => finished && setMsg(null));
  }, [path, y]);

  useEffect(() => {
    let k = 0;
    push = (t) => {
      setMsg({ ...t, key: ++k });
      sfx('notify');
      haptic('medium');
      y.setValue(-240);
      Animated.spring(y, { toValue: 0, useNativeDriver: ND, speed: 14, bounciness: 10 }).start();
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => Animated.timing(y, { toValue: -240, duration: 260, useNativeDriver: ND }).start(({ finished }) => finished && setMsg(null)), 4200);
    };
    const off = onWorldEvent((e) => {
      const w = getWorld();
      const c = 'caseId' in e ? w.cases.find((x) => x.id === e.caseId) : undefined;
      if (!c) return;
      if (e.type === 'summons' && currentPath === '/' && !holding) {
        // the docket already shows the summons card; just make the noise
        sfx('notify');
        haptic('medium');
      } else if (e.type === 'summons') {
        toast({ who: c.plaintiff, title: `${nameOf(c.plaintiff)} is taking you to court`, body: chargeTitle(c), caseId: c.id, color: C.red });
      } else if (e.type === 'proof') {
        toast({ who: c.defendant, title: `${nameOf(c.defendant)} says the sentence is served`, body: 'Proof submitted. Inspect it.', caseId: c.id, color: C.green });
      } else if (e.type === 'accepted' && c.defendant === 'you') {
        toast({ who: c.plaintiff, title: `${nameOf(c.plaintiff)} accepted your proof`, body: 'Sentence served. You are free.', caseId: c.id, color: C.green });
      } else if (e.type === 'appealResolved' && (c.plaintiff === 'you' || c.defendant === 'you') && getViewing() !== c.id) {
        const o = c.appeal?.outcome;
        toast({
          who: 'judge',
          title: o === 'overturned' ? 'Appeal: OVERTURNED' : o === 'backfired' ? 'Appeal: BACKFIRED' : 'Appeal: UPHELD',
          body: `${caseTitle(c.plaintiff, c.defendant)} · ${chargeTitle(c)}`,
          caseId: c.id,
          color: o === 'overturned' ? C.green : C.red,
        });
      } else if (e.type === 'juryDone' && (c.plaintiff === 'you' || c.defendant === 'you') && getViewing() !== c.id) {
        toast({ who: 'judge', title: 'The jury is back', body: `${caseTitle(c.plaintiff, c.defendant)} · hear the verdict`, caseId: c.id, color: C.mustard });
      } else if (e.type === 'appealFiled' && c.plaintiff === 'you' && getViewing() !== c.id) {
        toast({ who: c.defendant, title: `${nameOf(c.defendant)} has appealed`, body: 'Double or nothing. The Court of Appeal is sitting.', caseId: c.id, color: C.lilac });
      } else if (e.type === 'mercy' && getViewing() !== c.id) {
        toast({ who: c.plaintiff, title: e.granted ? `${nameOf(c.plaintiff)} showed mercy` : `${nameOf(c.plaintiff)} said no`, body: e.granted ? 'Sentence lifted. Go and be good.' : `Your sentence stands: ${c.sentence?.short ?? ''}`, caseId: c.id, color: e.granted ? C.green : C.red });
      } else if (e.type === 'nag' && getViewing() !== c.id) {
        toast({ who: c.plaintiff, title: `${nameOf(c.plaintiff)}: ${e.text}`, body: `Your sentence: ${c.sentence?.short ?? ''}`, caseId: c.id, color: C.red });
      } else if (e.type === 'npcCase' && !getViewing()) {
        toast({ who: c.plaintiff, title: `${caseTitle(c.plaintiff, c.defendant)}`, body: `${chargeTitle(c)}. You’re on the jury.`, caseId: c.id, color: C.blue });
      }
    });
    return () => {
      push = null;
      off();
    };
  }, [y]);

  if (!msg) return null;
  return (
    // sits below the screen headers, so it never covers a back button or a status pill
    <Animated.View style={{ position: 'absolute', left: 12, right: 12, top: insets.top + 62, transform: [{ translateY: y }], zIndex: 50 }}>
      <Pressable
        onPress={() => {
          Animated.timing(y, { toValue: -240, duration: 200, useNativeDriver: ND }).start(({ finished }) => finished && setMsg(null));
          if (msg.caseId) router.push(`/case/${msg.caseId}`);
        }}>
        <View style={{ paddingRight: 4, paddingBottom: 4 }}>
          <View style={{ position: 'absolute', left: 4, top: 4, right: 0, bottom: 0, backgroundColor: C.ink, borderRadius: 18 }} />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.card, borderRadius: 18, borderWidth: BORDER, borderColor: C.ink, padding: 10, borderLeftWidth: 10, borderLeftColor: msg.color }}>
            {msg.who === 'judge' ? <Judge size={44} pose="stern" /> : <Face id={msg.who} size={44} mood={msg.color === C.red ? 'angry' : 'happy'} />}
            <View style={{ flex: 1 }}>
              <Txt v="black" size={15} numberOfLines={1}>
                {msg.title}
              </Txt>
              <Txt v="ui" size={13} color={C.ink2} numberOfLines={1}>
                {msg.body}
              </Txt>
            </View>
          </View>
        </View>
      </Pressable>
    </Animated.View>
  );
}

function caseTitle(a: PersonId, b: PersonId) {
  return `${nameOf(a)} v. ${nameOf(b)}`;
}
