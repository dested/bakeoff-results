// The camera in a browser. Uses a real webcam if the browser has one; if not,
// a stand-in viewfinder is drawn so taking photos is never a dead end.
import { router, useLocalSearchParams } from 'expo-router';
import { createElement, useEffect, useRef, useState } from 'react';
import { Animated, Image, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { cameraHasReceiver, finishCamera, pickFromLibrary, type ShotKind } from '../lib/camera';
import { savePhoto } from '../lib/photos';
import { getJSON, removeItem, setJSON } from '../lib/storage';
import { getState, persist, setState } from '../lib/store';
import { isFilm } from '../lib/env';
import { feedback } from '../lib/feedback';
import { paintScene, stampPhoto } from '../lib/scene';
import { fonts } from '../theme';
import { Icon, T } from '../ui';

const W = 720;
const H = 960;

export default function CameraScreen() {
  const params = useLocalSearchParams<{ kind?: string; title?: string }>();
  const kind = (params.kind as ShotKind) || 'generic';
  const insets = useSafeAreaInsets();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [mode, setMode] = useState<'starting' | 'webcam' | 'stand-in'>('starting');
  // Shots are kept on the phone as they're taken, so a reload doesn't lose them.
  const restored = useRef<string[] | null>(null);
  if (restored.current === null) restored.current = cameraHasReceiver() ? [] : getJSON<string[]>('cameraShots', []);
  const [shots, setShots] = useState<string[]>(restored.current);
  const shotsRef = useRef<string[]>(restored.current);
  const finished = useRef(false);
  const flash = useRef(new Animated.Value(0)).current;
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    if (cameraHasReceiver()) removeItem('cameraShots');
  }, []);

  // Try a real camera first (not in the film), then fall back to the stand-in.
  useEffect(() => {
    let cancelled = false;
    const md: any = typeof navigator !== 'undefined' ? (navigator as any).mediaDevices : null;
    if (isFilm || !md?.getUserMedia) {
      setMode('stand-in');
      return;
    }
    const t = setTimeout(() => !cancelled && setMode((m) => (m === 'starting' ? 'stand-in' : m)), 2500);
    md.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } }, audio: false })
      .then((stream: MediaStream) => {
        if (cancelled) {
          stream.getTracks().forEach((tr) => tr.stop());
          return;
        }
        streamRef.current = stream;
        setMode('webcam');
      })
      .catch(() => !cancelled && setMode('stand-in'));
    return () => {
      cancelled = true;
      clearTimeout(t);
      streamRef.current?.getTracks().forEach((tr) => tr.stop());
    };
  }, []);

  useEffect(() => {
    if (mode === 'webcam' && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      videoRef.current.play().catch(() => {});
    }
  }, [mode]);

  // Draw the stand-in viewfinder.
  useEffect(() => {
    if (mode !== 'stand-in') return;
    let raf = 0;
    const t0 = performance.now();
    const draw = () => {
      const cv = canvasRef.current;
      const ctx = cv?.getContext('2d');
      if (ctx) {
        try {
          paintScene(ctx, W, H, kind, (performance.now() - t0) / 1000, shotsRef.current.length);
        } catch {}
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [mode, kind]);

  useEffect(
    () => () => {
      if (!finished.current && cameraHasReceiver()) {
        finishCamera(shotsRef.current);
        removeItem('cameraShots');
      }
    },
    [],
  );

  // Focus the shutter so a screen reader (or keyboard) starts on it.
  useEffect(() => {
    if (mode === 'starting') return;
    const t = setTimeout(() => (document.querySelector('[data-testid="camera-shutter"]') as HTMLElement | null)?.focus?.({ preventScroll: true }), 150);
    return () => clearTimeout(t);
  }, [mode]);

  const take = () => {
    const out = document.createElement('canvas');
    let url = '';
    if (mode === 'webcam' && videoRef.current) {
      const v = videoRef.current;
      const s = Math.min(1, 1024 / Math.max(v.videoWidth || 1, v.videoHeight || 1));
      out.width = Math.round((v.videoWidth || 960) * s);
      out.height = Math.round((v.videoHeight || 720) * s);
      out.getContext('2d')!.drawImage(v, 0, 0, out.width, out.height);
      url = out.toDataURL('image/jpeg', 0.72);
    } else if (canvasRef.current) {
      out.width = W;
      out.height = H;
      const ctx = out.getContext('2d')!;
      ctx.drawImage(canvasRef.current, 0, 0);
      try {
        stampPhoto(ctx, W, H, new Date().toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }));
      } catch {}
      url = out.toDataURL('image/jpeg', 0.72);
    }
    if (!url) return;
    feedback('shutter');
    flash.setValue(1);
    Animated.timing(flash, { toValue: 0, duration: 380, useNativeDriver: false }).start();
    shotsRef.current = [...shotsRef.current, url];
    setShots(shotsRef.current);
    setJSON('cameraShots', shotsRef.current);
  };

  const done = async () => {
    finished.current = true;
    removeItem('cameraShots');
    if (cameraHasReceiver()) {
      finishCamera(shotsRef.current);
    } else if (shotsRef.current.length) {
      // Reopened here after a reload: nobody is waiting, so put the photos in the claim being written.
      const ids: string[] = [];
      for (const u of shotsRef.current) ids.push(await savePhoto(u));
      const d = getState().draft;
      if (d) {
        setState({ draft: { ...d, photos: [...d.photos, ...ids], updatedAt: new Date().toISOString() } });
        persist('draft');
      }
    }
    if (router.canGoBack()) router.back();
    else router.replace(getState().draft ? '/report?resume=1' : '/');
  };

  const fromFiles = async () => {
    const uris = await pickFromLibrary();
    if (uris.length) {
      shotsRef.current = [...shotsRef.current, ...uris];
      setShots(shotsRef.current);
    }
  };

  return (
    <View testID="camera-screen" style={{ flex: 1, backgroundColor: '#000', paddingTop: insets.top }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 8, minHeight: 60 }}>
        <Pressable
          testID="camera-close"
          role="button"
          aria-label={shots.length ? `Close the camera and keep ${shots.length === 1 ? 'the photo' : `the ${shots.length} photos`}` : 'Close the camera'}
          onPress={done}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 56, paddingHorizontal: 12 }}>
          <Icon name="x" size={26} color="#fff" stroke={2.4} />
          <T v="bodyBold" color="#fff">
            Close
          </T>
        </Pressable>
        <T v="small" color="#C9D3CD" style={{ flexShrink: 1, textAlign: 'right', paddingRight: 12 }} numberOfLines={2}>
          {params.title || 'Camera'}
        </T>
      </View>

      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
        <View style={{ width: '100%', aspectRatio: 3 / 4, maxHeight: '100%', backgroundColor: '#111' }}>
          {mode === 'webcam'
            ? createElement('video', { ref: videoRef, playsInline: true, muted: true, style: { width: '100%', height: '100%', objectFit: 'cover' } })
            : createElement('canvas', { ref: canvasRef, width: W, height: H, 'aria-label': 'Camera view', role: 'img', style: { width: '100%', height: '100%', display: 'block' } })}
          <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: '#fff', opacity: flash }} />
          {mode === 'stand-in' ? (
            <View style={{ position: 'absolute', left: 12, right: 12, top: 12, alignItems: 'flex-start' }}>
              <View style={{ backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 }}>
                <T v="small" color="#fff" style={{ fontFamily: fonts.bodyMedium }}>
                  No camera in this browser: stand-in view
                </T>
              </View>
            </View>
          ) : null}
        </View>
      </View>

      <View style={{ paddingBottom: Math.max(insets.bottom, 16) + 4, paddingTop: 14, paddingHorizontal: 16, gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View style={{ width: 96, flexDirection: 'row' }}>
            {shots.slice(-2).map((s, i) => (
              <Image key={i} source={{ uri: s }} style={{ width: 56, height: 56, borderRadius: 10, borderWidth: 2, borderColor: '#fff', marginLeft: i ? -24 : 0 }} />
            ))}
          </View>
          <Pressable
            testID="camera-shutter"
            role="button"
            aria-label="Take photo"
            onPress={take}
            disabled={mode === 'starting'}
            style={({ pressed }) => ({
              width: 88,
              height: 88,
              borderRadius: 44,
              borderWidth: 5,
              borderColor: '#fff',
              alignItems: 'center',
              justifyContent: 'center',
              opacity: mode === 'starting' ? 0.4 : 1,
            })}>
            {({ pressed }) => <View style={{ width: pressed ? 62 : 70, height: pressed ? 62 : 70, borderRadius: 35, backgroundColor: '#fff' }} />}
          </Pressable>
          <View style={{ width: 96, alignItems: 'flex-end' }}>
            {shots.length ? (
              <Pressable testID="camera-done" role="button" aria-label={`Done. Use ${shots.length === 1 ? 'this photo' : `these ${shots.length} photos`}`} onPress={done} style={{ minHeight: 56, minWidth: 80, borderRadius: 16, backgroundColor: '#F3B63F', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 }}>
                <T v="bodyBold" color="#241A05">
                  Done
                </T>
              </Pressable>
            ) : null}
          </View>
        </View>
        <Pressable role="button" aria-label="Choose photos from files" onPress={fromFiles} style={{ minHeight: 48, alignItems: 'center', justifyContent: 'center' }}>
          <T v="bodyBold" color="#C9D3CD">
            {shots.length ? `${shots.length} photo${shots.length > 1 ? 's' : ''} taken · ` : ''}Choose from files instead
          </T>
        </Pressable>
      </View>
    </View>
  );
}
