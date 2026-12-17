import { router } from 'expo-router';

/** Leave any full-screen flow and land on one of the main tabs without stacking extra screens. */
export function goTab(path: '/' | '/card' | '/claims' | '/policy' | '/bill') {
  try {
    if (router.canDismiss()) router.dismissAll();
  } catch {}
  router.navigate(path as any);
}
