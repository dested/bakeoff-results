// "Am I covered?": type what happened, or look through the common questions.
// Honest answers ("no", "it depends") are shown exactly as plainly as "yes".
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Linking, Platform, Pressable, TextInput, View } from 'react-native';
import type { PolicyKind, Question, Verdict } from '../../data/seed';
import { feedback } from '../../lib/feedback';
import { useStore } from '../../lib/store';
import { fonts, useTheme } from '../../theme';
import { Btn, Card, Divider, Icon, Screen, T, VerdictBadge, type IconName, joinSentences } from '../../ui';

const KIND_ICON: Record<PolicyKind, IconName> = { car: 'car', home: 'house', boat: 'boat' };
const KIND_NAME: Record<PolicyKind, string> = { car: 'Car', home: 'House', boat: 'Boat' };
const VERDICT_WORDS: Record<Verdict, string> = { yes: 'Covered', no: 'Not covered', depends: 'It depends' };
const GROUPS: PolicyKind[] = ['car', 'home', 'boat'];

const STOP = new Set([
  'the', 'and', 'was', 'were', 'has', 'had', 'have', 'my', 'our', 'your', 'a', 'an', 'on', 'in', 'into', 'of', 'to', 'is', 'it', 'its',
  'i', 'me', 'we', 'us', 'got', 'get', 'did', 'does', 'do', 'what', 'if', 'with', 'from', 'for', 'at', 'by', 'or', 'am', 'are', 'be',
  'covered', 'cover', 'insurance', 'there', 'this', 'that', 'some', 'just', 'when', 'who', 'how', 'can', 'will', 'would', 'out', 'off',
]);

