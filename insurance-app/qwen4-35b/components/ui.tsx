import React from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
  type TextStyle,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { C, F, R, shadow } from '../lib/theme';
import { useStore } from '../lib/store';

type Tone = 'pine' | 'marigold' | 'amber' | 'moss' | 'lake' | 'neutral';

const toneBg: Record<Tone, string> = {
  pine: C.pineSoft,
  marigold: C.marigoldSoft,
  amber: C.amberSoft,
  moss: C.mossSoft,
  lake: C.lakeSoft,
  neutral: C.cardAlt,
};
const toneFg: Record<Tone, string> = {
  pine: C.pine,
  marigold: C.marigoldDeep,
  amber: C.amber,
  moss: C.moss,
  lake: C.lake,
  neutral: C.inkSoft,
};

export function Card({
  children,
  style,
  onPress,
  nativeID,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  nativeID?: string;
}) {
  const { fs } = useStore();
  const base: ViewStyle = {
    backgroundColor: C.card,
    borderRadius: R.lg,
    padding: fs(16),
    borderWidth: 1,
    borderColor: C.line,
    ...shadow,
  };
  if (onPress) {
    return (
      <Pressable
        nativeID={nativeID}
        onPress={onPress}
        accessibilityRole="button"
        style={({ pressed }) => [base, style, pressed && { opacity: 0.85 }]}
      >
        {children}
      </Pressable>
    );
  }
  return (
    <View nativeID={nativeID} style={[base, style]}>
      {children}
    </View>
  );
}

export function Btn({
  label,
  onPress,
  kind = 'primary',
  size = 'md',
  icon,
  full,
  disabled,
  nativeID,
  style,
  sub,
}: {
  label: string;
  onPress?: () => void;
  kind?: 'primary' | 'accent' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  icon?: React.ComponentProps<typeof MaterialCommunityIcons>['name'];
  full?: boolean;
  disabled?: boolean;
  nativeID?: string;
  style?: StyleProp<ViewStyle>;
  sub?: string;
}) {
  const { fs } = useStore();
  const heights = { sm: 44, md: 52, lg: 60 };
  const fontSizes = { sm: 15, md: 17, lg: 19 };
  const bg =
    kind === 'primary'
      ? C.pine
      : kind === 'accent'
        ? C.marigold
        : kind === 'danger'
          ? C.amber
          : kind === 'secondary'
            ? C.card
            : 'transparent';
  const fg =
    kind === 'primary' || kind === 'danger'
      ? C.cream
      : kind === 'accent'
        ? C.pineDeep
        : C.ink;
  const [pressed, setPressed] = React.useState(false);
  return (
    <Pressable
      nativeID={nativeID}
      onPress={disabled ? undefined : onPress}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      style={({ pressed: p }) => [
        styles.btn,
        {
          minHeight: heights[size],
          backgroundColor: bg,
          borderColor: kind === 'secondary' ? C.line : 'transparent',
          opacity: disabled ? 0.45 : p || pressed ? 0.85 : 1,
          alignSelf: full ? 'stretch' : 'center',
          width: full ? undefined : undefined,
        },
        style,
      ]}
    >
      {icon ? (
        <MaterialCommunityIcons name={icon} size={fs(fontSizes[size]) + 4} color={fg} style={{ marginRight: 8 }} />
      ) : null}
      <View style={{ flexGrow: 1, alignItems: kind === 'ghost' ? 'flex-start' : 'center' }}>
        <Text
          style={{
            color: fg,
            fontSize: fs(fontSizes[size]),
            fontWeight: '700',
            fontFamily: F.body,
          }}
        >
          {label}
        </Text>
        {sub ? (
          <Text style={{ color: fg, opacity: 0.75, fontSize: fs(13), marginTop: 1 }}>{sub}</Text>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: R.pill,
    paddingHorizontal: 22,
    paddingVertical: 10,
    borderWidth: 1.5,
  },
});

export function Chip({
  label,
  selected,
  onPress,
  icon,
  sub,
  nativeID,
  tone = 'pine',
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: React.ComponentProps<typeof MaterialCommunityIcons>['name'];
  sub?: string;
  nativeID?: string;
  tone?: Tone;
}) {
  const { fs } = useStore();
  return (
    <Pressable
      nativeID={nativeID}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      accessibilityLabel={label}
      style={({ pressed }) => [
        {
          flexDirection: 'row',
          alignItems: 'center',
          minHeight: 50,
          paddingHorizontal: 16,
          paddingVertical: 10,
          borderRadius: R.pill,
          borderWidth: selected ? 2 : 1.5,
          borderColor: selected ? toneFg[tone] : C.line,
          backgroundColor: selected ? toneBg[tone] : C.card,
          opacity: pressed ? 0.8 : 1,
        },
      ]}
    >
      {icon ? (
        <MaterialCommunityIcons
          name={icon}
          size={fs(20)}
          color={selected ? toneFg[tone] : C.inkSoft}
          style={{ marginRight: 8 }}
        />
      ) : null}
      <View>
        <Text style={{ fontSize: fs(16), fontWeight: selected ? '800' : '600', color: selected ? toneFg[tone] : C.ink }}>
          {label}
        </Text>
        {sub ? <Text style={{ fontSize: fs(13), color: C.inkSoft, marginTop: 1 }}>{sub}</Text> : null}
      </View>
      {selected ? (
        <MaterialCommunityIcons name="check-circle" size={fs(20)} color={toneFg[tone]} style={{ marginLeft: 8 }} />
      ) : null}
    </Pressable>
  );
}

export function Pill({
  label,
  tone = 'neutral',
  icon,
}: {
  label: string;
  tone?: Tone;
  icon?: React.ComponentProps<typeof MaterialCommunityIcons>['name'];
}) {
  const { fs } = useStore();
  return (
    <View
      accessibilityRole="text"
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        alignSelf: 'flex-start',
        backgroundColor: toneBg[tone],
        borderRadius: R.pill,
        paddingHorizontal: 12,
        paddingVertical: 5,
        gap: 5,
      }}
    >
      {icon ? <MaterialCommunityIcons name={icon} size={fs(14)} color={toneFg[tone]} /> : null}
      <Text style={{ color: toneFg[tone], fontSize: fs(13), fontWeight: '800' }}>{label}</Text>
    </View>
  );
}

