import React from 'react';
import { Avatar } from '@/art/Avatar';
import type { Mood, PersonId } from '@/types';
import { useStore } from '@/store/store';

export function Person({ id, size = 48, mood = 'neutral', ring, bust }: { id: PersonId; size?: number; mood?: Mood; ring?: string; bust?: boolean }) {
  const face = useStore((s) => s.me.face);
  if (id === 'you') return <Avatar face={face} mood={mood} size={size} ring={ring} bust={bust} />;
  return <Avatar id={id} mood={mood} size={size} ring={ring} bust={bust} />;
}
