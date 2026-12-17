import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { AccessibilityInfo, Animated, Image, Modal, Platform, Pressable, ScrollView, TextInput, View, KeyboardAvoidingView } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Card, PageHeader, Pill, Row, Screen, Sheet, SectionTitle, MAX_W, useScreenTitle } from '../../ui/Layout';
import { Button } from '../../ui/Button';
import { Icon } from '../../ui/Icon';
import { T } from '../../ui/Text';
import { Avatar, call, StatusPill } from '../../ui/bits';
import { PhotoButtons, Thumbs } from '../../ui/PhotoButtons';
import { useScale } from '../../ui/scale';
import { absUrl } from '../../lib/api';
import { ago, dateFull, dateShort, dayTime, money, plural, time12 } from '../../lib/format';
import { kindInfo } from '../../lib/kinds';
import { discardMessage, flush, markSeen, refreshDetail, sendMessage, setViewing, useOnline, useStore } from '../../lib/store';
import { fonts, radius, useTheme } from '../../theme';
import type { ClaimDetail, Message, Task } from '../../types';

/* ---------------------------------------------------------------- pieces */
function Typing({ name }: { name: string }) {
  const t = useTheme();
  const vals = useRef([new Animated.Value(0.3), new Animated.Value(0.3), new Animated.Value(0.3)]).current;
  useEffect(() => {
    const loops = vals.map((v, i) =>
      Animated.loop(Animated.sequence([Animated.delay(i * 160), Animated.timing(v, { toValue: 1, duration: 320, useNativeDriver: Platform.OS !== 'web' }), Animated.timing(v, { toValue: 0.3, duration: 320, useNativeDriver: Platform.OS !== 'web' }), Animated.delay(320 - i * 160)]))
    );
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, []);
  return (
    <View testID="typing" role="status" aria-label={`${name} is typing`} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 4 }}>
      <View style={{ flexDirection: 'row', gap: 5, backgroundColor: t.surface2, paddingHorizontal: 14, paddingVertical: 14, borderRadius: radius.lg }}>
        {vals.map((v, i) => (
          <Animated.View key={i} style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: t.inkSoft, opacity: v }} />
        ))}
      </View>
      <T v="small">{name.split(' ')[0]} is typing…</T>
    </View>
  );
}

function PhotoViewer({ uri, onClose }: { uri: string | null; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={!!uri} transparent animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.94)', paddingTop: insets.top + 8, paddingBottom: insets.bottom + 8 }}>
        <View style={{ alignItems: 'flex-end', paddingHorizontal: 12 }}>
          <Button testID="viewer-close" variant="night" size="sm" icon="close" label="Close" onPress={onClose} />
        </View>
        {uri ? <Image source={{ uri }} resizeMode="contain" style={{ flex: 1, margin: 8 }} accessibilityLabel="Photo, full size" /> : null}
      </View>
    </Modal>
  );
}