export function Banner({
  tone = 'amber',
  icon,
  title,
  body,
  actionLabel,
  onAction,
  nativeID,
}: {
  tone?: Tone;
  icon: React.ComponentProps<typeof MaterialCommunityIcons>['name'];
  title: string;
  body?: string;
  actionLabel?: string;
  onAction?: () => void;
  nativeID?: string;
}) {
  const { fs } = useStore();
  return (
    <View
      nativeID={nativeID}
      accessibilityRole="alert"
      style={{
        backgroundColor: toneBg[tone],
        borderColor: toneFg[tone],
        borderWidth: 1.5,
        borderRadius: R.lg,
        padding: fs(14),
        flexDirection: 'row',
        gap: 12,
        alignItems: 'flex-start',
      }}
    >
      <View
        style={{
          width: fs(40),
          height: fs(40),
          borderRadius: 20,
          backgroundColor: toneFg[tone],
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <MaterialCommunityIcons name={icon} size={fs(22)} color={C.cream} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={{ fontSize: fs(16), fontWeight: '800', color: toneFg[tone] }}>{title}</Text>
        {body ? <Text style={{ fontSize: fs(14.5), color: C.ink, marginTop: 3, lineHeight: fs(21) }}>{body}</Text> : null}
        {actionLabel && onAction ? (
          <View style={{ marginTop: 10 }}>
            <Btn label={actionLabel} onPress={onAction} kind="primary" size="sm" />
          </View>
        ) : null}
      </View>
    </View>
  );
}

export function SectionLabel({ children }: { children: React.ReactNode }) {
  const { fs } = useStore();
  return (
    <Text
      accessibilityRole="header"
      style={{
        fontSize: fs(13),
        fontWeight: '800',
        color: C.inkFaint,
        letterSpacing: 1.2,
        textTransform: 'uppercase',
        marginBottom: 8,
        marginTop: 4,
      }}
    >
      {children}
    </Text>
  );
}

export function NetChip({ compact }: { compact?: boolean }) {
  const { fs, online, claims } = useStore();
  const waiting = claims.filter((c) => c.localStatus === 'queued' || c.localStatus === 'sending').length;
  let icon: React.ComponentProps<typeof MaterialCommunityIcons>['name'] = 'wifi';
  let label = 'Online';
  let tone: Tone = 'moss';
  if (!online) {
    icon = 'signal-off';
    label = 'No signal';
    tone = 'amber';
  } else if (waiting > 0) {
    icon = 'cloud-upload';
    label = 'Sending…';
    tone = 'lake';
  }
  return (
    <View
      accessibilityRole="text"
      accessibilityLabel={label}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        backgroundColor: toneBg[tone],
        borderRadius: R.pill,
        paddingHorizontal: 11,
        paddingVertical: 6,
      }}
    >
      <MaterialCommunityIcons name={icon} size={fs(15)} color={toneFg[tone]} />
      {!compact ? (
        <Text style={{ color: toneFg[tone], fontSize: fs(13), fontWeight: '800' }}>{label}</Text>
      ) : null}
    </View>
  );
}

