import React, { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { C, F } from '@/theme';
import type { AppealRecord, CourtCase } from '@/lib/types';
import { APPEAL_GROUNDS } from '@/lib/cast';
import { useCourt } from '@/state/store';
import { JudgePigeon } from './Brand';
import { Button, Card, Field, IconButton, Press, Stamp, T } from './ui';
import { Icon } from './Icon';
import { playSfx } from '@/lib/sfx';
import { haptic } from '@/lib/haptics';

export function AppealModal({
  visible,
  c,
  onClose,
}: {
  visible: boolean;
  c: CourtCase;
  onClose: () => void;
}) {
  const { appeal } = useCourt();
  const [groundId, setGroundId] = useState<string | null>(null);
  const [statement, setStatement] = useState('');
  const [result, setResult] = useState<AppealRecord | null>(null);
  const [failed, setFailed] = useState(false);
  const soundTimer = useRef<any>(null);

  useEffect(() => {
    if (visible) {
      setGroundId(null);
      setStatement('');
      setResult(null);
      setFailed(false);
    }
    return () => {
      if (soundTimer.current) clearTimeout(soundTimer.current);
    };
  }, [visible]);

  if (!visible) return null;

  const submit = () => {
    if (!groundId) return;
    playSfx('gavel');
    haptic('medium');
    const rec = appeal(c.id, groundId, statement);
    if (!rec) {
      setFailed(true);
      return;
    }
    setResult(rec);
    if (soundTimer.current) clearTimeout(soundTimer.current);
    soundTimer.current = setTimeout(() => {
      playSfx(rec.allowed ? 'fanfare' : 'sad');
      haptic(rec.allowed ? 'success' : 'error');
    }, 380);
  };

  const allowed = !!result?.allowed;

  return (
    <View style={styles.overlay} testID="appeal-modal">
      <View style={styles.scrim} />
      <View style={styles.sheetWrap} pointerEvents="box-none">
        <View style={styles.sheet}>
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ padding: 14 }}
            keyboardShouldPersistTaps="handled"
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
              <View style={{ flex: 1 }}>
                <Text style={[T.mono, { color: C.tomatoDark }]}>
                  {result ? 'RULING ON APPEAL' : 'NOTICE OF APPEAL · ONCE ONLY'}
                </Text>
                <Text style={[T.serif, { fontSize: 23, lineHeight: 27 }]}>
                  {result ? (allowed ? 'The court grants mercy.' : 'The court is not amused.') : 'Appeal to Judge Pigeon'}
                </Text>
              </View>
              {!result ? (
                <IconButton icon="close" onPress={onClose} testID="appeal-close-x" accessibilityLabel="Close appeal" size={36} />
              ) : null}
            </View>

            {!result ? (
              <>
                <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 6, marginBottom: 12 }}>
                  <View style={{ marginLeft: -8, marginBottom: -4 }}>
                    <JudgePigeon size={78} />
                  </View>
                  <View
                    style={{
                      flex: 1,
                      backgroundColor: C.butterTint,
                      borderWidth: 1.8,
                      borderColor: C.ink,
                      borderRadius: 14,
                      paddingHorizontal: 10,
                      paddingVertical: 8,
                      marginBottom: 5,
                    }}
                  >
                    <Text style={[T.quote, { fontSize: 13.5, lineHeight: 18.5 }]}>
                      “Convince me. Briefly. I have seeds to get to.”
                    </Text>
                    <Text style={[T.monoSmall, { color: C.tomatoDark, marginTop: 3 }]}>— JUDGE PIGEON</Text>
                  </View>
                </View>

                <Text style={[T.mono, { color: C.ink, marginBottom: 8 }]}>GROUNDS FOR APPEAL</Text>
                {APPEAL_GROUNDS.map((g) => {
                  const selected = groundId === g.id;
                  return (
                    <Press
                      key={g.id}
                      testID={`appeal-ground-${g.id}`}
                      accessibilityLabel={g.label}
                      sfx="tap"
                      hapticKind="selection"
                      onPress={() => setGroundId(g.id)}
                      style={{ marginBottom: 8 }}
                    >
                      <View
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 10,
                          padding: 10,
                          borderRadius: 14,
                          borderWidth: selected ? 2.5 : 1.8,
                          borderColor: C.ink,
                          backgroundColor: selected ? C.tomatoTint : C.card,
                        }}
                      >
                        <View
                          style={{
                            width: 22,
                            height: 22,
                            borderRadius: 11,
                            borderWidth: 2,
                            borderColor: C.ink,
                            backgroundColor: selected ? C.tomato : C.paperLight,
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          {selected ? <Icon name="check" size={12} color={C.paperLight} strokeWidth={3} /> : null}
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={[T.bodyBold, { fontSize: 14, lineHeight: 19 }]}>{g.label}</Text>
                          <Text style={[T.small, { fontSize: 12, lineHeight: 16.5, marginTop: 1 }]}>{g.detail}</Text>
                        </View>
                      </View>
                    </Press>
                  );
                })}

                <Field
                  testID="appeal-statement"
                  value={statement}
                  onChangeText={setStatement}
                  label="IN YOUR OWN WORDS (OPTIONAL)"
                  placeholder="Your Honour, in my defence…"
                  multiline
                  maxLength={200}
                  style={{ marginTop: 4 }}
                  inputStyle={{ minHeight: 78, fontSize: 14 }}
                />

                {failed ? (
                  <Text style={[T.bodySemi, { color: C.tomatoDark, fontSize: 13, marginTop: 8 }]}>
                    The court clerk says this appeal is no longer available.
                  </Text>
                ) : null}

                <Button
                  label="Submit appeal"
                  variant="primary"
                  size="lg"
                  icon="scales"
                  disabled={!groundId}
                  onPress={submit}
                  sfx={null}
                  testID="appeal-submit"
                  style={{ marginTop: 12 }}
                />
                <Text style={[T.small, { fontSize: 11.5, lineHeight: 16, marginTop: 8, textAlign: 'center', color: C.inkSoft }]}>
                  Appeals are final and decided by a pigeon. Allowed appeals are rare.
                  {'\n'}Dismissed appeals may attract an appeal tax. Choose your moment.
                </Text>
              </>
            ) : (
              <>
                <View style={{ alignItems: 'center', marginVertical: 4 }}>
                  <Stamp
                    testID="appeal-result-title"
                    label={allowed ? 'APPEAL ALLOWED' : 'APPEAL DISMISSED'}
                    color={allowed ? C.innocent : C.guilty}
                    fontSize={allowed ? 32 : 27}
                    borderWidth={3.5}
                    rotate="-4deg"
                    style={{ alignSelf: 'center' }}
                  />
                </View>

                <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 6, marginTop: 8, marginBottom: 12 }}>
                  <View style={{ marginLeft: -8, marginBottom: -4 }}>
                    <JudgePigeon size={82} />
                  </View>
                  <View
                    style={{
                      flex: 1,
                      backgroundColor: C.card,
                      borderWidth: 1.8,
                      borderColor: C.ink,
                      borderRadius: 14,
                      paddingHorizontal: 11,
                      paddingVertical: 9,
                      marginBottom: 5,
                    }}
                  >
                    <Text style={[T.quote, { fontSize: 14.5, lineHeight: 20 }]}>“{result.ruling}”</Text>
                    <Text style={[T.monoSmall, { color: C.tomatoDark, marginTop: 5 }]}>
                      — THE RIGHT HONOURABLE JUDGE PIGEON
                    </Text>
                  </View>
                </View>

                <Card
                  tone={allowed ? C.sageTint : C.tomatoTint}
                  offset={3}
                  radius={16}
                  borderWidth={2}
                  shadowColor={C.ink}
                >
                  <View style={{ padding: 12 }}>
                    <Text style={[T.mono, { color: C.ink, marginBottom: 3 }]}>ON THE GROUNDS THAT</Text>
                    <Text style={[T.bodySemi, { fontSize: 13.5, color: C.ink, marginBottom: 9 }]}>{result.ground}</Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                      <Icon name={allowed ? 'scales' : 'stamp'} size={15} color={C.ink} strokeWidth={2.2} />
                      <Text style={[T.mono, { color: C.ink }]}>THE DAMAGES</Text>
                    </View>
                    <Text style={[T.bodyBold, { fontSize: 14, lineHeight: 20 }]}>{result.effect}</Text>
                    {result.statement ? (
                      <Text style={[T.quote, { fontSize: 13, lineHeight: 18, color: C.inkSoft, marginTop: 8 }]}>
                        You said: “{result.statement}”
                      </Text>
                    ) : null}
                  </View>
                </Card>

                <Button
                  label={allowed ? 'Return to my reduced sentence' : 'Accept my fate'}
                  variant="primary"
                  size="lg"
                  iconRight="chevronRight"
                  onPress={onClose}
                  testID="appeal-close"
                  style={{ marginTop: 14 }}
                />
              </>
            )}
          </ScrollView>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
    zIndex: 85,
    elevation: 45,
    justifyContent: 'center',
  },
  scrim: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
    backgroundColor: 'rgba(28,23,18,0.6)',
  },
  sheetWrap: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 12,
    paddingVertical: 22,
  },
  sheet: {
    backgroundColor: C.paperLight,
    borderRadius: 24,
    borderWidth: 2.5,
    borderColor: C.ink,
    shadowColor: C.ink,
    shadowOffset: { width: 5, height: 6 },
    shadowOpacity: 1,
    shadowRadius: 0,
    elevation: 18,
    width: '100%',
    maxWidth: 430,
    maxHeight: '96%',
    alignSelf: 'center',
    overflow: 'hidden',
  },
});
