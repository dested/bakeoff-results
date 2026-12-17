import React, { useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FONTS, PALETTE, RADII } from '@/src/theme/tokens';
import { useAppStore } from '@/src/state/AppStore';
import { BigButton } from '@/src/components/BigButton';
import { StatusBanner } from '@/src/components/StatusBanner';
import { ClaimPhoto } from '@/src/components/ClaimPhoto';
import { CameraStandInModal } from '@/src/components/CameraStandInModal';
import { EmergencyModal } from '@/src/components/EmergencyModal';
import { detectIncidentLocation, LAKE_QUICK_LOCATIONS } from '@/src/services/location';
import { inferAssetFromIncident } from '@/src/data/fallbackSeed';
import { hapticMedium, hapticTap } from '@/src/services/haptics';
import type { ClaimDraft, ClaimPhotoItem } from '@/src/types/domain';

interface IncidentOption {
  id: string;
  title: string;
  subtitle: string;
  what: string;
  category: 'auto' | 'home' | 'boat';
  policyId: string;
  assetName: string;
  icon: keyof typeof Ionicons.glyphMap;
  defaultSceneKey: string;
}

const INCIDENT_OPTIONS: IncidentOption[] = [
  {
    id: 'deer',
    title: 'Hit a deer or animal',
    subtitle: '2021 Subaru Outback · $250 Comp deductible',
    what: 'Hit a deer on the road',
    category: 'auto',
    policyId: 'HP-AU-88214',
    assetName: '2021 Subaru Outback Limited',
    icon: 'paw-outline',
    defaultSceneKey: 'deer-damage',
  },
  {
    id: 'crash',
    title: 'Car crash or slide-off',
    subtitle: '2021 Subaru Outback · Collision & Roadside',
    what: 'Car accident / fender bender',
    category: 'auto',
    policyId: 'HP-AU-88214',
    assetName: '2021 Subaru Outback Limited',
    icon: 'car-outline',
    defaultSceneKey: 'deer-damage',
  },
  {
    id: 'glass',
    title: 'Cracked windshield or glass',
    subtitle: '2021 Subaru Outback · $0 glass deductible',
    what: 'Cracked windshield',
    category: 'auto',
    policyId: 'HP-AU-88214',
    assetName: '2021 Subaru Outback Limited',
    icon: 'sparkles-outline',
    defaultSceneKey: 'deer-damage',
  },
  {
    id: 'home',
    title: 'Water, leak, or storm at home',
    subtitle: '418 Birch Point Rd · House & Boathouse',
    what: 'Water or storm damage at home',
    category: 'home',
    policyId: 'HP-HO-44108',
    assetName: '418 Birch Point Rd (Home)',
    icon: 'water-outline',
    defaultSceneKey: 'ceiling-leak',
  },
  {
    id: 'boat',
    title: 'Boat or dock damage',
    subtitle: '2018 Lund 1650 · $250 hull deductible',
    what: 'Boat or dock damage',
    category: 'boat',
    policyId: 'HP-BT-30912',
    assetName: '2018 Lund 1650 Rebel XL',
    icon: 'boat-outline',
    defaultSceneKey: 'boat-prop-damage',
  },
  {
    id: 'other',
    title: 'Something else',
    subtitle: 'Tell us in your own words',
    what: '',
    category: 'auto',
    policyId: 'HP-AU-88214',
    assetName: '2021 Subaru Outback Limited',
    icon: 'ellipsis-horizontal-circle-outline',
    defaultSceneKey: 'deer-damage',
  },
];

const QUICK_NOTES: Record<'auto' | 'home' | 'boat', string[]> = {
  auto: [
    'Headlight broken',
    'Hood or bumper dented',
    'Airbags did not deploy',
    'Leaking fluid',
  ],
  home: [
    'Water still dripping',
    'Shut off main valve',
    'Ceiling drywall wet',
    'Tree branch on roof',
  ],
  boat: [
    'Propeller bent',
    'Hull scratched or cracked',
    'Engine will not start',
    'Back safely at dock',
  ],
};

function formatNowTime(): string {
  const now = new Date();
  return `Just now (${now.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  })})`;
}

function createFreshDraft(): ClaimDraft {
  return {
    step: 1,
    safe: null,
    incidentTypeId: null,
    what: '',
    category: 'auto',
    policyId: 'HP-AU-88214',
    assetName: '2021 Subaru Outback Limited',
    whenOption: 'now',
    whenLabel: formatNowTime(),
    where: 'County Rd 12, near Birch Point — Cedar Bay',
    drivable: null,
    anyoneElse: null,
    otherPartyInfo: '',
    photos: [],
    note: '',
    updatedAt: new Date().toISOString(),
  };
}