function Bubble({ m, adjuster, onPhoto, pending }: { m: Message; adjuster?: ClaimDetail['adjuster']; onPhoto: (u: string) => void; pending?: 'sending' | 'waiting' }) {
  const t = useTheme();
  if (m.from === 'system') {
    return (
      <View style={{ alignItems: 'center', paddingVertical: 4 }}>
        <T v="small" align="center">
          {m.text} · {dayTime(m.at)}
        </T>
      </View>
    );
  }
  const mine = m.from === 'customer';
  return (
    <View style={{ flexDirection: 'row', justifyContent: mine ? 'flex-end' : 'flex-start', gap: 8, alignItems: 'flex-end' }} testID={mine ? 'msg-mine' : 'msg-theirs'}>
      {!mine && adjuster ? <Avatar initials={adjuster.initials} color={adjuster.color} size={40} /> : null}
      <View style={{ maxWidth: '82%', gap: 4 }}>
        <View
          accessible
          aria-label={`${mine ? 'You' : m.name} said: ${m.text}${m.photos.length ? `. ${plural(m.photos.length, 'photo')} attached.` : ''}. ${pending === 'waiting' ? 'Waiting for signal to send.' : pending === 'sending' ? 'Sending.' : dayTime(m.at)}`}
          style={{
            backgroundColor: mine ? t.brand : t.surface,
            borderWidth: mine ? 0 : 2,
            borderColor: t.line,
            borderRadius: radius.lg,
            borderBottomRightRadius: mine ? 6 : radius.lg,
            borderBottomLeftRadius: mine ? radius.lg : 6,
            padding: 12,
            gap: 8,
            opacity: pending ? 0.8 : 1,
          }}
        >
          {!mine ? (
            <T v="label" color="heading">
              {m.name}
            </T>
          ) : null}
          {m.text ? (
            <T v="body" color={mine ? t.onBrand : 'ink'} selectable>
              {m.text}
            </T>
          ) : null}
          {m.photos.length ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {m.photos.map((p, i) => (
                <Pressable key={p.id} role="button" aria-label={`Open photo ${i + 1}`} onPress={() => onPhoto(absUrl(p.url))}>
                  <Image source={{ uri: absUrl(p.url) }} style={{ width: 120, height: 90, borderRadius: 10, backgroundColor: '#ccc' }} />
                </Pressable>
              ))}
            </View>
          ) : null}
        </View>
        <T v="tiny" align={mine ? 'right' : 'left'}>
          {pending === 'waiting' ? 'Not sent yet. Waiting for signal' : pending === 'sending' ? 'Sending…' : dayTime(m.at)}
        </T>
      </View>
    </View>
  );
}