function words(s: string) {
  return s
    .toLowerCase()
    .replace(/[’']/g, '')
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 2 && !STOP.has(w));
}

/** Does a typed word match a keyword? Handles plurals/endings ("trees", "flooded") and half-typed words ("flo"). */
function wordHits(w: string, k: string) {
  if (w === k || w === k + 's' || w === k + 'es' || w === k + 'd' || w === k + 'ed') return true;
  if (k.length >= 4 && w.startsWith(k) && w.length - k.length <= 3) return true;
  if (w.length >= 3 && k.startsWith(w)) return true;
  return false;
}

function score(q: Question, raw: string) {
  const query = raw.toLowerCase().trim();
  if (!query) return 1;
  const typed = words(query);
  let s = 0;
  if (q.q.toLowerCase().includes(query)) s += 6;
  for (const k of q.keywords) {
    if (k.includes(' ')) {
      if (query.includes(k)) s += 4;
      else if (k.split(' ').some((part) => part.length >= 4 && typed.some((w) => wordHits(w, part)))) s += 2;
    } else if (typed.some((w) => wordHits(w, k))) s += 3;
  }
  const qWords = words(q.q);
  for (const w of typed) if (qWords.some((x) => wordHits(w, x))) s += 2;
  // answers that match more of the words typed come first ("tree fell on car" -> tree on car)
  const singles = q.keywords.filter((k) => !k.includes(' '));
  const hits = typed.filter((w) => singles.some((k) => wordHits(w, k)) || qWords.some((x) => wordHits(w, x))).length;
  return s > 0 ? s + hits * 3 : 0;
}

export default function CoverageScreen() {
  const { c, scale } = useTheme();
  const questions = useStore((s) => s.world.questions);
  const policies = useStore((s) => s.world.policies);
  const company = useStore((s) => s.world.company);
  const [query, setQuery] = useState('');
  const [searchFocus, setSearchFocus] = useState(false);
  const [open, setOpen] = useState<string | null>(null);

  const trimmed = query.trim();
  const matches = useMemo(() => {
    if (!trimmed) return [];
    return questions
      .map((q, i) => ({ q, i, s: score(q, trimmed) }))
      .filter((x) => x.s > 0)
      .sort((a, b) => b.s - a.s || a.i - b.i)
      // keep the close answers; drop ones that only share a word like "ice" or "car"
      .filter((x, _, all) => x.s >= Math.max(1, all[0].s * 0.45))
      .slice(0, 5)
      .map((x) => x.q);
  }, [questions, trimmed]);

  const toggle = (id: string) => setOpen((cur) => (cur === id ? null : id));
  const callService = () => Linking.openURL('tel:' + company.servicePhoneDial).catch(() => {});

  const heads = policies.flatMap((p) => p.heads.map((h) => ({ ...h, kind: p.id })));

  return (
    <Screen testID="coverage-screen">
      <T v="display" heading={1}>
        Am I covered?
      </T>
      <T color={c.inkSoft}>We tell you straight, including when the answer is no.</T>

      {/* Search */}
      <T v="bodyBold" nativeID="cover-search-label" style={{ marginBottom: -8 }}>
        Type what happened, like ‘tree’ or ‘flood’
      </T>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 8,
          minHeight: 64,
          borderRadius: 18,
          borderWidth: searchFocus ? 3 : 2,
          borderColor: searchFocus || trimmed ? c.pine : c.line,
          backgroundColor: c.surface,
          paddingLeft: 16,
          paddingRight: 4,
        }}>
        <View aria-hidden style={{ flexShrink: 0 }}>
          <Icon name="search" size={Math.round(26 * Math.min(scale, 1.4))} color={c.inkSoft} stroke={2.2} />
        </View>
        <TextInput
          testID="cover-search"
          value={query}
          onChangeText={(t) => {
            setQuery(t);
            setOpen(null);
          }}
          placeholder="Type here"
          onFocus={() => setSearchFocus(true)}
          onBlur={() => setSearchFocus(false)}
          placeholderTextColor={c.inkSoft}
          aria-label="Type what happened, like tree or flood"
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          style={[
            {
              flex: 1,
              minWidth: 0,
              minHeight: 60,
              paddingVertical: 12,
              fontFamily: fonts.body,
              fontSize: Math.round(19 * scale),
              color: c.ink,
            },
            Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null,
          ]}
        />
        {query ? (
          <Pressable
            testID="cover-search-clear"
            role="button"
            aria-label="Clear what you typed"
            onPress={() => {
              feedback('tap');
              setQuery('');
              setOpen(null);
            }}
            style={({ pressed }) => ({ minWidth: 56, minHeight: 56, alignItems: 'center', justifyContent: 'center', borderRadius: 14, backgroundColor: pressed ? c.surfaceAlt : 'transparent' })}>
            <Icon name="x" size={24} color={c.ink} stroke={2.4} />
          </Pressable>
        ) : null}
      </View>

      {/* Answers */}
      {trimmed ? (
        <View style={{ gap: 12 }}>
          <T v="smallBold" color={c.inkSoft} aria-live="polite">
            {matches.length === 0
              ? `No ready answer for “${trimmed}”`
              : matches.length === 1
                ? `1 answer for “${trimmed}”`
                : `${matches.length} answers for “${trimmed}”`}
          </T>
          {matches.map((q) => (
            <QuestionRow key={q.id} q={q} open={open === q.id} onToggle={() => toggle(q.id)} showPolicy />
          ))}
          {matches.length === 0 ? (
            <Card tone="alt">
              <T v="h3">Ask a person instead</T>
              <T>We don’t have a ready answer for that. Call us and we’ll tell you, before you file anything.</T>
              <Btn kind="secondary" icon="phone" label={`Call ${company.servicePhone}`} onPress={callService} testID="cover-call-nomatch" />
            </Card>
          ) : null}
          <Btn kind="quiet" size="md" label="Show all questions" onPress={() => setQuery('')} testID="cover-show-all" />
        </View>
      ) : (
        <>
          <T color={c.inkSoft}>Or tap a question to see the answer.</T>
          {GROUPS.map((kind) => {
            const list = questions.filter((q) => q.policy === kind);
            if (!list.length) return null;
            return (
              <View key={kind} style={{ gap: 12 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8 }}>
                  <View style={{ flexShrink: 0 }}>
                    <Icon name={KIND_ICON[kind]} size={Math.round(26 * Math.min(scale, 1.4))} color={c.pine} stroke={2.2} />
                  </View>
                  <T v="h2" heading={2} style={{ flexShrink: 1 }}>
                    {KIND_NAME[kind]}
                  </T>
                </View>
                {list.map((q) => (
                  <QuestionRow key={q.id} q={q} open={open === q.id} onToggle={() => toggle(q.id)} />
                ))}
              </View>
            );
          })}
        </>
      )}

      {/* The things people find out the hard way */}
      <View style={{ gap: 6, marginTop: 16 }}>
        <T v="h2" heading={2}>
          Good to know before it happens
        </T>
        <T color={c.inkSoft}>The things people find out the hard way.</T>
      </View>
      <Card tone="amber" testID="cover-heads">
        {heads.map((h, i) => (
          <View key={h.kind + i} style={{ gap: 4 }}>
            {i > 0 ? <Divider /> : null}
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
              <View style={{ paddingTop: 2 }}>
                <Icon name={KIND_ICON[h.kind]} size={Math.round(24 * Math.min(scale, 1.4))} color={c.ink} stroke={2.2} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <T v="label" color={c.inkSoft}>
                  {KIND_NAME[h.kind]}
                </T>
                <T v="bodyBold">{h.title}</T>
                <T v="small">{h.text}</T>
              </View>
            </View>
          </View>
        ))}
      </Card>

      {/* Policies */}
      <T v="h2" heading={2} style={{ marginTop: 16 }}>
        Your policies
      </T>
      <T color={c.inkSoft} style={{ marginTop: -8 }}>
        Everything each one covers, in plain words.
      </T>
      {policies.map((p) => (
        <Pressable
          key={p.id}
          testID={`policy-${p.id}`}
          role="button"
          aria-label={`${p.name}: ${p.item}. See what it covers.`}
          onPress={() => {
            feedback('tap');
            router.push(`/policy/${p.id}`);
          }}
          style={({ pressed }) => [
            {
              minHeight: 88,
              borderRadius: 20,
              borderWidth: 1,
              borderColor: c.line,
              backgroundColor: pressed ? c.surfaceAlt : c.surface,
              padding: 16,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 14,
            },
            Platform.OS === 'web' ? ({ cursor: 'pointer', userSelect: 'none' } as any) : null,
          ]}>
          <View
            style={{
              width: Math.round(56 * Math.min(scale, 1.3)),
              height: Math.round(56 * Math.min(scale, 1.3)),
              borderRadius: 999,
              backgroundColor: c.pineSoft,
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            <Icon name={KIND_ICON[p.id]} size={Math.round(30 * Math.min(scale, 1.3))} color={c.pine} stroke={2.2} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <T v="label" color={c.inkSoft}>
              {p.name}
            </T>
            <T v="big">{p.item}</T>
            <T v="small" color={c.inkSoft}>
              {p.itemDetail}
            </T>
          </View>
          <Icon name="next" size={24} color={c.inkSoft} stroke={2.4} />
        </Pressable>
      ))}

      <Card tone="alt" style={{ marginTop: 16 }}>
        <T v="h3" heading={2}>
          Not sure? Ask a person.
        </T>
        <T>Call before you file anything. We’ll tell you what’s covered and what you’d pay.</T>
        <Btn kind="secondary" icon="phone" label={`Call ${company.servicePhone}`} onPress={callService} testID="cover-call" />
      </Card>
    </Screen>
  );
}

function QuestionRow({ q, open, onToggle, showPolicy }: { q: Question; open: boolean; onToggle: () => void; showPolicy?: boolean }) {
  const { c, scale } = useTheme();
  const accent = q.verdict === 'yes' ? c.good : q.verdict === 'no' ? c.bad : c.amber;
  return (
    <View
      testID={`q-${q.id}`}
      style={{
        backgroundColor: c.surface,
        borderRadius: 18,
        borderWidth: open ? 2 : 1,
        borderColor: open ? accent : c.line,
        borderLeftWidth: 8,
        borderLeftColor: accent,
        overflow: 'hidden',
      }}>
      <Pressable
        testID={`q-${q.id}-toggle`}
        role="button"
        aria-expanded={open}
        aria-label={joinSentences(q.q, VERDICT_WORDS[q.verdict], open ? 'Hide the answer.' : 'Show the answer.')}
        onPress={() => {
          feedback('tap');
          onToggle();
        }}
        style={({ pressed }) => [
          {
            minHeight: 64,
            paddingVertical: 14,
            paddingLeft: 14,
            paddingRight: 10,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 10,
            backgroundColor: pressed ? c.surfaceAlt : 'transparent',
          },
          Platform.OS === 'web' ? ({ cursor: 'pointer', userSelect: 'none' } as any) : null,
        ]}>
        <View style={{ flex: 1, gap: 8 }}>
          {showPolicy ? (
            <T v="label" color={c.inkSoft}>
              {KIND_NAME[q.policy]}
            </T>
          ) : null}
          <T v="big">{q.q}</T>
          <VerdictBadge verdict={q.verdict} />
        </View>
        <View style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }}>
          <Icon name="down" size={Math.round(26 * Math.min(scale, 1.3))} color={c.inkSoft} stroke={2.4} />
        </View>
      </Pressable>
      {open ? (
        <View style={{ paddingLeft: 14, paddingRight: 16, paddingBottom: 16, gap: 12 }}>
          <Divider />
          <T>{q.answer}</T>
          <View style={{ backgroundColor: c.surfaceAlt, borderRadius: 14, paddingVertical: 12, paddingHorizontal: 14, gap: 2 }}>
            <T v="label" color={c.inkSoft}>
              You’d pay
            </T>
            <T v="bodyBold">{q.pay}</T>
          </View>
          {q.next ? (
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
              <View style={{ paddingTop: 3 }}>
                <Icon name="arrow" size={22} color={c.pine} stroke={2.4} />
              </View>
              <T style={{ flex: 1 }}>{q.next}</T>
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}