export default function ReportClaimScreen() {
  const { state, fs, saveDraft, clearDraft, reportClaim } = useAppStore();
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const [draft, setDraft] = useState<ClaimDraft>(() => state.draft || createFreshDraft());
  const [submitting, setSubmitting] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [emergencyMode, setEmergencyMode] = useState<'911' | 'roadside' | null>(null);
  const [locationDetectedNote, setLocationDetectedNote] = useState<string>(
    state.isOffline
      ? 'Pre-filled from your last Cedar Lake GPS fix (works offline).'
      : 'Detected near Cedar Bay — edit if needed.'
  );
  const [submittedResult, setSubmittedResult] = useState<{
    queued: boolean;
    claimNumber?: string;
    claimId?: string;
    what: string;
    where: string;
    assetName: string;
  } | null>(null);

  // Auto-detect GPS location once if creating a fresh draft
  useEffect(() => {
    if (state.draft) return;
    detectIncidentLocation(state.isOffline).then((loc) => {
      setLocationDetectedNote(
        loc.fromFallback
          ? 'Pre-filled from your last Cedar Lake GPS fix — tap to edit if needed.'
          : `Detected from GPS (${loc.coordsLabel}) — tap to edit if needed.`
      );
      setDraft((prev) => {
        if (prev.where && prev.where !== 'County Rd 12, near Birch Point — Cedar Bay') {
          return prev;
        }
        return { ...prev, where: loc.label };
      });
    });
  }, []);

  // Persist every single edit immediately to durable draft storage so it can be put down half-done!
  const updateDraft = (patch: Partial<ClaimDraft>) => {
    setDraft((prev) => {
      const next: ClaimDraft = {
        ...prev,
        ...patch,
        updatedAt: new Date().toISOString(),
      };
      saveDraft(next);
      return next;
    });
  };

  const goToStep = (step: 1 | 2 | 3 | 4) => {
    updateDraft({ step });
    setTimeout(() => {
      scrollRef.current?.scrollTo({ y: 0, animated: true });
    }, 40);
  };

  const selectedIncident = INCIDENT_OPTIONS.find((o) => o.id === draft.incidentTypeId);
  const defaultSceneKey = selectedIncident?.defaultSceneKey || 'deer-damage';

  const handleSelectIncident = (opt: IncidentOption) => {
    hapticTap();
    const defaultWhere =
      opt.category === 'home'
        ? '418 Birch Point Rd, Cedar Bay (Home)'
        : opt.category === 'boat'
          ? 'Cedar Lake — Loon Point Launch'
          : draft.where || 'County Rd 12, near Birch Point — Cedar Bay';

    const nextDraft: ClaimDraft = {
      ...draft,
      incidentTypeId: opt.id,
      what: opt.id === 'other' ? draft.what : opt.what,
      category: opt.category,
      policyId: opt.policyId,
      assetName: opt.assetName,
      where: defaultWhere,
      // Pre-suggest "No, just me" for deer/animal or single-party glass if not yet chosen
      anyoneElse: opt.id === 'deer' || opt.id === 'glass' ? false : draft.anyoneElse,
      updatedAt: new Date().toISOString(),
    };

    // If user already confirmed safety and tapped a concrete option (not "other"), advance immediately!
    if (nextDraft.safe !== null && opt.id !== 'other') {
      nextDraft.step = 2;
      setDraft(nextDraft);
      saveDraft(nextDraft);
      setTimeout(() => scrollRef.current?.scrollTo({ y: 0, animated: true }), 40);
    } else {
      setDraft(nextDraft);
      saveDraft(nextDraft);
    }
  };

  const handleAddQuickNote = (chip: string) => {
    hapticTap();
    const current = draft.note.trim();
    if (current.toLowerCase().includes(chip.toLowerCase())) return;
    const joined = current ? `${current}${current.endsWith('.') ? '' : '.'} ${chip}.` : `${chip}.`;
    updateDraft({ note: joined });
  };

  const handleSubmit = async () => {
    hapticMedium();
    setSubmitting(true);
    try {
      const res = await reportClaim({
        what: draft.what.trim() || selectedIncident?.what || 'Incident reported',
        where: draft.where.trim() || 'County Rd 12, near Birch Point — Cedar Bay',
        when: draft.whenLabel,
        note: draft.note.trim(),
        safe: draft.safe !== false,
        anyoneElse: Boolean(draft.anyoneElse),
        otherPartyInfo: draft.otherPartyInfo.trim(),
        drivable: draft.category === 'auto' ? draft.drivable : null,
        policyId: draft.policyId,
        assetName: draft.assetName,
        category: draft.category,
        photos: draft.photos,
      });

      setSubmittedResult({
        queued: res.queued,
        claimNumber: res.claim?.claimNumber,
        claimId: res.claim?.id,
        what: draft.what.trim() || selectedIncident?.what || 'Incident reported',
        where: draft.where.trim(),
        assetName: draft.assetName,
      });
      setTimeout(() => scrollRef.current?.scrollTo({ y: 0, animated: true }), 40);
    } finally {
      setSubmitting(false);
    }
  };

  const inferredCoverage = inferAssetFromIncident(draft.what || selectedIncident?.what || '', draft.note);

  // POST-SUBMIT CONFIRMATION VIEW
  if (submittedResult) {
    return (
      <View style={[styles.screen, { paddingTop: Math.max(insets.top, 14) }]}>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.confirmContent}
          showsVerticalScrollIndicator={false}
        >
          <View
            testID={submittedResult.queued ? 'report-saved-offline-card' : 'report-sent-online-card'}
            style={[
              styles.confirmCard,
              {
                backgroundColor: submittedResult.queued ? PALETTE.ochreBg : PALETTE.mossSoft,
                borderColor: submittedResult.queued ? PALETTE.ochreBorder : PALETTE.mossBorder,
              },
            ]}
            accessibilityRole="alert"
            accessibilityLiveRegion="assertive"
          >
            <View
              style={[
                styles.confirmIconCircle,
                { backgroundColor: submittedResult.queued ? PALETTE.ochre : PALETTE.moss },
              ]}
            >
              <Ionicons
                name={submittedResult.queued ? 'cloud-offline' : 'checkmark'}
                size={34}
                color="#FFFDF9"
              />
            </View>

            <Text style={[styles.confirmTitle, { fontSize: fs(24), lineHeight: fs(30) }]}>
              {submittedResult.queued
                ? 'Saved safely on your phone'
                : `Claim received · ${submittedResult.claimNumber}`}
            </Text>

            <Text style={[styles.confirmBody, { fontSize: fs(16), lineHeight: fs(23) }]}>
              {submittedResult.queued
                ? `You have no signal right now, and that's completely fine. Your claim is saved on this phone (${state.outbox.length} waiting) and will send by itself, once, as soon as signal comes back — even if you close the app.`
                : 'Harbor & Pine has your report and assigned Dan Kowalski at our Cedar Bay office. He will message you shortly with next steps.'}
            </Text>

            <View style={styles.confirmMeta}>
              <Text style={[styles.confirmMetaText, { fontSize: fs(14.5), lineHeight: fs(20) }]}>
                {submittedResult.what}
                {'\n'}
                {submittedResult.assetName} · {submittedResult.where}
              </Text>
            </View>
          </View>

          <View style={styles.confirmActions}>
            {submittedResult.queued ? (
              <BigButton
                testID="report-done-card-btn"
                label="Show Insurance Card"
                subtitle="Ready offline · Dark-readable for an officer"
                variant="pine"
                icon={<Ionicons name="card" size={22} color="#E5B971" />}
                onPress={() => router.replace('/card')}
              />
            ) : submittedResult.claimId ? (
              <BigButton
                testID="report-done-open-claim-btn"
                label="Open my claim & messages"
                subtitle="See timeline and adjuster reply"
                variant="pine"
                icon={<Ionicons name="chatbubble-ellipses-outline" size={22} color="#E5B971" />}
                onPress={() => router.replace(`/claim/${submittedResult.claimId}`)}
              />
            ) : null}

            <BigButton
              testID="report-done-home-btn"
              label="Back to Home"
              variant="paper"
              onPress={() => router.replace('/(tabs)')}
            />
          </View>
        </ScrollView>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={[styles.screen, { paddingTop: Math.max(insets.top, 12) }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {/* Top Header with Back, Progress, and 1-Tap Insurance Card */}
      <View style={styles.topBar}>
        <Pressable
          testID="report-back-btn"
          onPress={() => {
            hapticTap();
            if (draft.step > 1) {
              goToStep((draft.step - 1) as 1 | 2 | 3);
            } else if (router.canGoBack()) {
              router.back();
            } else {
              router.replace('/(tabs)');
            }
          }}
          accessibilityRole="button"
          accessibilityLabel={draft.step > 1 ? 'Previous step' : 'Close and save draft for later'}
          style={styles.backBtn}
        >
          <Ionicons name="arrow-back" size={22} color={PALETTE.pineDeep} />
          <Text style={[styles.backText, { fontSize: fs(15.5) }]}>
            {draft.step > 1 ? 'Back' : 'Save & close'}
          </Text>
        </Pressable>

        <View style={styles.stepPill} accessibilityLabel={`Step ${draft.step} of 4`}>
          <Text style={[styles.stepPillText, { fontSize: fs(13.5) }]}>
            Step {draft.step} of 4
          </Text>
        </View>

        <Pressable
          testID="report-header-card-btn"
          onPress={() => {
            hapticTap();
            router.push('/card');
          }}
          accessibilityRole="button"
          accessibilityLabel="Show Insurance Card right now without losing your draft"
          style={styles.headerCardBtn}
        >
          <Ionicons name="card-outline" size={18} color={PALETTE.inkOnDark} />
          <Text style={[styles.headerCardText, { fontSize: fs(13.5) }]}>ID Card</Text>
        </Pressable>
      </View>

      {/* Progress bar */}
      <View style={styles.progressTrack} accessibilityElementsHidden>
        <View style={[styles.progressFill, { width: `${(draft.step / 4) * 100}%` }]} />
      </View>

      <ScrollView
        ref={scrollRef}
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <StatusBanner />

        {/* STEP 1: Are you safe? + What happened? */}
        {draft.step === 1 ? (
          <View style={styles.stepWrap}>
            <Text
              accessibilityRole="header"
              style={[styles.questionTitle, { fontSize: fs(24), lineHeight: fs(30) }]}
            >
              First — is everyone safe?
            </Text>
            <Text style={[styles.questionHint, { fontSize: fs(15), lineHeight: fs(21) }]}>
              Your answers save automatically as you tap. You can pause anytime.
            </Text>

            <View style={styles.twoBtnRow}>
              <Pressable
                testID="report-safe-yes"
                onPress={() => {
                  hapticTap();
                  updateDraft({ safe: true });
                }}
                accessibilityRole="radio"
                accessibilityState={{ selected: draft.safe === true, checked: draft.safe === true }}
                style={[
                  styles.choiceTile,
                  draft.safe === true && styles.choiceTileMoss,
                ]}
              >
                <Ionicons
                  name="checkmark-circle"
                  size={26}
                  color={draft.safe === true ? '#FFFDF9' : PALETTE.moss}
                />
                <Text
                  style={[
                    styles.choiceTileTitle,
                    {
                      color: draft.safe === true ? '#FFFDF9' : PALETTE.ink,
                      fontSize: fs(16.5),
                    },
                  ]}
                >
                  Yes, everyone is okay
                </Text>
              </Pressable>

              <Pressable
                testID="report-safe-no"
                onPress={() => {
                  hapticTap();
                  updateDraft({ safe: false });
                }}
                accessibilityRole="radio"
                accessibilityState={{ selected: draft.safe === false, checked: draft.safe === false }}
                style={[
                  styles.choiceTile,
                  draft.safe === false && styles.choiceTileClay,
                ]}
              >
                <Ionicons
                  name="warning"
                  size={26}
                  color={draft.safe === false ? '#FFFDF9' : PALETTE.clay}
                />
                <Text
                  style={[
                    styles.choiceTileTitle,
                    {
                      color: draft.safe === false ? '#FFFDF9' : PALETTE.ink,
                      fontSize: fs(16.5),
                    },
                  ]}
                >
                  Someone needs help
                </Text>
              </Pressable>
            </View>

            {draft.safe === false ? (
              <View style={styles.emergencyCallout} accessibilityRole="alert">
                <Text style={[styles.emergencyTitle, { fontSize: fs(17) }]}>
                  Call 911 first if anyone is hurt or in traffic
                </Text>
                <Text style={[styles.emergencyBody, { fontSize: fs(14.5), lineHeight: fs(20) }]}>
                  Your insurance report can wait until everyone is safe.
                </Text>
                <BigButton
                  label="Call 911 & show my location"
                  variant="lantern"
                  icon={<Ionicons name="call" size={20} color="#FFFDF9" />}
                  onPress={() => setEmergencyMode('911')}
                />
              </View>
            ) : null}

            <Text
              accessibilityRole="header"
              style={[styles.subHeading, { fontSize: fs(21), lineHeight: fs(27) }]}
            >
              What happened?
            </Text>

            <View style={styles.incidentList}>
              {INCIDENT_OPTIONS.map((opt) => {
                const selected = draft.incidentTypeId === opt.id;
                return (
                  <Pressable
                    key={opt.id}
                    testID={`report-type-${opt.id}`}
                    onPress={() => handleSelectIncident(opt)}
                    accessibilityRole="button"
                    accessibilityLabel={`${opt.title}. ${opt.subtitle}`}
                    accessibilityState={{ selected }}
                    style={({ pressed }) => [
                      styles.incidentCard,
                      selected && styles.incidentCardSelected,
                      { opacity: pressed ? 0.9 : 1 },
                    ]}
                  >
                    <View
                      style={[
                        styles.incidentIconBox,
                        selected && { backgroundColor: PALETTE.pineDeep },
                      ]}
                      accessibilityElementsHidden
                    >
                      <Ionicons
                        name={opt.icon}
                        size={24}
                        color={selected ? '#E5B971' : PALETTE.pineDeep}
                      />
                    </View>
                    <View style={styles.incidentTextWrap}>
                      <Text style={[styles.incidentTitle, { fontSize: fs(17), lineHeight: fs(22) }]}>
                        {opt.title}
                      </Text>
                      <Text style={[styles.incidentSub, { fontSize: fs(13.5), lineHeight: fs(18) }]}>
                        {opt.subtitle}
                      </Text>
                    </View>
                    <Ionicons
                      name={selected ? 'checkmark-circle' : 'chevron-forward'}
                      size={22}
                      color={selected ? PALETTE.pineDeep : PALETTE.inkMuted}
                    />
                  </Pressable>
                );
              })}
            </View>

            {draft.incidentTypeId === 'other' ? (
              <View style={styles.fieldGroup}>
                <Text style={[styles.inputLabel, { fontSize: fs(15) }]}>
                  Briefly tell us what happened
                </Text>
                <TextInput
                  testID="report-other-what-input"
                  value={draft.what}
                  onChangeText={(txt) => {
                    const inferred = inferAssetFromIncident(txt);
                    updateDraft({
                      what: txt,
                      category: inferred.category,
                      policyId: inferred.policyId,
                      assetName: inferred.assetName,
                    });
                  }}
                  placeholder="For example: backed into a pine stump in the driveway"
                  placeholderTextColor={PALETTE.inkMuted}
                  multiline
                  style={[styles.textInput, styles.multilineInput, { fontSize: fs(16) }]}
                />
              </View>
            ) : null}

            <BigButton
              testID="report-step1-next"
              label="Continue"
              disabled={draft.safe === null || (!draft.incidentTypeId && !draft.what.trim())}
              onPress={() => goToStep(2)}
              rightIcon={<Ionicons name="arrow-forward" size={20} color={PALETTE.inkOnDark} />}
              style={{ marginTop: 8 }}
            />
          </View>
        ) : null}

        {/* STEP 2: Where & When (Pre-filled so it's 1 tap when accurate!) */}
        {draft.step === 2 ? (
          <View style={styles.stepWrap}>
            <Text
              accessibilityRole="header"
              style={[styles.questionTitle, { fontSize: fs(24), lineHeight: fs(30) }]}
            >
              Where &amp; when?
            </Text>
            <Text style={[styles.questionHint, { fontSize: fs(15), lineHeight: fs(21) }]}>
              We filled in what we could for your {draft.assetName}. Just fix anything that looks off.
            </Text>

            {/* When */}
            <View style={styles.fieldGroup}>
              <Text style={[styles.inputLabel, { fontSize: fs(15.5) }]}>When did it happen?</Text>
              <View style={styles.chipWrap}>
                {(
                  [
                    { key: 'now', label: 'Just now' },
                    { key: 'earlier', label: 'Earlier today' },
                    { key: 'yesterday', label: 'Yesterday' },
                    { key: 'custom', label: 'Earlier this week' },
                  ] as const
                ).map((item) => {
                  const active = draft.whenOption === item.key;
                  return (
                    <Pressable
                      key={item.key}
                      testID={`report-when-${item.key}`}
                      onPress={() => {
                        hapticTap();
                        updateDraft({
                          whenOption: item.key,
                          whenLabel: item.key === 'now' ? formatNowTime() : item.label,
                        });
                      }}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: active, checked: active }}
                      style={[styles.pillChip, active && styles.pillChipActive]}
                    >
                      <Text
                        style={[
                          styles.pillChipText,
                          {
                            color: active ? PALETTE.inkOnDark : PALETTE.ink,
                            fontSize: fs(15),
                          },
                        ]}
                      >
                        {item.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Where */}
            <View style={styles.fieldGroup}>
              <Text style={[styles.inputLabel, { fontSize: fs(15.5) }]}>Where are you?</Text>
              <Text style={[styles.helperCaption, { fontSize: fs(13.5), lineHeight: fs(18) }]}>
                {locationDetectedNote}
              </Text>
              <TextInput
                testID="report-where-input"
                value={draft.where}
                onChangeText={(txt) => updateDraft({ where: txt })}
                placeholder="Road, landmark, or address"
                placeholderTextColor={PALETTE.inkMuted}
                accessibilityLabel="Location where the incident happened"
                style={[styles.textInput, { fontSize: fs(16) }]}
              />
              <View style={styles.chipWrap}>
                {LAKE_QUICK_LOCATIONS.map((loc) => (
                  <Pressable
                    key={loc}
                    onPress={() => {
                      hapticTap();
                      updateDraft({ where: loc });
                    }}
                    accessibilityRole="button"
                    style={[
                      styles.smallLocChip,
                      draft.where === loc && styles.smallLocChipActive,
                    ]}
                  >
                    <Ionicons
                      name="location-outline"
                      size={15}
                      color={draft.where === loc ? PALETTE.pineDeep : PALETTE.inkMuted}
                    />
                    <Text
                      style={[
                        styles.smallLocText,
                        { fontSize: fs(13.5) },
                      ]}
                    >
                      {loc.split(' — ')[0]}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>

            {/* Drivable check for car claims */}
            {draft.category === 'auto' ? (
              <View style={styles.fieldGroup}>
                <Text style={[styles.inputLabel, { fontSize: fs(15.5) }]}>
                  Can you still drive your Subaru safely?
                </Text>
                <View style={styles.twoBtnRow}>
                  <Pressable
                    testID="report-drivable-yes"
                    onPress={() => {
                      hapticTap();
                      updateDraft({ drivable: true });
                    }}
                    accessibilityRole="radio"
                    accessibilityState={{
                      selected: draft.drivable === true,
                      checked: draft.drivable === true,
                    }}
                    style={[
                      styles.choiceTile,
                      draft.drivable === true && styles.choiceTilePine,
                    ]}
                  >
                    <Ionicons
                      name="car-outline"
                      size={24}
                      color={draft.drivable === true ? '#E5B971' : PALETTE.pineDeep}
                    />
                    <Text
                      style={[
                        styles.choiceTileTitle,
                        {
                          color: draft.drivable === true ? '#FAF6EE' : PALETTE.ink,
                          fontSize: fs(16),
                        },
                      ]}
                    >
                      Yes, drives okay
                    </Text>
                  </Pressable>

                  <Pressable
                    testID="report-drivable-no"
                    onPress={() => {
                      hapticTap();
                      updateDraft({ drivable: false });
                    }}
                    accessibilityRole="radio"
                    accessibilityState={{
                      selected: draft.drivable === false,
                      checked: draft.drivable === false,
                    }}
                    style={[
                      styles.choiceTile,
                      draft.drivable === false && styles.choiceTileLantern,
                    ]}
                  >
                    <Ionicons
                      name="construct-outline"
                      size={24}
                      color={draft.drivable === false ? '#FFFDF9' : PALETTE.lantern}
                    />
                    <Text
                      style={[
                        styles.choiceTileTitle,
                        {
                          color: draft.drivable === false ? '#FFFDF9' : PALETTE.ink,
                          fontSize: fs(16),
                        },
                      ]}
                    >
                      No, need a tow
                    </Text>
                  </Pressable>
                </View>

                {draft.drivable === false ? (
                  <View style={styles.towReassuranceCard}>
                    <Text style={[styles.towTitle, { fontSize: fs(15.5) }]}>
                      Tow included · $0 out of pocket (up to 50 miles)
                    </Text>
                    <Text style={[styles.towBody, { fontSize: fs(14), lineHeight: fs(19) }]}>
                      We&apos;ll mark North Shore Towing on your claim right away. Need a truck immediately?
                    </Text>
                    <Pressable
                      onPress={() => setEmergencyMode('roadside')}
                      accessibilityRole="button"
                      style={styles.towCallLink}
                    >
                      <Ionicons name="call-outline" size={18} color={PALETTE.pineDeep} />
                      <Text style={[styles.towCallText, { fontSize: fs(14.5) }]}>
                        View 24/7 Cedar Lake Roadside number
                      </Text>
                    </Pressable>
                  </View>
                ) : null}
              </View>
            ) : null}

            <BigButton
              testID="report-step2-next"
              label="Looks right — Continue"
              onPress={() => goToStep(3)}
              rightIcon={<Ionicons name="arrow-forward" size={20} color={PALETTE.inkOnDark} />}
              style={{ marginTop: 8 }}
            />
          </View>
        ) : null}

        {/* STEP 3: Anyone Else, Photos & Short Note */}
        {draft.step === 3 ? (
          <View style={styles.stepWrap}>
            <Text
              accessibilityRole="header"
              style={[styles.questionTitle, { fontSize: fs(24), lineHeight: fs(30) }]}
            >
              Photos &amp; details
            </Text>
            <Text style={[styles.questionHint, { fontSize: fs(15), lineHeight: fs(21) }]}>
              Skip anything you can&apos;t do in the rain — you can always add photos later.
            </Text>

            {/* Anyone else involved */}
            <View style={styles.fieldGroup}>
              <Text style={[styles.inputLabel, { fontSize: fs(15.5) }]}>
                Was anyone else involved?
              </Text>
              <View style={styles.twoBtnRow}>
                <Pressable
                  testID="report-others-no"
                  onPress={() => {
                    hapticTap();
                    updateDraft({ anyoneElse: false });
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{
                    selected: draft.anyoneElse === false,
                    checked: draft.anyoneElse === false,
                  }}
                  style={[
                    styles.choiceTile,
                    draft.anyoneElse === false && styles.choiceTilePine,
                  ]}
                >
                  <Ionicons
                    name="person-outline"
                    size={22}
                    color={draft.anyoneElse === false ? '#E5B971' : PALETTE.pineDeep}
                  />
                  <Text
                    style={[
                      styles.choiceTileTitle,
                      {
                        color: draft.anyoneElse === false ? '#FAF6EE' : PALETTE.ink,
                        fontSize: fs(16),
                      },
                    ]}
                  >
                    No, just me
                  </Text>
                </Pressable>

                <Pressable
                  testID="report-others-yes"
                  onPress={() => {
                    hapticTap();
                    updateDraft({ anyoneElse: true });
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{
                    selected: draft.anyoneElse === true,
                    checked: draft.anyoneElse === true,
                  }}
                  style={[
                    styles.choiceTile,
                    draft.anyoneElse === true && styles.choiceTilePine,
                  ]}
                >
                  <Ionicons
                    name="people-outline"
                    size={22}
                    color={draft.anyoneElse === true ? '#E5B971' : PALETTE.pineDeep}
                  />
                  <Text
                    style={[
                      styles.choiceTileTitle,
                      {
                        color: draft.anyoneElse === true ? '#FAF6EE' : PALETTE.ink,
                        fontSize: fs(16),
                      },
                    ]}
                  >
                    Yes, someone else
                  </Text>
                </Pressable>
              </View>

              {draft.anyoneElse === true ? (
                <TextInput
                  testID="report-other-party-input"
                  value={draft.otherPartyInfo}
                  onChangeText={(txt) => updateDraft({ otherPartyInfo: txt })}
                  placeholder="Their name, phone, or license plate (optional)"
                  placeholderTextColor={PALETTE.inkMuted}
                  style={[styles.textInput, { fontSize: fs(15.5), marginTop: 10 }]}
                />
              ) : null}
            </View>

            {/* Photos */}
            <View style={styles.fieldGroup}>
              <Text style={[styles.inputLabel, { fontSize: fs(15.5) }]}>
                Photos (optional)
              </Text>

              <Pressable
                testID="report-add-photo-btn"
                onPress={() => {
                  hapticTap();
                  setCameraOpen(true);
                }}
                accessibilityRole="button"
                accessibilityLabel="Take or add a photo of the damage"
                style={({ pressed }) => [
                  styles.photoPickerBtn,
                  { opacity: pressed ? 0.88 : 1 },
                ]}
              >
                <Ionicons name="camera" size={24} color={PALETTE.pineDeep} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.photoPickerTitle, { fontSize: fs(16.5) }]}>
                    {draft.photos.length > 0 ? 'Add another photo' : 'Take or add a photo'}
                  </Text>
                  <Text style={[styles.photoPickerSub, { fontSize: fs(13.5) }]}>
                    Stored right on your phone, even with no signal
                  </Text>
                </View>
                <Ionicons name="add-circle-outline" size={24} color={PALETTE.pineDeep} />
              </Pressable>

              {draft.photos.length > 0 ? (
                <View style={styles.photoGrid}>
                  {draft.photos.map((ph) => (
                    <ClaimPhoto
                      key={ph.id}
                      photo={ph}
                      width={156}
                      height={108}
                      onRemove={() => {
                        hapticTap();
                        updateDraft({
                          photos: draft.photos.filter((p) => p.id !== ph.id),
                        });
                      }}
                    />
                  ))}
                </View>
              ) : null}
            </View>

            {/* Quick note chips + optional note input */}
            <View style={styles.fieldGroup}>
              <Text style={[styles.inputLabel, { fontSize: fs(15.5) }]}>
                Quick note (tap any that fit, or type)
              </Text>
              <View style={styles.chipWrap}>
                {QUICK_NOTES[draft.category].map((chip) => {
                  const included = draft.note.toLowerCase().includes(chip.toLowerCase());
                  return (
                    <Pressable
                      key={chip}
                      testID={`report-note-chip-${chip.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
                      onPress={() => handleAddQuickNote(chip)}
                      accessibilityRole="button"
                      style={[styles.noteChip, included && styles.noteChipActive]}
                    >
                      <Text
                        style={[
                          styles.noteChipText,
                          {
                            color: included ? PALETTE.inkOnDark : PALETTE.pineDeep,
                            fontSize: fs(14),
                          },
                        ]}
                      >
                        + {chip}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <TextInput
                testID="report-note-input"
                value={draft.note}
                onChangeText={(txt) => updateDraft({ note: txt })}
                placeholder="Anything else Dan should know? (optional)"
                placeholderTextColor={PALETTE.inkMuted}
                multiline
                accessibilityLabel="Short note about what happened"
                style={[styles.textInput, styles.multilineInput, { fontSize: fs(16) }]}
              />
            </View>

            <BigButton
              testID="report-step3-next"
              label="Review claim"
              onPress={() => goToStep(4)}
              rightIcon={<Ionicons name="arrow-forward" size={20} color={PALETTE.inkOnDark} />}
              style={{ marginTop: 8 }}
            />
          </View>
        ) : null}

        {/* STEP 4: Honest Summary, Deductible Preview & Send / Save Offline */}
        {draft.step === 4 ? (
          <View style={styles.stepWrap}>
            <Text
              accessibilityRole="header"
              style={[styles.questionTitle, { fontSize: fs(24), lineHeight: fs(30) }]}
            >
              Ready to {state.isOffline ? 'save' : 'send'}
            </Text>

            {/* Clean plain-English summary card */}
            <View style={styles.summaryCard}>
              <SummaryRow label="What happened" value={draft.what || selectedIncident?.what || 'Incident'} fs={fs} />
              <SummaryRow label="Covered item" value={`${draft.assetName} (${draft.policyId})`} fs={fs} />
              <SummaryRow label="Where" value={draft.where} fs={fs} />
              <SummaryRow label="When" value={draft.whenLabel} fs={fs} />
              <SummaryRow
                label="Safety"
                value={draft.safe === false ? 'Someone needs help' : 'Everyone is safe'}
                fs={fs}
              />
              {draft.category === 'auto' && draft.drivable !== null ? (
                <SummaryRow
                  label="Drivable"
                  value={draft.drivable ? 'Yes, drivable' : 'No — North Shore Towing requested'}
                  fs={fs}
                />
              ) : null}
              <SummaryRow
                label="Anyone else"
                value={
                  draft.anyoneElse
                    ? draft.otherPartyInfo || 'Yes, another person/vehicle'
                    : 'No, just me'
                }
                fs={fs}
              />
              {draft.note.trim() ? (
                <SummaryRow label="Note" value={draft.note.trim()} fs={fs} />
              ) : null}

              {draft.photos.length > 0 ? (
                <View style={styles.summaryPhotos}>
                  <Text style={[styles.summaryLabel, { fontSize: fs(13) }]}>
                    Photos attached ({draft.photos.length})
                  </Text>
                  <View style={styles.photoGrid}>
                    {draft.photos.map((ph) => (
                      <ClaimPhoto key={ph.id} photo={ph} width={140} height={96} showCaption={false} />
                    ))}
                  </View>
                </View>
              ) : null}
            </View>

            {/* Honest Upfront Coverage & Deductible Note */}
            <View style={styles.coverageHintCard}>
              <View style={styles.coverageHintHeader}>
                <Ionicons name="information-circle" size={20} color={PALETTE.moss} />
                <Text style={[styles.coverageHintTitle, { fontSize: fs(15.5) }]}>
                  What your policy covers here
                </Text>
              </View>
              <Text style={[styles.coverageHintBody, { fontSize: fs(14.5), lineHeight: fs(20) }]}>
                {inferredCoverage.deductibleNote}
              </Text>
            </View>

            {/* Honest Offline / Online Delivery Reassurance */}
            <View
              style={[
                styles.deliveryCard,
                state.isOffline ? styles.deliveryCardOffline : styles.deliveryCardOnline,
              ]}
            >
              <Ionicons
                name={state.isOffline ? 'cloud-offline-outline' : 'cloud-done-outline'}
                size={22}
                color={state.isOffline ? PALETTE.ochre : PALETTE.pineDeep}
              />
              <View style={{ flex: 1 }}>
                <Text style={[styles.deliveryTitle, { fontSize: fs(15.5) }]}>
                  {state.isOffline
                    ? 'No signal right now — saved on your phone'
                    : 'Signal is strong — sending right now'}
                </Text>
                <Text style={[styles.deliveryBody, { fontSize: fs(14), lineHeight: fs(19) }]}>
                  {state.isOffline
                    ? "We'll keep this safely on your phone even if you close the app, and send it automatically once signal returns."
                    : 'Dan Kowalski at our Cedar Bay office will receive this right away.'}
                </Text>
              </View>
            </View>

            <BigButton
              testID="report-submit-btn"
              label={state.isOffline ? 'Save to send when signal returns' : 'Send claim now'}
              subtitle={state.isOffline ? 'Sends automatically once back in range' : 'Reaches Cedar Bay office immediately'}
              variant={state.isOffline ? 'lantern' : 'pine'}
              loading={submitting}
              onPress={handleSubmit}
              icon={
                <Ionicons
                  name={state.isOffline ? 'save-outline' : 'send'}
                  size={21}
                  color="#FFFDF9"
                />
              }
            />

            <Pressable
              onPress={() => {
                hapticTap();
                clearDraft();
                router.replace('/(tabs)');
              }}
              accessibilityRole="button"
              style={styles.cancelLinkBtn}
            >
              <Text style={[styles.cancelLinkText, { fontSize: fs(14.5) }]}>
                Cancel and discard this report
              </Text>
            </Pressable>
          </View>
        ) : null}
      </ScrollView>

      <CameraStandInModal
        visible={cameraOpen}
        defaultSceneKey={defaultSceneKey}
        onClose={() => setCameraOpen(false)}
        onCapture={(photo: ClaimPhotoItem) => {
          updateDraft({ photos: [...draft.photos, photo] });
        }}
      />

      <EmergencyModal
        visible={emergencyMode !== null}
        mode={emergencyMode || '911'}
        locationLabel={draft.where}
        onClose={() => setEmergencyMode(null)}
      />
    </KeyboardAvoidingView>
  );
}

function SummaryRow({
  label,
  value,
  fs,
}: {
  label: string;
  value: string;
  fs: (n: number) => number;
}) {
  return (
    <View style={styles.summaryRow}>
      <Text style={[styles.summaryLabel, { fontSize: fs(13) }]}>{label}</Text>
      <Text style={[styles.summaryValue, { fontSize: fs(15.5), lineHeight: fs(21) }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: PALETTE.birchPaper,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingBottom: 10,
    gap: 8,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 48,
    paddingHorizontal: 8,
  },
  backText: {
    fontFamily: FONTS.bodyBold,
    color: PALETTE.pineDeep,
  },
  stepPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADII.pill,
    backgroundColor: PALETTE.birchMuted,
  },
  stepPillText: {
    fontFamily: FONTS.monoBold,
    color: PALETTE.inkSecondary,
  },
  headerCardBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: RADII.pill,
    backgroundColor: PALETTE.pineDeep,
  },
  headerCardText: {
    fontFamily: FONTS.bodyBold,
    color: PALETTE.inkOnDark,
  },
  progressTrack: {
    height: 4,
    backgroundColor: PALETTE.birchMuted,
    width: '100%',
  },
  progressFill: {
    height: 4,
    backgroundColor: PALETTE.lantern,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 18,
    paddingBottom: 42,
  },
  stepWrap: {
    gap: 14,
  },
  questionTitle: {
    fontFamily: FONTS.displayBold,
    color: PALETTE.ink,
  },
  questionHint: {
    fontFamily: FONTS.body,
    color: PALETTE.inkSecondary,
    marginTop: -6,
  },
  subHeading: {
    fontFamily: FONTS.displayBold,
    color: PALETTE.ink,
    marginTop: 8,
  },
  twoBtnRow: {
    flexDirection: 'row',
    gap: 12,
    flexWrap: 'wrap',
  },
  choiceTile: {
    flex: 1,
    minWidth: 150,
    minHeight: 82,
    padding: 14,
    borderRadius: RADII.md,
    backgroundColor: PALETTE.birchElevated,
    borderWidth: 1.5,
    borderColor: PALETTE.birchBorderStrong,
    justifyContent: 'center',
    alignItems: 'flex-start',
    gap: 8,
  },
  choiceTileMoss: {
    backgroundColor: PALETTE.moss,
    borderColor: PALETTE.moss,
  },
  choiceTileClay: {
    backgroundColor: PALETTE.clay,
    borderColor: PALETTE.clay,
  },
  choiceTilePine: {
    backgroundColor: PALETTE.pineDeep,
    borderColor: PALETTE.pineDeep,
  },
  choiceTileLantern: {
    backgroundColor: PALETTE.lantern,
    borderColor: PALETTE.lantern,
  },
  choiceTileTitle: {
    fontFamily: FONTS.bodyBold,
  },
  emergencyCallout: {
    backgroundColor: PALETTE.claySoft,
    borderWidth: 1.5,
    borderColor: PALETTE.clayBorder,
    borderRadius: RADII.md,
    padding: 16,
    gap: 10,
  },
  emergencyTitle: {
    fontFamily: FONTS.bodyBold,
    color: PALETTE.clay,
  },
  emergencyBody: {
    fontFamily: FONTS.body,
    color: PALETTE.ink,
  },
  incidentList: {
    gap: 10,
  },
  incidentCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 15,
    minHeight: 74,
    borderRadius: RADII.md,
    backgroundColor: PALETTE.birchElevated,
    borderWidth: 1.5,
    borderColor: PALETTE.birchBorder,
  },
  incidentCardSelected: {
    borderColor: PALETTE.pineDeep,
    borderWidth: 2,
    backgroundColor: PALETTE.pineSoft,
  },
  incidentIconBox: {
    width: 46,
    height: 46,
    borderRadius: 12,
    backgroundColor: PALETTE.pineSoft,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  incidentTextWrap: {
    flex: 1,
  },
  incidentTitle: {
    fontFamily: FONTS.bodyBold,
    color: PALETTE.ink,
  },
  incidentSub: {
    fontFamily: FONTS.body,
    color: PALETTE.inkSecondary,
    marginTop: 2,
  },
  fieldGroup: {
    gap: 8,
  },
  inputLabel: {
    fontFamily: FONTS.bodyBold,
    color: PALETTE.ink,
  },
  helperCaption: {
    fontFamily: FONTS.body,
    color: PALETTE.inkMuted,
  },
  textInput: {
    backgroundColor: PALETTE.birchElevated,
    borderWidth: 1.5,
    borderColor: PALETTE.birchBorderStrong,
    borderRadius: RADII.md,
    paddingHorizontal: 14,
    paddingVertical: 13,
    minHeight: 54,
    fontFamily: FONTS.body,
    color: PALETTE.ink,
  },
  multilineInput: {
    minHeight: 96,
    textAlignVertical: 'top',
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  pillChip: {
    minHeight: 48,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: RADII.pill,
    backgroundColor: PALETTE.birchElevated,
    borderWidth: 1.5,
    borderColor: PALETTE.birchBorderStrong,
    justifyContent: 'center',
  },
  pillChipActive: {
    backgroundColor: PALETTE.pineDeep,
    borderColor: PALETTE.pineDeep,
  },
  pillChipText: {
    fontFamily: FONTS.bodyBold,
  },
  smallLocChip: {
    minHeight: 44,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADII.pill,
    backgroundColor: PALETTE.birchMuted,
    borderWidth: 1,
    borderColor: PALETTE.birchBorder,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  smallLocChipActive: {
    borderColor: PALETTE.pineDeep,
    backgroundColor: PALETTE.pineSoft,
  },
  smallLocText: {
    fontFamily: FONTS.bodyMedium,
    color: PALETTE.ink,
  },
  towReassuranceCard: {
    backgroundColor: PALETTE.pineSoft,
    borderRadius: RADII.md,
    borderWidth: 1.5,
    borderColor: PALETTE.mossBorder,
    padding: 14,
    gap: 6,
    marginTop: 6,
  },
  towTitle: {
    fontFamily: FONTS.bodyBold,
    color: PALETTE.pineDeep,
  },
  towBody: {
    fontFamily: FONTS.body,
    color: PALETTE.inkSecondary,
  },
  towCallLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    marginTop: 2,
  },
  towCallText: {
    fontFamily: FONTS.bodyBold,
    color: PALETTE.pineDeep,
    textDecorationLine: 'underline',
  },
  photoPickerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 16,
    minHeight: 70,
    borderRadius: RADII.md,
    backgroundColor: PALETTE.birchElevated,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: PALETTE.pineDeep,
  },
  photoPickerTitle: {
    fontFamily: FONTS.bodyBold,
    color: PALETTE.pineDeep,
  },
  photoPickerSub: {
    fontFamily: FONTS.body,
    color: PALETTE.inkMuted,
    marginTop: 2,
  },
  photoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 8,
  },
  noteChip: {
    minHeight: 44,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: RADII.pill,
    backgroundColor: PALETTE.birchElevated,
    borderWidth: 1.5,
    borderColor: PALETTE.birchBorderStrong,
    justifyContent: 'center',
  },
  noteChipActive: {
    backgroundColor: PALETTE.pineDeep,
    borderColor: PALETTE.pineDeep,
  },
  noteChipText: {
    fontFamily: FONTS.bodySemiBold,
  },
  summaryCard: {
    backgroundColor: PALETTE.birchElevated,
    borderRadius: RADII.lg,
    borderWidth: 1.5,
    borderColor: PALETTE.birchBorder,
    padding: 16,
    gap: 12,
  },
  summaryRow: {
    borderBottomWidth: 1,
    borderBottomColor: PALETTE.birchMuted,
    paddingBottom: 10,
    gap: 2,
  },
  summaryLabel: {
    fontFamily: FONTS.monoBold,
    color: PALETTE.inkMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  summaryValue: {
    fontFamily: FONTS.bodySemiBold,
    color: PALETTE.ink,
  },
  summaryPhotos: {
    gap: 6,
  },
  coverageHintCard: {
    backgroundColor: PALETTE.mossSoft,
    borderRadius: RADII.md,
    borderWidth: 1.5,
    borderColor: PALETTE.mossBorder,
    padding: 14,
    gap: 6,
  },
  coverageHintHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  coverageHintTitle: {
    fontFamily: FONTS.bodyBold,
    color: PALETTE.moss,
  },
  coverageHintBody: {
    fontFamily: FONTS.body,
    color: PALETTE.ink,
  },
  deliveryCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    padding: 14,
    borderRadius: RADII.md,
    borderWidth: 1.5,
  },
  deliveryCardOffline: {
    backgroundColor: PALETTE.ochreBg,
    borderColor: PALETTE.ochreBorder,
  },
  deliveryCardOnline: {
    backgroundColor: PALETTE.pineSoft,
    borderColor: PALETTE.mossBorder,
  },
  deliveryTitle: {
    fontFamily: FONTS.bodyBold,
    color: PALETTE.ink,
  },
  deliveryBody: {
    fontFamily: FONTS.body,
    color: PALETTE.inkSecondary,
    marginTop: 2,
  },
  cancelLinkBtn: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelLinkText: {
    fontFamily: FONTS.bodySemiBold,
    color: PALETTE.inkMuted,
    textDecorationLine: 'underline',
  },
  confirmContent: {
    padding: 20,
    paddingTop: 28,
    gap: 20,
  },
  confirmCard: {
    borderRadius: RADII.xl,
    borderWidth: 2,
    padding: 22,
    alignItems: 'flex-start',
    gap: 12,
  },
  confirmIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmTitle: {
    fontFamily: FONTS.displayBold,
    color: PALETTE.ink,
  },
  confirmBody: {
    fontFamily: FONTS.body,
    color: PALETTE.ink,
  },
  confirmMeta: {
    width: '100%',
    backgroundColor: 'rgba(255,253,249,0.72)',
    borderRadius: RADII.md,
    padding: 12,
    marginTop: 4,
  },
  confirmMetaText: {
    fontFamily: FONTS.bodySemiBold,
    color: PALETTE.inkSecondary,
  },
  confirmActions: {
    gap: 12,
  },
});
