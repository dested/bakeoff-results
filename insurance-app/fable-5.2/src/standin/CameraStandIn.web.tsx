/**
 * The camera, in a browser.
 * If the browser has a camera and will share it, this is a real viewfinder.
 * If it doesn't (a desktop, a test machine, permission refused), it becomes a
 * practice camera: it shows a painted scene and "takes" that, so the rest of
 * the claim can still be tried end to end. It says clearly which one it is.
 */
import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { closeStandInCamera, currentCameraRequest, CameraRequest, Shot, subscribeCamera } from './controller';
import { paintScene, sceneInfo } from './scenes';
import { isFilm } from '../lib/store';
import { shutter as shutterFeel } from '../lib/feedback';
import { Press, T } from '../ui/kit';
import { Icon } from '../ui/icons';
import { pickPhotos } from '../lib/camera';
import { useDialogFocus } from '../ui/dialog';

export function CameraStandIn() {
  const req = useSyncExternalStore(subscribeCamera, currentCameraRequest, () => null);
  if (!req) return null;
  return <Camera key={String(Math.random())} req={req} />;
}

function Camera({ req }: { req: CameraRequest }) {
  const [mode, setMode] = useState<'starting' | 'live' | 'practice'>(isFilm ? 'practice' : 'starting');
  const [shots, setShots] = useState<Shot[]>([]);
  const [flash, setFlash] = useState(false);
  const video = useRef<HTMLVideoElement | null>(null);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const shotCount = useRef(0);
  shotCount.current = shots.length;
  const shutterRef = useRef<any>(null);
  const shotsRef = useRef<Shot[]>([]);
  shotsRef.current = shots;
  useDialogFocus(shutterRef, () => closeStandInCamera(shotsRef.current));
  const { width: winWidth } = useWindowDimensions();
  const narrow = winWidth < 350;

  // Try for a real camera first.
  useEffect(() => {
    let live = true;
    const fallback = setTimeout(() => live && setMode((m) => (m === 'starting' ? 'practice' : m)), isFilm ? 0 : 2500);
    (async () => {
      if (isFilm) return;
      try {
        const md = navigator.mediaDevices;
        if (!md?.getUserMedia) throw new Error('none');
        const s = await md.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
        if (!live) {
          s.getTracks().forEach((t) => t.stop());
          return;
        }
        stream.current = s;
        setMode('live');
      } catch {
        if (live) setMode('practice');
      }
    })();
    return () => {
      live = false;
      clearTimeout(fallback);
      stream.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  useEffect(() => {
    if (mode === 'live' && video.current && stream.current) {
      video.current.srcObject = stream.current;
      video.current.play().catch(() => {});
    }
  }, [mode]);

  // The practice view moves a little, like a held phone.
  useEffect(() => {
    if (mode !== 'practice') return;
    let raf = 0;
    const draw = (t: number) => {
      const cv = canvas.current;
      if (cv) {
        const ctx = cv.getContext('2d');
        if (ctx) paintScene(ctx, cv.width, cv.height, req.hint, shotCount.current, t);
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [mode, req.hint]);

  const take = () => {
    try {
      const out = document.createElement('canvas');
      let alt: string | undefined;
      if (mode === 'live' && video.current && video.current.videoWidth) {
        const v = video.current;
        const k = Math.min(1, 1400 / Math.max(v.videoWidth, v.videoHeight));
        out.width = Math.round(v.videoWidth * k);
        out.height = Math.round(v.videoHeight * k);
        out.getContext('2d')!.drawImage(v, 0, 0, out.width, out.height);
      } else {
        out.width = 900;
        out.height = 1200;
        alt = 'Practice photo. ' + paintScene(out.getContext('2d')!, out.width, out.height, req.hint, shots.length, performance.now(), { flash: true }).alt;
      }
      const dataUrl = out.toDataURL('image/jpeg', 0.72);
      shutterFeel();
      setFlash(true);
      setTimeout(() => setFlash(false), 140);
      setShots((s) => [...s, { dataUrl, alt }]);
    } catch {}
  };

  const info = sceneInfo(req.hint, shots.length);
  const last = shots[shots.length - 1];

  return (
    <View
      testID="camera"
      // @ts-ignore web-only
      role="dialog"
      aria-modal={true}
      aria-label={mode === 'live' ? 'Camera' : 'Practice camera'}
      style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: '#000', zIndex: 100, alignItems: 'center' } as any}
    >
      <View style={{ flex: 1, width: '100%', maxWidth: 620 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingTop: 14, paddingBottom: 10 }}>
          <View style={{ flex: 1 }}>
            <T v="bold" color="#F6F0E3" heading={1}>
              {mode === 'live' ? 'Camera' : mode === 'practice' ? 'Practice camera' : 'Opening the camera…'}
            </T>
            {mode === 'practice' ? (
              <T v="small" color="#C9D3C8" testID="camera-note">
                This browser has no camera to use, so this is a stand-in. It takes a picture of a drawing.
              </T>
            ) : null}
          </View>
          <Press testID="camera-cancel" onPress={() => closeStandInCamera(shots)} label="Close the camera" style={{ width: 56, height: 56, borderRadius: 28, borderWidth: 2, borderColor: '#8FA398', alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="close" size={26} color="#F6F0E3" strokeWidth={2.4} />
          </Press>
        </View>

        <View style={{ flex: 1, marginHorizontal: 10, justifyContent: 'center' }}>
        <View style={{ width: '100%', aspectRatio: 0.75, maxHeight: '100%', borderRadius: 18, overflow: 'hidden', backgroundColor: '#0b1813' }}>
          {mode === 'live'
            ? React.createElement('video', { ref: video, playsInline: true, muted: true, 'aria-label': 'What the camera sees', style: { width: '100%', height: '100%', objectFit: 'cover' } })
            : React.createElement('canvas', { ref: canvas, width: 900, height: 1200, role: 'img', 'aria-label': info.alt, style: { width: '100%', height: '100%', objectFit: 'cover' } })}
          {flash ? <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: '#fff', opacity: 0.85 }} /> : null}
          {mode === 'practice' ? (
            <View style={{ position: 'absolute', left: 12, bottom: 12, right: 12, alignItems: 'center' }}>
              <View style={{ backgroundColor: 'rgba(0,0,0,0.6)', borderRadius: 999, paddingHorizontal: 14, paddingVertical: 6 }}>
                <T v="smallBold" color="#F6F0E3">
                  {info.caption}
                </T>
              </View>
            </View>
          ) : null}
        </View>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, paddingVertical: 16, gap: 8 }}>
          <View style={{ flex: 1, alignItems: 'flex-start' }}>
            {last ? (
              <View accessible accessibilityLabel={`${shots.length} taken`} style={{ width: 64, height: 64, borderRadius: 12, overflow: 'hidden', borderWidth: 2, borderColor: '#F6F0E3' }}>
                {React.createElement('img', { src: last.dataUrl, alt: '', style: { width: '100%', height: '100%', objectFit: 'cover' } })}
                <View style={{ position: 'absolute', right: 2, bottom: 2, backgroundColor: '#F2B84B', borderRadius: 999, minWidth: 24, height: 24, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 }}>
                  <T v="smallBold" color="#17211B">
                    {shots.length}
                  </T>
                </View>
              </View>
            ) : (
              <Press
                testID="camera-file"
                onPress={async () => {
                  const picked = await pickPhotos();
                  if (picked.length) closeStandInCamera([...shots, ...picked]);
                }}
                label="Choose a picture from this device instead"
                style={{ width: 64, height: 64, borderRadius: 12, borderWidth: 2, borderColor: '#8FA398', alignItems: 'center', justifyContent: 'center' }}
              >
                <Icon name="image" size={28} color="#F6F0E3" />
              </Press>
            )}
          </View>
          <Press pressRef={shutterRef} testID="camera-shutter" onPress={take} quiet label={shots.length ? 'Take another photo' : 'Take the photo'} style={{ width: narrow ? 74 : 88, height: narrow ? 74 : 88, borderRadius: 44, borderWidth: 5, borderColor: '#F6F0E3', alignItems: 'center', justifyContent: 'center' }}>
            <View style={{ width: narrow ? 54 : 68, height: narrow ? 54 : 68, borderRadius: 34, backgroundColor: '#F2B84B' }} />
          </Press>
          <View style={{ flex: 1, alignItems: 'flex-end' }}>
            <Press testID="camera-done" onPress={() => closeStandInCamera(shots)} label={shots.length ? `Done. Use ${shots.length} photo${shots.length === 1 ? '' : 's'}` : 'Done, without a photo'} style={{ minHeight: 60, minWidth: 84, borderRadius: 30, backgroundColor: shots.length ? '#F6F0E3' : 'transparent', borderWidth: 2, borderColor: '#F6F0E3', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 }}>
              <T v="button" color={shots.length ? '#17211B' : '#F6F0E3'}>
                Done
              </T>
            </Press>
          </View>
        </View>
      </View>
    </View>
  );
}
