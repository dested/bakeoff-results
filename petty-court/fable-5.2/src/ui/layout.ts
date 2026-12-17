import type React from 'react';
import { useWindowDimensions, type ScrollView, type View } from 'react-native';

export type ViewRef = React.ComponentRef<typeof View>;
export type ScrollRef = React.ComponentRef<typeof ScrollView>;

/** The app is a phone-width column, even when a browser window is wider. */
export const MAX_W = 500;
export function useW(): number {
  const { width } = useWindowDimensions();
  return Math.min(width, MAX_W);
}
export function useH(): number {
  return useWindowDimensions().height;
}
