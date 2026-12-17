import React, { useEffect, useRef, useState } from 'react';
import { Image, Modal, Platform, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { feedback } from '../lib/feedback';
import { getState } from '../lib/store';
import { chooseFromLibrary, LocalPhoto, SAMPLES, sampleToPhoto, sampleUri, takePhotoNative } from '../lib/photos';
import { Button } from './Button';
import { Icon } from './Icon';
import { T } from './Text';

function pickSample(kind: string | undefined, n: number) {
  const pool = SAMPLES.filter((s) => (kind ? s.kinds.includes(kind) : true));
  const list = pool.length ? pool : SAMPLES;
  return list[n % list.length];
}

/** Web stand-in for the camera: live preview if the browser has a camera, otherwise a sample photo. Never a dead end. */
function CameraModal({ visible, onClose, onShot, kind, shotCount }: { visible: boolean; onClose: () => void; onShot: (p: LocalPhoto) => void; kind?: string; shotCount: number }) {
  const insets = useSafeAreaInsets();
  const videoRef = useRef<any>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [live, setLive] = useState(false);
  const [flash, setFlash] = useState(false);
  const [busy, setBusy] = useState(false);
  const sample = pickSample(kind, shotCount);

  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    const film = getState().film;
    if (!film && typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
      const timer = setTimeout(() => {}, 0);
      navigator.mediaDevices
        .getUserMedia({ video: { facingMode: 'environment' }, audio: false })
        .then((st) => {
          if (cancelled) return st.getTracks().forEach((t) => t.stop());
          streamRef.current = st;
          setLive(true);
          setTimeout(() => {
            if (videoRef.current) {
              videoRef.current.srcObject = st;
              videoRef.current.play?.().catch(() => {});
            }
          }, 30);
        })
        .catch(() => {});
      return () => {
        clearTimeout(timer);
        cancelled = true;
        streamRef.current?.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
        setLive(false);
      };
    }
    return () => {
      cancelled = true;
    };
  }, [visible]);

  const shoot = async () => {
    if (busy) return;
    setBusy(true);
    feedback.tap();
    setFlash(true);
    setTimeout(() => setFlash(false), 180);
    try {
      let photo: LocalPhoto;
      const v = videoRef.current as HTMLVideoElement | null;
      if (live && v && v.videoWidth) {
        const scale = Math.min(1, 1280 / v.videoWidth);
        const c = document.createElement('canvas');
        c.width = Math.round(v.videoWidth * scale);
        c.height = Math.round(v.videoHeight * scale);
        c.getContext('2d')!.drawImage(v, 0, 0, c.width, c.height);
        photo = { id: 'p_' + Date.now().toString(36), dataUrl: c.toDataURL('image/jpeg', 0.7) };
      } else {
        photo = await sampleToPhoto(sample);
      }
      onShot(photo);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View testID="camera-modal" style={{ flex: 1, backgroundColor: '#000', paddingTop: insets.top, paddingBottom: insets.bottom }} role="dialog" aria-label="Camera">
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 12 }}>
          <T v="heading" color="#FFFFFF">
            Camera
          </T>
          <Button testID="camera-cancel" variant="night" size="sm" label="Cancel" icon="close" onPress={onClose} />
        </View>
        <View style={{ flex: 1, margin: 12, borderRadius: 18, overflow: 'hidden', backgroundColor: '#111' }}>
          {live ? (
            React.createElement('video', { ref: videoRef, autoPlay: true, playsInline: true, muted: true, style: { width: '100%', height: '100%', objectFit: 'cover' } })
          ) : (
            <Image source={{ uri: sampleUri(sample) }} style={{ width: '100%', height: '100%' }} resizeMode="cover" accessibilityLabel={`Demo photo: ${sample.title}`} />
          )}
          {!live ? (
            <View style={{ position: 'absolute', left: 10, right: 10, top: 10, backgroundColor: 'rgba(0,0,0,0.72)', borderRadius: 12, padding: 10 }}>
              <T v="small" color="#FFFFFF">
                Demo camera. This browser has no camera, so the shutter takes a sample photo: “{sample.title}”.
              </T>
            </View>
          ) : null}
          {flash ? <View pointerEvents="none" style={{ ...({ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 } as any), backgroundColor: '#fff', opacity: 0.85 }} /> : null}
        </View>
        <View style={{ alignItems: 'center', paddingVertical: 14 }}>
          <Pressable
            testID="shutter"
            role="button"
            aria-label="Take photo"
            onPress={shoot}
            style={({ pressed }) => ({ width: 88, height: 88, borderRadius: 44, borderWidth: 6, borderColor: '#fff', alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.8 : 1 })}
          >
            <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: '#fff' }} />
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

