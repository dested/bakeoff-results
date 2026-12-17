import React, { useEffect, useRef, useState } from 'react'
import { View, Text, Animated, Easing } from 'react-native'
import { router } from 'expo-router'
import { C, F } from '../theme'
import { play } from '../audio/sound'

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

function find(sel: string): Element | null {
  if (typeof document === 'undefined') return null
  return document.querySelector(`[data-testid="${sel}"]`)
}

async function waitFor(sel: string, timeout = 7000): Promise<Element | null> {
  const start = Date.now()
  while (Date.now() - start < timeout) {
    const el = find(sel)
    if (el) return el
    await wait(120)
  }
  return null
}

function fire(el: Element) {
  const r = el.getBoundingClientRect()
  const x = r.x + r.width / 2
  const y = r.y + r.height / 2
  const base = { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 1, pointerType: 'touch', isPrimary: true }
  try {
    el.dispatchEvent(new PointerEvent('pointerdown', base as any))
    el.dispatchEvent(new PointerEvent('pointerup', base as any))
  } catch {
    /* older engines */
  }
  el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: x, clientY: y } as any))
}

export function FilmDirector() {
  const [phase, setPhase] = useState<'title' | 'run' | 'end'>('title')
  const [caption, setCaption] = useState('')
  const finger = useRef(new Animated.ValueXY({ x: -200, y: -200 })).current
  const press = useRef(new Animated.Value(0)).current
  const titleAnim = useRef(new Animated.Value(0)).current
  const captionAnim = useRef(new Animated.Value(0)).current
  const running = useRef(true)

  const glide = (x: number, y: number, ms: number) => {
    Animated.parallel([
      Animated.timing(finger.x, { toValue: x, duration: ms, easing: Easing.inOut(Easing.cubic), useNativeDriver: false }),
      Animated.timing(finger.y, { toValue: y, duration: ms, easing: Easing.inOut(Easing.cubic), useNativeDriver: false }),
    ]).start()
  }

  const go = async (sel: string, opts: { glideMs?: number; after?: number } = {}) => {
    const glideMs = opts.glideMs ?? 420
    const after = opts.after ?? 600
    const el = await waitFor(sel)
    if (!el || !running.current) return false
    try {
      el.scrollIntoView({ block: 'center', behavior: 'smooth' })
    } catch {
      /* no scroll */
    }
    await wait(220)
    const r = el.getBoundingClientRect()
    glide(r.x + r.width / 2, r.y + r.height / 2, glideMs)
    await wait(glideMs)
    if (!running.current) return false
    Animated.sequence([
      Animated.timing(press, { toValue: 1, duration: 90, useNativeDriver: false }),
      Animated.timing(press, { toValue: 0, duration: 140, useNativeDriver: false }),
    ]).start()
    fire(el)
    await wait(after)
    return true
  }

  const say = async (text: string, ms: number) => {
    setCaption(text)
    captionAnim.setValue(0)
    Animated.timing(captionAnim, { toValue: 1, duration: 260, useNativeDriver: false }).start()
    await wait(ms)
  }

  useEffect(() => {
    running.current = true
    const t = titleAnim
    t.setValue(0)
    Animated.sequence([
      Animated.timing(t, { toValue: 1, duration: 700, useNativeDriver: false }),
      Animated.delay(1400),
      Animated.timing(t, { toValue: 0, duration: 600, useNativeDriver: false }),
    ]).start()

    ;(async () => {
      await wait(2700)
      if (!running.current) return
      setPhase('run')
      play('whoosh', { volume: 0.4 })
      router.replace('/docket')
      await wait(1200)

      await say('something small has gone wrong.', 2000)
      await go('file-cta', { after: 900 })

      await say('you pick the culprit.', 1400)
      await go('file-face-dev', { after: 500 })
      await go('file-next', { after: 800 })

      await say('you pick the crime.', 1500)
      await go('file-charge-fries', { after: 500 })
      await go('file-next', { after: 800 })

      await say('you pick the proof.', 1400)
      await go('file-proof-say', { after: 500 })
      await go('file-say-suggest', { after: 400 })
      await go('file-next', { after: 900 })

      await say('you file it.', 1300)
      await go('file-submit', { after: 1500 })

      await say('the defence enters a plea.', 1600)
      await go('trial-hear-defence', { after: 2600 })

      await say('five friends deliberate.', 1500)
      await go('trial-call-jury', { after: 5600 })

      await say('the verdict.', 1200)
      await go('trial-verdict', { after: 4300 })

      await say('the sentence, served.', 1400)
      for (let i = 0; i < 3; i++) await go(`trial-serve-${i}`, { glideMs: 300, after: 420 })
      await go('trial-served', { after: 1700 })

      await say('and it is shared.', 1400)
      await go('trial-share', { after: 1600 })

      await say('the Book remembers.', 1500)
      await go('trial-close', { after: 900 })
      await go('tab-book', { after: 1400 })

      if (!running.current) return
      setCaption('')
      await wait(600)
      setPhase('end')
      play('sting', { volume: 0.6 })
      await wait(4000)
      running.current = false
    })()

    return () => {
      running.current = false
    }
  }, [])

  const fingerScale = press.interpolate({ inputRange: [0, 1], outputRange: [1, 0.8] })
  const ringOpacity = press
  const ringScale = press.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1.6] })

  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 999 }}>
      {/* ghost finger */}
      {phase === 'run' ? (
        <Animated.View
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            transform: [{ translateX: finger.x }, { translateY: finger.y }, { scale: fingerScale }],
          }}
        >
          <Animated.View
            style={{
              position: 'absolute',
              left: -26,
              top: -26,
              width: 52,
              height: 52,
              borderRadius: 26,
              borderWidth: 2,
              borderColor: 'rgba(200,64,46,0.8)',
              opacity: ringOpacity,
              transform: [{ scale: ringScale }],
            }}
          />
          <View
            style={{
              position: 'absolute',
              left: -13,
              top: -13,
              width: 26,
              height: 26,
              borderRadius: 13,
              backgroundColor: 'rgba(34,38,46,0.55)',
              borderWidth: 2,
              borderColor: 'rgba(255,253,248,0.9)',
            }}
          />
        </Animated.View>
      ) : null}

      {/* caption */}
      {phase === 'run' ? (
        <Animated.View
          style={{
            position: 'absolute',
            left: 20,
            right: 20,
            bottom: 96,
            opacity: captionAnim,
            alignItems: 'center',
          }}
        >
          <View style={{ backgroundColor: 'rgba(25,28,35,0.88)', borderRadius: 8, paddingHorizontal: 14, paddingVertical: 8 }}>
            <Text style={{ fontFamily: F.mono, fontSize: 13, color: '#EFE9DC', textAlign: 'center', lineHeight: 18 }}>{caption}</Text>
          </View>
        </Animated.View>
      ) : null}

      {/* title card */}
      {phase === 'title' ? (
        <Animated.View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(25,28,35,0.96)', alignItems: 'center', justifyContent: 'center', opacity: titleAnim }}>
          <Text style={{ fontFamily: F.display, fontSize: 40, letterSpacing: 8, color: '#EFE9DC', fontWeight: '900' }}>PETTY</Text>
          <Text style={{ fontFamily: F.display, fontSize: 40, letterSpacing: 8, color: '#C8402E', fontWeight: '900', marginTop: 4 }}>COURT</Text>
          <View style={{ height: 2, width: 120, backgroundColor: '#C08A2C', marginVertical: 18 }} />
          <Text style={{ fontFamily: F.serif, fontSize: 15, color: '#8B8574', fontStyle: 'italic', textAlign: 'center', lineHeight: 22, paddingHorizontal: 40 }}>
            a courthouse for the small things
            {'\n'}friends do to each other
          </Text>
        </Animated.View>
      ) : null}

      {/* end card */}
      {phase === 'end' ? (
        <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(25,28,35,0.96)', alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontFamily: F.display, fontSize: 30, letterSpacing: 6, color: '#EFE9DC', fontWeight: '900' }}>PETTY COURT</Text>
          <Text style={{ fontFamily: F.serif, fontSize: 15, color: '#8B8574', fontStyle: 'italic', textAlign: 'center', lineHeight: 22, marginTop: 14, paddingHorizontal: 50 }}>
            file the small things.
            {'\n'}serve them badly.
            {'\n'}make up anyway.
          </Text>
          <View style={{ marginTop: 20, borderWidth: 2, borderColor: '#C08A2C', borderRadius: 6, paddingHorizontal: 10, paddingVertical: 4, transform: [{ rotate: '-4deg' }] }}>
            <Text style={{ fontFamily: F.mono, fontSize: 11, color: '#C08A2C' }}>ROOM 4B</Text>
          </View>
        </View>
      ) : null}
    </View>
  )
}