export function AaButton() {
  const { fs, textScale, setTextScale } = useStore();
  const steps = [1, 1.15, 1.35, 1.6];
  const names = ['Standard', 'Large', 'Larger', 'Largest'];
  const idx = Math.max(0, steps.indexOf(textScale));
  const next = (idx + 1) % steps.length;
  return (
    <Pressable
      nativeID="film-text-size"
      onPress={() => setTextScale(steps[next])}
      accessibilityRole="button"
      accessibilityLabel={`Text size: ${names[idx]}. Tap to change.`}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        backgroundColor: C.card,
        borderWidth: 1.5,
        borderColor: C.line,
        borderRadius: R.pill,
        paddingHorizontal: 11,
        paddingVertical: 6,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <MaterialCommunityIcons name="format-size" size={fs(16)} color={C.ink} />
      <Text style={{ fontSize: fs(13), fontWeight: '800', color: C.ink }}>{names[idx]}</Text>
    </Pressable>
  );
}

export function claimStatus(claim: {
  localStatus?: 'queued' | 'sending' | 'sent';
  serverStatus?: 'received' | 'adjuster' | 'waiting_you' | 'closed';
}): { label: string; tone: Tone; icon: React.ComponentProps<typeof MaterialCommunityIcons>['name'] } {
  if (claim.localStatus === 'queued')
    return { label: 'Saved on this phone', tone: 'marigold', icon: 'cellphone' };
  if (claim.localStatus === 'sending')
    return { label: 'Sending…', tone: 'lake', icon: 'cloud-upload' };
  switch (claim.serverStatus) {
    case 'received':
      return { label: 'Received', tone: 'lake', icon: 'check-circle' };
    case 'adjuster':
      return { label: 'Dana has it', tone: 'pine', icon: 'account-group' };
    case 'waiting_you':
      return { label: 'Waiting on you', tone: 'amber', icon: 'alert-circle' };
    case 'closed':
      return { label: 'Paid & closed', tone: 'moss', icon: 'check-circle' };
    default:
      return { label: 'In review', tone: 'neutral', icon: 'clock-outline' };
  }
}

export function StatusPill({
  claim,
}: {
  claim: { localStatus?: 'queued' | 'sending' | 'sent'; serverStatus?: 'received' | 'adjuster' | 'waiting_you' | 'closed' };
}) {
  const s = claimStatus(claim);
  return <Pill label={s.label} tone={s.tone} icon={s.icon} />;
}