export function PhotoButtons({
  onAdd,
  kind,
  count = 0,
  max = 6,
  primaryLabel = 'Take a photo',
  testIDPrefix = 'photo',
}: {
  onAdd: (p: LocalPhoto[]) => void;
  kind?: string;
  count?: number;
  max?: number;
  primaryLabel?: string;
  testIDPrefix?: string;
}) {
  const [cam, setCam] = useState(false);
  const [err, setErr] = useState('');
  const [shots, setShots] = useState(0);
  const [busy, setBusy] = useState(false);
  const full = count >= max;

  const take = async () => {
    setErr('');
    if (Platform.OS === 'web') return setCam(true);
    try {
      const p = await takePhotoNative();
      if (p) onAdd([p]);
    } catch (e: any) {
      setErr(e?.message === 'camera-denied' ? 'The camera is turned off for this app. You can choose a photo you already have instead.' : 'Could not use the camera.');
    }
  };
  const choose = async () => {
    setErr('');
    setBusy(true);
    try {
      const ps = await chooseFromLibrary(true);
      if (ps.length) onAdd(ps.slice(0, Math.max(0, max - count)));
    } catch {
      setErr('Could not open your photos.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ gap: 10 }}>
      <Button testID={`${testIDPrefix}-take`} variant="primary" icon="camera" label={primaryLabel} onPress={take} disabled={full} />
      <Button testID={`${testIDPrefix}-choose`} variant="secondary" size="md" icon="image-multiple-outline" label={busy ? 'Getting your photos ready…' : 'Choose from my photos'} loading={busy} onPress={choose} disabled={full} />
      {full ? <T v="small">That's the most photos we can take in one go ({max}).</T> : null}
      {err ? (
        <T v="small" color="danger" aria-live="polite">
          {err}
        </T>
      ) : null}
      {Platform.OS === 'web' ? (
        <CameraModal
          visible={cam}
          kind={kind}
          shotCount={count + shots}
          onClose={() => setCam(false)}
          onShot={(p) => {
            setShots((n) => n + 1);
            setCam(false);
            onAdd([p]);
          }}
        />
      ) : null}
    </View>
  );
}

export function Thumbs({ photos, onRemove, size = 100 }: { photos: { id: string; dataUrl: string }[]; onRemove?: (id: string) => void; size?: number }) {
  if (!photos.length) return null;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
      {photos.map((p, i) => (
        <View key={p.id} style={{ width: size, height: size }}>
          <Image source={{ uri: p.dataUrl }} style={{ width: size, height: size, borderRadius: 14, backgroundColor: '#ccc' }} accessibilityLabel={`Photo ${i + 1}`} />
          {onRemove ? (
            <Pressable
              testID={`remove-photo-${i}`}
              role="button"
              aria-label={`Remove photo ${i + 1}`}
              onPress={() => onRemove(p.id)}
              style={{ position: 'absolute', top: -12, right: -12, width: 48, height: 48, borderRadius: 24, backgroundColor: '#15231F', borderWidth: 2, borderColor: '#fff', alignItems: 'center', justifyContent: 'center' }}
            >
              <Icon name="close" size={22} color="#FFFFFF" grow={false} />
            </Pressable>
          ) : null}
        </View>
      ))}
    </View>
  );
}
