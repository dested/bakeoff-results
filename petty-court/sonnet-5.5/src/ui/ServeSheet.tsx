import React, { useState } from 'react';
import { View } from 'react-native';
import { Icon } from '@/art/icons';
import { Stamp } from '@/art/Stamp';
import { haptics, sfx } from '@/audio';
import { CONTENT } from '@/content';
import { fill } from '@/content/fill';
import { Rng } from '@/engine/rng';
import { nameOf } from '@/engine/world';
import type { Evidence } from '@/store/model';
import { actions, getState, useStore } from '@/store/store';
import { C } from '@/theme';
import { Btn } from './Btn';
import { Confetti } from './Confetti';
import { EvidenceCard, PhotoSheet, SketchSheet } from './Evidence';
import { Person } from './Person';
import { Sheet } from './Sheet';
import { Slam } from './Slam';
import { T } from './T';

export function ServeSheet({ visible, onClose, sentenceId }: { visible: boolean; onClose: () => void; sentenceId: string }) {
  const sen = useStore((s) => s.sentences[sentenceId]);
  const [proof, setProof] = useState<Evidence | undefined>();
  const [sub, setSub] = useState<null | 'photo' | 'sketch'>(null);
  const [done, setDone] = useState<null | { line: string; who: string }>(null);
  const [burst, setBurst] = useState(0);
  if (!sen) return null;
  const about = sen.about;
  const serve = () => {
    sfx.play('stamp');
    haptics.heavy();
    actions.serveSentence(sentenceId, proof);
    const s = getState();
    const line = s.feed.find((f) => f.sentenceId === sentenceId && f.kind === 'sentence')?.text ?? 'Accepted.';
    setDone({ line, who: about });
    setBurst((b) => b + 1);
    setTimeout(() => {
      sfx.play('success');
      haptics.success();
    }, 260);
  };
  return (
    <Sheet visible={visible} onClose={() => { setDone(null); setProof(undefined); onClose(); }} height={done ? 470 : 560}>
      {done ? (
        <View style={{ alignItems: 'center', gap: 10 }}>
          <Slam rot={-6} from={3}>
            <Stamp text="SERVED" color={C.green2} width={260} />
          </Slam>
          <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center', marginTop: 6 }}>
            {about !== 'you' ? <Person id={about} size={62} mood="proud" /> : null}
            <View style={{ flex: 1, backgroundColor: C.paper2, borderRadius: 14, borderWidth: 3, borderColor: C.ink, padding: 10 }}>
              <T f="uiHeavy" size={12} color={C.plum3}>
                {nameOf(getState(), about)} says
              </T>
              <T f="uiBold" size={16} color={C.ink}>
                {done.line}
              </T>
            </View>
          </View>
          <T f="ui" size={13} color={C.plum3} center>
            The grudge is resolved. {nameOf(getState(), about)} likes you a little more. The Judge pretends not to be moved.
          </T>
          <Btn label="Done" tone="gold" onPress={() => { setDone(null); setProof(undefined); onClose(); }} film="serve.done" />
          <View pointerEvents="none" style={{ position: 'absolute', left: -18, top: -18, right: -18, bottom: -18 }}>
            <Confetti w={430} h={470} burstKey={burst} count={40} />
          </View>
        </View>
      ) : (
        <View style={{ gap: 10 }}>
          <T f="display" size={24} color={C.ink}>
            SERVE YOUR SENTENCE
          </T>
          <View style={{ backgroundColor: C.gold, borderRadius: 14, borderWidth: 3, borderColor: C.ink, padding: 12 }}>
            <T f="marker" size={19} color={C.ink} lh={24}>
              {sen.text}
            </T>
          </View>
          <T f="ui" size={13} color={C.plum3}>
            Honor system. Nobody is checking, but the Judge will know in his heart. Proof is optional and funny.
          </T>
          {proof ? (
            <View style={{ alignItems: 'center' }}>
              <EvidenceCard ev={proof} label="PROOF" size={140} />
            </View>
          ) : (
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Btn label="Photo proof" icon="camera" tone="paper" size="sm" grow onPress={() => setSub('photo')} />
              <Btn label="Sketch proof" icon="pencil" tone="paper" size="sm" grow onPress={() => setSub('sketch')} />
            </View>
          )}
          <Btn label="I did it" size="xl" tone="green" icon="stamp" film="serve.confirm" onPress={serve} />
          <Btn label="Not today" tone="plum" size="sm" onPress={onClose} sub="no penalty, no streak, nobody's counting" />
        </View>
      )}
      <PhotoSheet visible={sub === 'photo'} onClose={() => setSub(null)} onPick={setProof} />
      <SketchSheet visible={sub === 'sketch'} onClose={() => setSub(null)} onDone={setProof} title="PROOF SKETCH" />
    </Sheet>
  );
}
