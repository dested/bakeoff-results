import type React from 'react';

import { Icon } from '@/art/Icons';
import { Press } from './kit';
import { C } from './theme';

const LABELS: Partial<Record<React.ComponentProps<typeof Icon>['name'], string>> = {
  back: 'Back',
  close: 'Close',
  share: 'Share',
  sound: 'Mute sounds',
  mute: 'Turn sounds on',
  shield: 'The rules',
  undo: 'Undo',
  trash: 'Clear',
};

export function IconBtn({ name, onPress, filmId, color = C.card, label }: { name: React.ComponentProps<typeof Icon>['name']; onPress: () => void; filmId?: string; color?: string; label?: string }) {
  return (
    <Press onPress={onPress} filmId={filmId} accessibilityLabel={label ?? LABELS[name] ?? name} radius={14} shadow={3} color={color} faceStyle={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={name} size={20} color={C.ink} strokeWidth={2.6} />
    </Press>
  );
}