function StepsList({ steps }: { steps: ClaimDetail['steps'] }) {
  const t = useTheme();
  return (
    <View style={{ gap: 0 }} role="list" aria-label="Claim steps">
      {steps.map((s, i) => {
        const done = s.state === 'done';
        const now = s.state === 'now';
        const last = i === steps.length - 1;
        return (
          <View key={s.key} role="listitem" accessible aria-label={`${s.label}. ${done ? 'Done' : now ? 'Happening now' : 'Still to come'}${s.at && (done || now) ? `. ${dateShort(s.at)}` : ''}`} style={{ flexDirection: 'row', gap: 14 }}>
            <View style={{ alignItems: 'center', width: 32 }}>
              <View
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 16,
                  backgroundColor: done ? t.okSolid : now ? t.lantern : t.surface,
                  borderWidth: done ? 0 : 3,
                  borderColor: now ? t.warnLine : t.line,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {done ? <Icon name="check" size={20} color="#FFFFFF" grow={false} /> : now ? <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: '#1B1405' }} /> : null}
              </View>
              {!last ? <View style={{ flex: 1, width: 3, minHeight: 22, backgroundColor: done ? t.okSolid : t.line }} /> : null}
            </View>
            <View style={{ flex: 1, paddingBottom: last ? 0 : 16, gap: 2 }}>
              <T v={now ? 'bodyBold' : 'body'} color={s.state === 'todo' ? 'inkSoft' : 'ink'}>
                {s.label}
              </T>
              {s.note ? <T v="small">{s.note}</T> : null}
              {s.at && (done || now) ? <T v="tiny">{dateShort(s.at)}</T> : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}

/* ---------------------------------------------------------------- local (not yet sent) claim */
function LocalClaim({ clientId }: { clientId: string }) {
  const t = useTheme();
  const q = useStore((s) => s.queue.find((x) => x.sub.clientId === clientId));
  const sent = useStore((s) => s.justSent[clientId]);
  const ready = useStore((s) => s.ready);
  const online = useOnline();
  useEffect(() => {
    if (sent) router.replace({ pathname: '/claim/[id]', params: { id: sent.id } });
  }, [sent]);
  const info = kindInfo(q?.sub.kind);
  if (!q && !sent && ready) {
    return (
      <Screen tabs={false}>
        <PageHeader title="We can't find that claim" back backLabel="Claims" />
        <T v="body">It may already have been sent. Your claims are on the Claims tab.</T>
        <Button label="See my claims" onPress={() => router.replace('/claims')} />
      </Screen>
    );
  }
  const trouble = online && !!q?.lastError;
  return (
    <Screen tabs={false}>
      <View style={{ gap: 8, paddingTop: 6 }}>
        <Button testID="back" variant="quiet" size="sm" icon="arrow-left" label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/claims'))} style={{ marginLeft: -10, alignSelf: 'flex-start' }} />
        <T h={1} v="display">
          {q?.sub.what || info.title}
        </T>
      </View>
      <Card tone="warn" testID="local-banner">
        <View style={{ gap: 8 }} aria-live="polite">
          <Row>
            <Icon name={online && !trouble ? 'cloud-upload-outline' : 'cloud-off-outline'} size={30} color="warnInk" />
            <T v="heading" color="warnInk" style={{ flex: 1 }}>
              {online && !trouble ? 'Sending…' : 'Saved on your phone. Not sent yet.'}
            </T>
          </Row>
          <T v="body" color="warnInk">
            {q?.blocked
              ? 'Harbor & Pine could not accept it just now. It is still safe on this phone. Please try again, or call us.'
              : trouble
                ? 'We could not reach Harbor & Pine just now. Your claim is safe on this phone and we keep trying by ourselves.'
                : online
                  ? 'Your claim is on its way.'
                  : 'It will send by itself, once, as soon as you have signal. You do not need to do anything.'}
          </T>
          {online ? <Button testID="try-now" size="md" variant="secondary" label="Try sending now" icon="send" onPress={() => flush(true)} /> : null}
        </View>
      </Card>
      {q ? (
        <Card>
          <View style={{ gap: 10 }}>
            <T v="heading" h={2}>
              What you told us
            </T>
            <T v="body">
              <T v="bodyBold">Where: </T>
              {q.sub.where}
            </T>
            <T v="body">
              <T v="bodyBold">When: </T>
              {q.sub.whenLabel ?? dayTime(q.sub.when)}
            </T>
            {q.sub.note ? (
              <T v="body">
                <T v="bodyBold">Note: </T>
                {q.sub.note}
              </T>
            ) : null}
            {q.sub.photos.length ? <Thumbs photos={q.sub.photos} size={72} /> : null}
          </View>
        </Card>
      ) : null}
    </Screen>
  );
}

/* ---------------------------------------------------------------- the claim */
export default function ClaimScreen() {
  const { id, tab: tabParam } = useLocalSearchParams<{ id: string; tab?: string }>();
  if (typeof id === 'string' && id.startsWith('local:')) return <LocalClaim clientId={id.slice(6)} />;
  return <ServerClaim id={String(id)} initialTab={tabParam === 'messages' ? 'messages' : 'progress'} />;
}

function ServerClaim({ id, initialTab }: { id: string; initialTab: 'progress' | 'messages' }) {
  const t = useTheme();
  const scale = useScale();
  const summary = useStore((s) => s.me.claims.find((c) => c.id === id));
  const d = useStore((s) => s.details[id]);
  const outboxAll = useStore((s) => s.outbox);
  const outbox = useMemo(() => outboxAll.filter((m) => m.claimId === id), [outboxAll, id]);
  const online = useOnline();
  const [tab, setTab] = useState<'progress' | 'messages'>(initialTab);
  const [viewer, setViewer] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [attach, setAttach] = useState<{ id: string; dataUrl: string }[]>([]);
  const [sheet, setSheet] = useState<null | { task?: Task }>(null);
  const scroller = useRef<any>(null);
  const insets = useSafeAreaInsets();
  const titleRef = useScreenTitle(d?.title ?? 'Your claim');

  useEffect(() => {
    setViewing(id);
    refreshDetail(id);
    markSeen(id);
    return () => setViewing(null);
  }, [id]);
  useEffect(() => {
    if (tab === 'messages') markSeen(id);
  }, [tab, d?.messageCount, id]);
  useEffect(() => {
    const h = setInterval(() => refreshDetail(id), 2500);
    return () => clearInterval(h);
  }, [id]);

  const msgCount = (d?.messages.length ?? 0) + outbox.length;
  useEffect(() => {
    if (tab === 'messages') setTimeout(() => scroller.current?.scrollToEnd({ animated: true }), 80);
  }, [msgCount, tab, d?.adjusterTyping]);

  // tell screen-reader users when the adjuster writes
  const lastAdj = useMemo(() => [...(d?.messages ?? [])].reverse().find((m) => m.from === 'adjuster'), [d?.messages]);
  const [announce, setAnnounce] = useState('');
  const announced = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    if (!d) return;
    if (announced.current === undefined) {
      announced.current = lastAdj?.id ?? null; // what was already there when the page opened is not "new"
      return;
    }
    if (lastAdj && announced.current !== lastAdj.id) {
      announced.current = lastAdj.id;
      const msg = `New message from ${lastAdj.name}: ${lastAdj.text}`;
      setAnnounce(msg);
      try {
        AccessibilityInfo.announceForAccessibility(msg);
      } catch {}
    }
  }, [lastAdj?.id, !!d]);

  if (!d) {
    return (
      <Screen tabs={false}>
        <Button variant="quiet" size="sm" icon="arrow-left" label="Back" onPress={() => router.replace('/claims')} style={{ alignSelf: 'flex-start' }} />
        <T v="body">{summary ? 'Loading your claim…' : 'We could not find that claim.'}</T>
      </Screen>
    );
  }
  const adj = d.adjuster;
  const first = adj?.name.split(' ')[0] ?? 'Harbor & Pine';
  const openTasks = d.tasks.filter((x) => !x.done);
  const waiting = d.waitingOn === 'you' && openTasks.length > 0;
  const unreadNow = 0;

  const send = async () => {
    const body = text.trim();
    if (!body && !attach.length) return;
    const photos = attach;
    setText('');
    setAttach([]);
    await sendMessage(id, body, photos);
    setTab('messages');
  };

  const onTaskPhotos = async (task: Task, ps: { id: string; dataUrl: string }[]) => {
    setSheet(null);
    await sendMessage(id, task.kind === 'document' ? `Here is: ${task.title}` : `Here are the photos you asked for: ${task.title}`, ps, task.id);
    setTab('messages');
  };

  const quick = async (task: Task, answer: string) => {
    await sendMessage(id, answer, [], task.id);
    setTab('messages');
  };

  const drivable = (task: Task) => /drive/i.test(task.title);

  const messages = d.messages;
  const pendings: Message[] = outbox.map((m) => ({
    id: m.sub.clientId,
    clientId: m.sub.clientId,
    claimId: id,
    from: 'customer',
    name: 'You',
    text: m.sub.text,
    at: m.sub.createdAt,
    photos: m.sub.photos.map((p) => ({ id: p.id, url: p.dataUrl })),
  }));

  /* ------- fixed header with tabs ------- */
  const header = (
    <View style={{ backgroundColor: t.bg, borderBottomWidth: tab === 'messages' ? 1.5 : 0, borderBottomColor: t.line }}>
      <View style={{ width: '100%', maxWidth: MAX_W, alignSelf: 'center', paddingHorizontal: 18, paddingTop: 6, gap: 8, paddingBottom: 10 }}>
        <Row style={{ justifyContent: 'space-between', minHeight: 48 }} wrap>
          <Button testID="back" variant="quiet" size="sm" icon="arrow-left" label="Claims" a11yLabel="Back to your claims" onPress={() => (router.canGoBack() ? router.back() : router.replace('/claims'))} style={{ marginLeft: -10 }} />
          <T v="small">{d.number}</T>
        </Row>
        {tab === 'messages' && scale >= 1.3 ? (
          <T h={1} v="heading" ref={titleRef} {...({ tabIndex: -1 } as any)}>
            {d.title}
          </T>
        ) : null}
        {tab === 'messages' && scale >= 1.3 ? null : (
          <T h={1} v="title" testID="claim-title" ref={titleRef} {...({ tabIndex: -1 } as any)}>
            {d.title}
          </T>
        )}
        <View role="tablist" style={{ flexDirection: scale >= 1.45 ? 'column' : 'row', backgroundColor: t.surface2, borderRadius: scale >= 1.45 ? radius.lg : radius.pill, padding: 4, gap: 4 }}>
          {(['progress', 'messages'] as const).map((k) => {
            const on = tab === k;
            const n = 0; // no count badge: a total looks like "unread" and isn't
            return (
              <Pressable
                key={k}
                testID={`tab-${k}`}
                role="tab"
                aria-selected={on}
                onPress={() => setTab(k)}
                style={{ flex: scale >= 1.45 ? undefined : 1, minHeight: 52, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: on ? t.surface : 'transparent', borderWidth: on ? 2 : 0, borderColor: t.brand, flexDirection: 'row', gap: 6 }}
              >
                <T v="bodyBold" color={on ? 'heading' : 'inkSoft'}>
                  {k === 'progress' ? 'Progress' : 'Messages'}
                </T>
                {k === 'messages' && n > 0 ? (
                  <View style={{ minWidth: 28, height: 28, borderRadius: 14, paddingHorizontal: 7, backgroundColor: on ? t.brand : t.inkSoft, alignItems: 'center', justifyContent: 'center' }}>
                    <T v="label" color={on ? t.onBrand : t.bg} maxScale={1.3}>
                      {String(n)}
                    </T>
                  </View>
                ) : null}
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );

  /* ------- progress ------- */
  const progress = (
    <Screen tabs={false}>
      <View style={{ gap: 8 }}>
        <Row wrap gap={8}>
          <StatusPill status={d.status} label={d.statusLabel} />
        </Row>
        <T v="body" color="inkSoft">
          Reported {dateFull(d.reportedAt)} · {d.where}
        </T>
      </View>

      {waiting ? (
        <Card tone="warn" testID="waiting-card" border={3}>
          <View style={{ gap: 12 }} aria-live="polite">
            <Row>
              <Icon name="alert-circle" size={32} color="warnInk" />
              <T h={2} v="title" color="warnInk" style={{ flex: 1 }}>
                Waiting on you
              </T>
            </Row>
            <T v="body" color="warnInk">
              {first} cannot move your claim forward until you send {openTasks.length === 1 ? 'this' : 'these'}:
            </T>
            {openTasks.map((task) => {
              const queuedFor = outbox.some((m) => m.sub.taskId === task.id);
              return (
              <View key={task.id} testID={`task-${task.id}`} style={{ backgroundColor: t.surface, borderRadius: radius.md, padding: 14, gap: 8, borderWidth: 2, borderColor: t.warnLine }}>
                <T v="bodyBold">{task.title}</T>
                <T v="body">{task.detail}</T>
                {task.dueAt ? <T v="small">Please send by {dateShort(task.dueAt)}.</T> : null}
                {queuedFor ? (
                  <Row gap={8} style={{ alignItems: 'flex-start' }}>
                    <Icon name="clock-check-outline" size={24} color="brand" />
                    <T v="bodyBold" color="brand" style={{ flex: 1 }}>
                      {online ? 'Sending your answer…' : 'Saved on your phone. It will send when you have signal.'}
                    </T>
                  </Row>
                ) : task.kind === 'answer' && drivable(task) ? (
                  <Row wrap gap={8}>
                    <Button testID="answer-drive-yes" size="md" label="Yes, I can drive it" onPress={() => quick(task, 'Yes, I can still drive it.')} />
                    <Button testID="answer-drive-no" size="md" variant="secondary" label="No, I need a tow" onPress={() => quick(task, 'No, I cannot drive it. I need a tow, please.')} />
                  </Row>
                ) : task.kind === 'answer' ? (
                  <Button testID={`answer-${task.id}`} size="md" icon="message-text-outline" label="Write your answer" onPress={() => { setTab('messages'); setText(''); }} />
                ) : (
                  <Button testID={`add-${task.id}`} size="md" icon={task.kind === 'document' ? 'file-document-outline' : 'camera'} label={task.kind === 'document' ? 'Add a photo of it' : 'Add photos'} onPress={() => setSheet({ task })} />
                )}
              </View>
              );
            })}
          </View>
        </Card>
      ) : null}

      <Card tone={waiting ? 'plain' : 'brand'}>
        <View style={{ gap: 6 }}>
          <T v="label" color="inkSoft">
            Where your claim is now
          </T>
          <T v="heading">{d.headline}</T>
        </View>
      </Card>

      <Card testID="who-has-it">
        <View style={{ gap: 12 }}>
          <T v="label" color="inkSoft">
            Who has it
          </T>
          {adj ? (
            <>
              <Row gap={14} style={{ alignItems: 'flex-start' }}>
                <Avatar initials={adj.initials} color={adj.color} size={56} />
                <View style={{ flex: 1, gap: 2 }}>
                  <T v="heading">{adj.name}</T>
                  <T v="body">{adj.role}</T>
                  <T v="small">{adj.hours}</T>
                </View>
              </Row>
              <Row wrap gap={8}>
                <Button testID="message-adjuster" size="md" icon="message-text-outline" label={`Message ${first}`} onPress={() => setTab('messages')} />
                <Button size="md" variant="secondary" icon="phone" label={`Call ${adj.phone}`} onPress={() => call(adj.phone)} />
              </Row>
            </>
          ) : (
            <T v="body">{d.holder}</T>
          )}
        </View>
      </Card>

      <Card>
        <View style={{ gap: 6 }}>
          <T v="label" color="inkSoft">
            What happens next
          </T>
          <T v="heading" h={2}>
            {d.next.title}
          </T>
          <T v="body">{d.next.text}</T>
          {d.next.when ? <Pill tone="lake" icon="clock-outline" label={d.next.when} /> : null}
        </View>
      </Card>

      <SectionTitle>The steps</SectionTitle>
      <Card>
        <StepsList steps={d.steps} />
      </Card>

      <SectionTitle>The money</SectionTitle>
      <Card>
        <View style={{ gap: 8 }}>
          <Row style={{ justifyContent: 'space-between' }} gap={8}>
            <T v="body" style={{ flexShrink: 1 }}>
              You pay first (deductible)
            </T>
            <T v="bodyBold">{money(d.money.deductibleCents)}</T>
          </Row>
          {d.money.estimateCents != null ? (
            <Row style={{ justifyContent: 'space-between' }} gap={8}>
              <T v="body" style={{ flexShrink: 1 }}>
                Estimated repair
              </T>
              <T v="bodyBold">{money(d.money.estimateCents)}</T>
            </Row>
          ) : null}
          {d.money.paidCents != null ? (
            <Row style={{ justifyContent: 'space-between' }} gap={8}>
              <T v="body" style={{ flexShrink: 1 }}>
                We paid you {d.money.paidAt ? `(${dateShort(d.money.paidAt)})` : ''}
              </T>
              <T v="bodyBold" color="ok">
                {money(d.money.paidCents)}
              </T>
            </Row>
          ) : null}
          {d.money.note ? <T v="small">{d.money.note}</T> : null}
          {d.coverageNote ? <T v="body">{d.coverageNote}</T> : null}
        </View>
      </Card>

      <SectionTitle>What you told us</SectionTitle>
      <Card>
        <T v="body">{d.summary}</T>
      </Card>
    </Screen>
  );

  /* ------- messages ------- */
  const messagesPane = (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView ref={scroller} style={{ flex: 1 }} contentContainerStyle={{ padding: 18, gap: 12, width: '100%', maxWidth: MAX_W, alignSelf: 'center' }} keyboardShouldPersistTaps="handled">
        {messages.length === 0 && pendings.length === 0 ? <T v="body">No messages yet. Write to {first} below.</T> : null}
        {messages.map((m) => (
          <Bubble key={m.id} m={m} adjuster={adj} onPhoto={setViewer} />
        ))}
        {pendings.map((m) => {
          const ob = outbox.find((x) => x.sub.clientId === m.id);
          return (
            <View key={m.id} style={{ gap: 6 }}>
              <Bubble m={m} onPhoto={setViewer} pending={online ? 'sending' : 'waiting'} />
              {ob?.blocked ? (
                <View style={{ alignSelf: 'flex-end', alignItems: 'flex-end', gap: 6 }}>
                  <T v="small" color="danger" align="right" aria-live="polite">
                    Harbor & Pine could not take this message. It is still on your phone.
                  </T>
                  <Row gap={8}>
                    <Button testID="msg-retry" size="sm" label="Try again" onPress={() => flush(true)} />
                    <Button testID="msg-remove" size="sm" variant="secondary" label="Remove it" onPress={() => discardMessage(m.id)} />
                  </Row>
                </View>
              ) : null}
            </View>
          );
        })}
        {d.adjusterTyping && adj ? <Typing name={adj.name} /> : null}
      </ScrollView>
      <View style={{ backgroundColor: t.surface, borderTopWidth: 1.5, borderTopColor: t.line, paddingBottom: insets.bottom }}>
        <View style={{ width: '100%', maxWidth: MAX_W, alignSelf: 'center', padding: 12, gap: 8 }}>
          {attach.length ? <Thumbs photos={attach} size={64} onRemove={(pid) => setAttach(attach.filter((a) => a.id !== pid))} /> : null}
          {!online ? (
            <T v="small" color="warnInk" aria-live="polite">
              No signal. Your message will be saved and sent when you are back.
            </T>
          ) : null}
          <Row gap={8} style={{ alignItems: 'flex-end' }}>
            <Pressable testID="attach" role="button" aria-label="Add a photo" onPress={() => setSheet({})} style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: t.surface2, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="camera-plus-outline" size={28} color="brand" />
            </Pressable>
            <TextInput
              testID="composer"
              aria-label={`Message to ${first}`}
              placeholder={`Write to ${first}…`}
              placeholderTextColor={t.inkSoft}
              value={text}
              onChangeText={setText}
              multiline
              style={[{ flex: 1, minHeight: 56, maxHeight: 140, borderRadius: radius.lg, borderWidth: 2, borderColor: t.line, backgroundColor: t.bg, paddingHorizontal: 14, paddingVertical: 12, fontFamily: fonts.body, fontSize: 18 * scale, color: t.ink }, (Platform.OS === 'web' ? { outlineStyle: 'none' } : null) as any]}
            />
            <Pressable
              testID="send-message"
              role="button"
              aria-label="Send message"
              onPress={send}
              disabled={!text.trim() && !attach.length}
              style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: t.brand, alignItems: 'center', justifyContent: 'center', opacity: !text.trim() && !attach.length ? 0.4 : 1 }}
            >
              <Icon name="send" size={26} color={t.onBrand} />
            </Pressable>
          </Row>
        </View>
      </View>
    </KeyboardAvoidingView>
  );

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }} testID="claim-screen">
      {header}
      {tab === 'progress' ? progress : messagesPane}
      <View aria-live="polite" role="status" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', opacity: 0 }}>
        <T v="tiny">{announce}</T>
      </View>
      <PhotoViewer uri={viewer} onClose={() => setViewer(null)} />
      <Sheet visible={!!sheet} onClose={() => setSheet(null)} title={sheet?.task ? sheet.task.title : 'Add photos'}>
        <T v="body">{sheet?.task ? sheet.task.detail : 'Photos go to your adjuster in this conversation.'}</T>
        <PhotoButtons
          kind={d.kind}
          testIDPrefix="thread-photo"
          onAdd={(ps) => {
            if (sheet?.task) onTaskPhotos(sheet.task, ps);
            else {
              setAttach([...attach, ...ps]);
              setSheet(null);
              setTab('messages');
            }
          }}
        />
      </Sheet>
    </View>
  );
}
