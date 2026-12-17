/** "Am I covered?" Ask in your own words; the answers are on the phone, so it works with no signal. */
import React, { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { askCoverage, COVERAGE, SUGGESTED } from '../../content/coverage';
import { useStore } from '../../lib/store';
import { announce, Screen, T, Tile } from '../../ui/kit';
import { Field } from '../../ui/Field';
import { ScenarioCard } from '../../ui/coverage';
import { CallButton, POLICY_ICON, POLICY_WORD, SectionTitle } from '../../ui/parts';

export default function CoverageHome() {
  const [q, setQ] = useState('');
  const policies = useStore((s) => s.account.policies);
  const company = useStore((s) => s.account.company);
  const results = useMemo(() => (q.trim().length >= 2 ? askCoverage(q, { limit: 4 }) : []), [q]);
  // Several words typed but only one of them recognised: don't present the answer as if it were theirs.
  const unsure = results.length > 0 && (results[0].score < 11 || (q.trim().split(/\s+/).length >= 3 && results[0].score < 18));
  useEffect(() => {
    if (q.trim().length < 3) return;
    const t = setTimeout(() => {
      if (!results.length) announce('No ready answer for that.');
      else announce(`${results.length} answer${results.length === 1 ? '' : 's'}. ${unsure ? 'We are not sure this is what you mean. ' : ''}The closest: ${results[0].scenario.question}. ${results[0].scenario.answer}`);
    }, 1100);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);
  const all = useMemo(() => Object.values(COVERAGE).flatMap((p) => p.scenarios), []);
  const suggested = SUGGESTED.map((id) => all.find((s) => s.id === id)).filter(Boolean) as typeof all;

  return (
    <Screen testID="coverage-screen" back title="Am I covered?">
      <Field testID="ask-input" label="Say what happened, in your own words" help="For example: hit a deer, water in the basement, tree fell on the dock." value={q} onChangeText={setQ} placeholder="Type here" autoCorrect returnKeyType="search" />

      {q.trim().length >= 2 ? (
        <View style={{ gap: 12 }} testID="ask-results">
          {results.length ? (
            <>
              {unsure ? (
                <T v="bold" testID="ask-unsure">
                  We&apos;re not sure this is what you mean. The closest question we have an answer for:
                </T>
              ) : (
                <T v="smallBold" soft>
                  {results.length === 1 ? 'The closest answer for your policies' : `The ${results.length} closest answers for your policies`}
                </T>
              )}
              {results.map((r, i) => (
                <ScenarioCard key={`${r.scenario.id}-${i === 0 ? 'first' : 'rest'}-${unsure ? 'u' : 's'}`} s={r.scenario} open={i === 0 && !unsure} muted={unsure} testID={`result-${i}`} policyWord={`${POLICY_WORD[r.scenario.policyId]} insurance`} />
              ))}
            </>
          ) : q.trim().length >= 4 ? (
            <T>We don&apos;t have a ready answer for that. Try other words, or call and a person will tell you.</T>
          ) : null}
          <CallButton phone={company.claimsPhone} label="Not what you meant? Ask a person" sub={`${company.claimsPhone} · day and night`} />
        </View>
      ) : (
        <>
          <SectionTitle>People around the lake often ask</SectionTitle>
          <View style={{ gap: 12 }}>
            {suggested.map((s, i) => (
              <ScenarioCard key={s.id} s={s} testID={`suggested-${i}`} policyWord={`${POLICY_WORD[s.policyId]} insurance`} />
            ))}
          </View>
        </>
      )}

      <SectionTitle>Your three policies</SectionTitle>
      <View style={{ gap: 10 }}>
        {policies.map((p) => (
          <Tile key={p.id} testID={`coverage-${p.id}`} icon={POLICY_ICON[p.id]} title={`${p.label}: ${p.itemName}`} sub="What is covered, what isn't, what you pay" onPress={() => router.push({ pathname: '/coverage/[policy]', params: { policy: p.id } } as any)} />
        ))}
      </View>
    </Screen>
  );
}
