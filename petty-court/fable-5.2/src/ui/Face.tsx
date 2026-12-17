// Anybody's face: one of the eight invented friends, the player, or a real person added at the table.
import React from 'react';
import type { FriendId, PersonId } from '@/content/types';
import { Avatar, type Mood } from '@/art';
import { guestOf, isFriend } from '@/engine/sim';
import { S } from '@/engine/store';

export function Face({ id, size, mood, look, bg }: { id: PersonId; size: number; mood?: Mood; look?: number; bg?: boolean }) {
  if (id === 'you') return <Avatar id="you" look={look ?? S.you.look} size={size} mood={mood} bg={bg} />;
  if (isFriend(id)) return <Avatar id={id as FriendId} size={size} mood={mood} bg={bg} />;
  return <Avatar id="you" look={guestOf(id)?.look ?? 0} size={size} mood={mood} bg={bg} />;
}
