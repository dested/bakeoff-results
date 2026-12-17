import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import Avatar from '@/components/Avatar';
import Icon from '@/components/icons';
import { Button, Chip, CourtBackdrop, Label, Paper } from '@/components/ui';
import { useCourt } from '@/core/store';
import { ME_LOOKS, ROSTER } from '@/core/data/roster';
import { computeRecords, grudgeMeter } from '@/core/derive';
import { palette, fonts, radius, space } from '@/core/theme';
import { haptic } from '@/core/haptics';
import { playSound } from '@/core/sound';
import { setEnabled as setSoundEnabled } from '@/core/sound';
import { setHapticsEnabled } from '@/core/haptics';

export default function PalScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { state, dispatch, resetCourt } = useCourt();
  const me = state.me;
  const [confirmReset, setConfirmReset] = useState(false);

  const records = useMemo(() => computeRecords(state.cases), [state.cases]);

  return (
    <View style={styles.screen}>
      <CourtBackdrop />
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + space(3), paddingBottom: space(24) },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <Label color={palette.blue}>SECTION 5 · THE HOUSE</Label>
        <Text style={styles.title}>THE PAL</Text>
        <Text style={styles.sub}>
          Ten of them, one of you, and no server. They file cases against you, vote in character, and
          hold it against you.
        </Text>

        {/* You */}
        <Paper style={styles.youCard}>
          <View style={styles.youHead}>
            <Avatar look={me.look} size={58} mood="smug" ring={palette.line} ringWidth={3} />
            <View style={{ flex: 1 }}>
              <TextInput
                value={me.name}
                onChangeText={(t) => dispatch({ type: 'me', patch: { name: t } })}
                placeholder="Your name in court"
                placeholderTextColor={palette.mute2}
                style={styles.nameInput}
              />
              <Text style={styles.youStats}>
                {records['you']?.convicted ?? 0} convictions · {records['you']?.acquitted ?? 0} acquittals
                {' · '}
                {records['you']?.activeSentences ?? 0} serving
              </Text>
            </View>
          </View>
          <Label color={palette.mute2}>CHOOSE YOUR FACE</Label>
          <View style={styles.lookRow}>
            {ME_LOOKS.map((l, i) => {
              const selected = l.hairStyle === me.look.hairStyle && l.skin === me.look.skin;
              return (
                <Pressable
                  key={i}
                  onPress={() => {
                    dispatch({ type: 'me', patch: { look: l } });
                    playSound('tap');
                    void haptic('tick');
                  }}
                  style={styles.lookBtn}
                >
                  <Avatar
                    look={l}
                    size={44}
                    mood={selected ? 'smug' : 'neutral'}
                    ring={selected ? palette.gold : undefined}
                    ringWidth={3}
                  />
                </Pressable>
              );
            })}
          </View>
        </Paper>

        {/* Roster */}
        <View style={styles.section}>
          <Label color={palette.mute}>THE ROSTER · {ROSTER.length} SOULS</Label>
          <View style={{ gap: space(3), marginTop: space(2) }}>
            {ROSTER.map((f) => {
              const rec = records[f.id];
              const grudge = grudgeMeter(f.id, state.cases);
              return (
                <Pressable
                  key={f.id}
                  onPress={() => {
                    playSound('paper', { volume: 0.7 });
                    router.push({ pathname: '/record', params: { person: f.id } });
                  }}
                  style={({ pressed }) => [styles.friend, pressed && { opacity: 0.9 }]}
                >
                  <Avatar look={f.look} size={54} mood="neutral" ring={palette.ink3} ringWidth={2} />
                  <View style={{ flex: 1 }}>
                    <View style={styles.friendHead}>
                      <Text style={styles.friendName}>{f.name}</Text>
                      <Text style={styles.friendHandle}>@{f.handle}</Text>
                    </View>
                    <Text style={styles.friendTag} numberOfLines={1}>
                      {f.tagline}
                    </Text>
                    <View style={styles.friendMeta}>
                      <Text style={styles.metaText}>
                        {rec?.convicted ?? 0} convictions
                      </Text>
                      <View style={styles.metaDot} />
                      <Text style={styles.metaText}>
                        {grudge.count > 0 ? `${grudge.count} grudge held` : 'no grudges'}
                      </Text>
                    </View>
                  </View>
                  <Icon name="chevron" size={18} color={palette.mute2} />
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Settings */}
        <View style={styles.section}>
          <Label color={palette.mute}>THE SMALL PRINT</Label>
          <Paper style={styles.settings} tone="dark">
            <Toggle
              label="SOUND"
              hint="Gavels, stamps and a very smug crowd."
              value={state.settings.sound}
              onChange={(v) => {
                dispatch({ type: 'settings', patch: { sound: v } });
                setSoundEnabled(v);
              }}
            />
            <Toggle
              label="HAPTICS"
              hint="A real thud on the phone. On a browser it becomes a visible shake."
              value={state.settings.haptics}
              onChange={(v) => {
                dispatch({ type: 'settings', patch: { haptics: v } });
                setHapticsEnabled(v);
              }}
            />
            <Toggle
              label="THE KINDNESS CLAUSE"
              hint="One case per person per day, no public shaming, and every sentence has a lighter option."
              value={state.settings.kindness}
              onChange={(v) => dispatch({ type: 'settings', patch: { kindness: v } })}
            />
            <View style={styles.kindRow}>
              <Icon name="heart" size={16} color={palette.green} />
              <Text style={styles.kindText}>
                Nothing here leaves this device. No account, no ads, no streaks, no invites. The
                court only exists because your friends are in it.
              </Text>
            </View>
            <View style={styles.resetBlock}>
              {confirmReset ? (
                <>
                  <Text style={styles.resetWarn}>
                    This wipes every case, conviction and grudge. Forever. The court will not
                    remember.
                  </Text>
                  <View style={{ flexDirection: 'row', gap: space(2) }}>
                    <Button
                      label="Keep the record"
                      variant="ghost"
                      size="sm"
                      onPress={() => setConfirmReset(false)}
                    />
                    <Button
                      label="Wipe it"
                      variant="danger"
                      size="sm"
                      onPress={() => {
                        resetCourt();
                        setConfirmReset(false);
                      }}
                    />
                  </View>
                </>
              ) : (
                <Button
                  label="Wipe the court and start again"
                  icon="trash"
                  variant="ghost"
                  size="sm"
                  onPress={() => setConfirmReset(true)}
                />
              )}
            </View>
          </Paper>
        </View>
      </ScrollView>
    </View>
  );
}

function Toggle({
  label,
  hint,
  value,
  onChange,
}: {
  label: string;
  hint: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <View style={styles.toggleRow}>
      <View style={{ flex: 1 }}>
        <Text style={styles.toggleLabel}>{label}</Text>
        <Text style={styles.toggleHint}>{hint}</Text>
      </View>
      <Switch
        value={value}
        onValueChange={(v) => {
          playSound('tap');
          void haptic('tick');
          onChange(v);
        }}
        trackColor={{ false: palette.ink3, true: palette.green }}
        thumbColor={palette.cream}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.ink },
  content: { paddingHorizontal: space(4) },
  title: {
    fontFamily: fonts.display,
    fontSize: 36,
    color: palette.paper,
    lineHeight: 38,
    marginTop: 2,
  },
  sub: {
    fontFamily: fonts.body,
    fontSize: 13.5,
    color: palette.mute,
    lineHeight: 19,
    marginTop: space(1.5),
  },
  youCard: { marginTop: space(4), backgroundColor: palette.paper, borderColor: palette.line },
  youHead: { flexDirection: 'row', gap: space(3), alignItems: 'center' },
  nameInput: {
    fontFamily: fonts.display,
    fontSize: 26,
    color: palette.ink,
    padding: 0,
  },
  youStats: {
    fontFamily: fonts.bodySemi,
    fontSize: 12,
    color: palette.mute2,
    marginTop: 2,
  },
  lookRow: { flexDirection: 'row', gap: space(3), marginTop: space(2.5) },
  lookBtn: { borderRadius: 26 },
  section: { marginTop: space(6) },
  friend: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(3),
    backgroundColor: palette.ink2,
    borderWidth: 2,
    borderColor: palette.ink3,
    borderRadius: radius.md,
    padding: space(3),
  },
  friendHead: { flexDirection: 'row', alignItems: 'baseline', gap: space(1.5) },
  friendName: { fontFamily: fonts.bodyBlack, fontSize: 14, color: palette.paper },
  friendHandle: { fontFamily: fonts.bodySemi, fontSize: 11, color: palette.mute2 },
  friendTag: {
    fontFamily: fonts.body,
    fontSize: 12.5,
    color: palette.mute,
    marginTop: 2,
  },
  friendMeta: { flexDirection: 'row', alignItems: 'center', gap: space(1.5), marginTop: space(1) },
  metaText: { fontFamily: fonts.bodyBold, fontSize: 10.5, color: palette.mute2 },
  metaDot: { width: 3, height: 3, borderRadius: 2, backgroundColor: palette.mute2 },
  settings: { marginTop: space(2), backgroundColor: palette.ink2, borderColor: palette.ink3 },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(3),
    paddingVertical: space(2.5),
    borderBottomWidth: 2,
    borderBottomColor: palette.ink3,
  },
  toggleLabel: {
    fontFamily: fonts.bodyBlack,
    fontSize: 11,
    letterSpacing: 1.2,
    color: palette.paper,
  },
  toggleHint: {
    fontFamily: fonts.body,
    fontSize: 11.5,
    color: palette.mute2,
    marginTop: 2,
    lineHeight: 16,
  },
  kindRow: {
    flexDirection: 'row',
    gap: space(2),
    alignItems: 'flex-start',
    marginTop: space(3),
  },
  kindText: {
    flex: 1,
    fontFamily: fonts.body,
    fontSize: 11.5,
    color: palette.mute,
    lineHeight: 17,
  },
  resetBlock: { marginTop: space(3.5), gap: space(2) },
  resetWarn: {
    fontFamily: fonts.bodySemi,
    fontSize: 12,
    color: palette.red,
    lineHeight: 17,
  },
});
