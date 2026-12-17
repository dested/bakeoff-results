import * as Sharing from 'expo-sharing';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { Image, Platform, ScrollView, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import { Face, JudgeCat, Seal } from '../../src/art';
import { byId } from '../../src/data';
import { tally } from '../../src/engine';
import { downloadPoster, renderPoster } from '../../src/poster';
import { play } from '../../src/sound';
import { useCase } from '../../src/store';
import { C } from '../../src/theme';
import { BigButton, Paper, Press, Screen, Stamp, T, haptic } from '../../src/ui';
import { CaseItem } from '../../src/types';

function NativePoster({ c }: { c: CaseItem }) {
  const t = tally(c);
  return (
    <View style={{ width: 430, height: 537, backgroundColor: C.paper, borderWidth: 10, borderColor: C.ink, padding: 14 }}>
      <T display size={54} color={C.ink}>PETTY</T>
      <T mono size={9} color="#6B5C43">COURT OF SMALL GRIEVANCES · {c.caseNo}</T>
      <View style={{ height: 3, backgroundColor: C.ink, marginVertical: 8 }} />
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <T display size={62} color={c.verdict === 'guilty' ? C.red : '#2E8B62'}>{c.verdict === 'guilty' ? 'GUILTY' : 'NOT GUILTY'}</T>
        <Stamp text={c.verdict === 'guilty' ? 'GUILTY' : 'ACQUITTED'} color={c.verdict === 'guilty' ? C.red : '#2E8B62'} size={15} />
      </View>
      <T serif size={24} color={C.ink} numberOfLines={2} style={{ marginTop: 8 }}>{c.title}</T>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', marginTop: 12 }}>
        <View style={{ alignItems: 'center' }}><Face spec={byId(c.plaintiffId).face} size={84} ring border={C.ink} /><T mono size={10} color={C.ink}>{byId(c.plaintiffId).short}</T></View>
        <T display size={22} color={C.ink}>v.</T>
        <View style={{ alignItems: 'center' }}><Face spec={byId(c.defendantId).face} size={84} ring border={C.ink} /><T mono size={10} color={C.ink}>{byId(c.defendantId).short}</T></View>
      </View>
      <T mono size={9} color="#6B5C43" style={{ marginTop: 12 }}>THE JURY · {t.guilty} GUILTY / {t.notGuilty} NOT GUILTY</T>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}>
        {c.votes.map((v) => <View key={v.jurorId} style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: v.guilty ? C.red : C.mint, borderWidth: 2, borderColor: C.ink }} />)}
      </View>
      <Paper style={{ marginTop: 12, padding: 10 }} tint={C.gold}>
        <T mono size={9} color={C.ink2}>THE SENTENCE</T>
        <T display size={24} color={C.ink}>{c.sentence?.title || 'ONE DRAMATIC APOLOGY'}</T>
        <T serif size={12} color={C.ink2} numberOfLines={2}>{c.sentence?.detail || 'The plaintiff is fined one (1) dramatic apology in the group chat.'}</T>
      </Paper>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10 }}>
        <View><T mono size={10} color="#6B5C43">NO HARD FEELINGS (PROBABLY)</T><T mono size={8} color="#8B7C61">MADE IN PETTY · NO INTERNET</T></View>
        <JudgeCat size={40} />
      </View>
    </View>
  );
}

export default function PosterScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const c = useCase(id);
  const [uri, setUri] = useState('');
  const [done, setDone] = useState(false);
  const shot = useRef<any>(null);

  useEffect(() => {
    if (Platform.OS === 'web' && c) {
      const t = setTimeout(() => setUri(renderPoster(c)), 60);
      return () => clearTimeout(t);
    }
  }, [c?.id, c?.served, c?.appeal]);

  if (!c) return <Screen><T mono color={C.paper}>Case not found.</T></Screen>;

  const save = async () => {
    play('chime'); haptic('medium'); setDone(true);
    if (Platform.OS === 'web') {
      if (uri) downloadPoster(uri);
    } else if (shot.current) {
      try {
        const u = await captureRef(shot, { format: 'png', quality: 1, result: 'tmpfile' });
        if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(u, { mimeType: 'image/png', dialogTitle: 'Post the verdict' });
      } catch (e) { /* the poster is still on screen */ }
    }
  };

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: 52, borderBottomWidth: 2, borderBottomColor: C.ink3 }}>
        <Press onPress={() => router.back()}><T mono size={12} color={C.gold}>← BACK</T></Press>
        <T mono size={9} color={C.paper} style={{ letterSpacing: 1 }}>THE PICTURE · {c.caseNo}</T>
        <Seal size={30} />
      </View>
      <ScrollView contentContainerStyle={{ paddingBottom: 20 }} showsVerticalScrollIndicator={false}>
        <T mono size={9} color={C.gold} style={{ letterSpacing: 1.4, marginTop: 12 }}>A VERDICT MAKES A PICTURE</T>
        <T display size={30} color={C.paper} style={{ marginTop: 2 }}>POST IT IN THE GROUP CHAT</T>
        <View style={{ alignItems: 'center', marginTop: 14 }}>
          {Platform.OS === 'web' ? (
            uri ? <Image source={{ uri }} style={{ width: 356, height: 445, borderWidth: 3, borderColor: C.ink, borderRadius: 6, backgroundColor: C.paper }} resizeMode="contain" /> : <View style={{ width: 356, height: 445, backgroundColor: C.ink2, alignItems: 'center', justifyContent: 'center' }}><T mono size={10} color={C.muted}>DRAWING THE POSTER…</T></View>
          ) : (
            <View style={{ width: 356, height: 445, overflow: 'hidden', borderWidth: 3, borderColor: C.ink, borderRadius: 6 }}>
              <View ref={shot} collapsable={false} style={{ transform: [{ scale: 356 / 430 }], transformOrigin: 'top left' } as any}><NativePoster c={c} /></View>
            </View>
          )}
        </View>
        <T mono size={8.5} color={C.muted} style={{ textAlign: 'center', marginTop: 10 }}>ALL ART DRAWN HERE. NO FACES FROM PHOTOS. NO INTERNET.</T>
        <View style={{ height: 14 }} />
        <BigButton filmId="save-picture" label={done ? 'SAVED ✓  SAVE AGAIN' : 'SAVE / SHARE THE PICTURE →'} onPress={save} color={done ? C.mint : C.gold} />
        <Press onPress={() => router.push('/ledger')} style={{ alignSelf: 'center', marginTop: 14, marginBottom: 18 }}><T mono size={9} color={C.gold}>SEE WHAT IT SAYS ABOUT EVERYONE →</T></Press>
      </ScrollView>
    </Screen>
  );
}
