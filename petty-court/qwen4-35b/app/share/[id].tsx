import React from 'react'
import { View, Text, ScrollView, Pressable, Platform, Share } from 'react-native'
import { router, useLocalSearchParams } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { CHARGE_BY_ID } from '../../src/data/crimes'
import { CREW, ME, byId } from '../../src/data/crew'
import { SERVED_LINES } from '../../src/data/lines'
import { C, F, radius } from '../../src/theme'
import { useCase } from '../../src/state/store'
import { Btn, Label, Paper, Rule, Stamp } from '../../src/ui/primitives'
import { Face } from '../../src/ui/Face'
import { play } from '../../src/audio/sound'
import { haptic } from '../../src/audio/haptics'

const DISPLAY = "'Nimbus Sans Narrow', 'AvenirNext-Heavy', sans-serif"
const SERIF = "'URW Bookman', Georgia, serif"
const MONO = "'DejaVu Sans Mono', Menlo, monospace"

function verdictWords(c: NonNullable<ReturnType<typeof useCase>>) {
  const charge = CHARGE_BY_ID[c.chargeId]
  const a = c.filedBy === ME ? 'me' : byId(c.filedBy)?.name ?? 'someone'
  const b = c.against === ME ? 'me' : byId(c.against)?.name ?? 'someone'
  const tally = c.jury ? `${c.jury.filter((v) => v.vote === 'guilty').length}–${c.jury.filter((v) => v.vote === 'not guilty').length}` : '—'
  return `${c.no} · Petty Court\n${a} v ${b} — ${charge?.title ?? 'a charge'}\nVerdict: ${(c.verdict ?? '—').toUpperCase()} (${tally})\n${c.sentence ? 'Sentence: ' + c.sentence.text : ''}\n\nFiled with affection. No accounts were harmed.`
}

async function savePicture(c: NonNullable<ReturnType<typeof useCase>>) {
  const W = 900
  const H = 1200
  const cv = document.createElement('canvas')
  cv.width = W
  cv.height = H
  const x = cv.getContext('2d')!
  const charge = CHARGE_BY_ID[c.chargeId]
  const aName = c.filedBy === ME ? 'YOU' : (byId(c.filedBy)?.name ?? 'SOMEONE').toUpperCase()
  const bName = c.against === ME ? 'YOU' : (byId(c.against)?.name ?? 'SOMEONE').toUpperCase()

  x.fillStyle = '#F2ECDF'
  x.fillRect(0, 0, W, H)
  x.strokeStyle = '#22262E'
  x.lineWidth = 6
  x.strokeRect(28, 28, W - 56, H - 56)
  x.strokeStyle = '#C9BFa8'
  x.lineWidth = 2
  x.strokeRect(44, 44, W - 88, H - 88)

  x.fillStyle = '#22262E'
  x.textAlign = 'center'
  ;(x as any).letterSpacing = '10px'
  x.font = `900 64px ${DISPLAY}`
  x.fillText('PETTY COURT', W / 2, 130)
  ;(x as any).letterSpacing = '3px'
  x.font = `24px ${MONO}`
  x.fillStyle = '#8A8272'
  x.fillText(`${c.no} · ROOM 4B · ${new Date(c.createdAt).toLocaleDateString()}`, W / 2, 172)
  ;(x as any).letterSpacing = '0px'

  x.strokeStyle = '#C9BFA8'
  x.setLineDash([8, 8])
  x.beginPath()
  x.moveTo(80, 210)
  x.lineTo(W - 80, 210)
  x.stroke()
  x.setLineDash([])

  // parties
  x.font = `900 52px ${DISPLAY}`
  x.fillStyle = '#22262E'
  x.fillText(aName, W / 2 - 180, 300)
  x.fillText(bName, W / 2 + 180, 300)
  x.font = `italic 40px ${SERIF}`
  x.fillStyle = '#8A8272'
  x.fillText('v', W / 2, 296)

  // charge
  x.font = `700 34px ${DISPLAY}`
  ;(x as any).letterSpacing = '2px'
  x.fillStyle = '#C8402E'
  x.fillText((charge?.title ?? '').toUpperCase(), W / 2, 380)
  ;(x as any).letterSpacing = '0px'
  x.font = `italic 30px ${SERIF}`
  x.fillStyle = '#4A4E58'
  const plain = charge?.plain ?? ''
  const words = plain.split(' ')
  let line = ''
  let y = 430
  for (const w of words) {
    if (x.measureText(line + w).width > W - 200) {
      x.fillText(line, W / 2, y)
      line = w + ' '
      y += 42
    } else line += w + ' '
  }
  x.fillText(line, W / 2, y)

  // verdict stamp
  const guilty = c.verdict === 'guilty'
  const col = guilty ? '#C8402E' : '#2C7A70'
  x.save()
  x.translate(W / 2, 640)
  x.rotate((-7 * Math.PI) / 180)
  x.strokeStyle = col
  x.lineWidth = 10
  x.strokeRect(-260, -90, 520, 180)
  x.lineWidth = 3
  x.strokeRect(-244, -74, 488, 148)
  x.fillStyle = col
  ;(x as any).letterSpacing = '8px'
  x.font = `900 96px ${DISPLAY}`
  x.fillText(guilty ? 'GUILTY' : 'NOT GUILTY', 0, 34)
  ;(x as any).letterSpacing = '0px'
  x.restore()

  // sentence
  x.font = `700 26px ${MONO}`
  x.fillStyle = '#8A8272'
  x.fillText('THE SENTENCE', W / 2, 800)
  x.font = `italic 34px ${SERIF}`
  x.fillStyle = '#22262E'
  const sWords = (c.sentence?.text ?? 'No sentence. Clemency.').split(' ')
  line = ''
  y = 850
  for (const w of sWords) {
    if (x.measureText(line + w).width > W - 200) {
      x.fillText(line, W / 2, y)
      line = w + ' '
      y += 46
    } else line += w + ' '
  }
  x.fillText(line, W / 2, y)

  const tally = c.jury ? `${c.jury.filter((v) => v.vote === 'guilty').length}–${c.jury.filter((v) => v.vote === 'not guilty').length}` : '—'
  x.font = `24px ${MONO}`
  x.fillStyle = '#8A8272'
  x.fillText(`JURY ${tally} · ${c.sentence?.served ? 'SENTENCE SERVED' : 'PENDING'}`, W / 2, 1080)
  x.font = `italic 26px ${SERIF}`
  x.fillStyle = '#4A4E58'
  x.fillText('Filed with affection. Petty Court reconstructs. It does not surveil.', W / 2, 1122)

  const blob: Blob = await new Promise((res) => cv.toBlob((b) => res(b!), 'image/png'))
  const url = URL.createObjectURL(blob)
  const nav = navigator as any
  if (nav.share && nav.canShare && nav.canShare({ files: [new File([blob], 'verdict.png', { type: 'image/png' })] })) {
    await nav.share({ files: [new File([blob], 'verdict.png', { type: 'image/png' })], title: 'Petty Court verdict' })
  } else {
    const aEl = document.createElement('a')
    aEl.href = url
    aEl.download = `petty-court-${c.no}.png`
    aEl.click()
  }
  setTimeout(() => URL.revokeObjectURL(url), 4000)
}

export default function ShareCase() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const insets = useSafeAreaInsets()
  const c = useCase(id)
  if (!c) return <View style={{ flex: 1, backgroundColor: C.paper }} />

  const charge = CHARGE_BY_ID[c.chargeId]
  const aFace = c.filedBy === ME ? CREW[0].face : byId(c.filedBy)?.face ?? CREW[0].face
  const bFace = c.against === ME ? CREW[0].face : byId(c.against)?.face ?? CREW[0].face
  const guilty = c.verdict === 'guilty'
  const tally = c.jury ? `${c.jury.filter((v) => v.vote === 'guilty').length}–${c.jury.filter((v) => v.vote === 'not guilty').length}` : '—'
  const isWeb = Platform.OS === 'web'

  return (
    <View style={{ flex: 1, backgroundColor: C.paperDeep }}>
      <View style={{ paddingTop: insets.top + 10, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center' }}>
        <Pressable
          onPress={() => {
            play('whoosh', { volume: 0.4 })
            router.back()
          }}
          style={{ width: 36, height: 36, borderRadius: 18, borderWidth: 1.5, borderColor: C.cardEdge, backgroundColor: C.card, alignItems: 'center', justifyContent: 'center' }}
        >
          <Text style={{ fontFamily: F.display, fontSize: 16, color: C.inkSoft }}>✕</Text>
        </Pressable>
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Text style={{ fontFamily: F.display, fontSize: 17, letterSpacing: 1.4, color: C.ink, textTransform: 'uppercase', fontWeight: '900' }}>The Clipping</Text>
        </View>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 150 }}>
        {/* the card */}
        <View style={{ backgroundColor: C.paper, borderWidth: 3, borderColor: C.ink, borderRadius: 8, padding: 18, alignItems: 'center' }}>
          <View style={{ borderWidth: 1.5, borderColor: C.cardEdge, borderRadius: 4, padding: 14, alignItems: 'center', width: '100%' }}>
            <Text style={{ fontFamily: F.display, fontSize: 26, letterSpacing: 5, color: C.ink, fontWeight: '900' }}>PETTY COURT</Text>
            <Text style={{ fontFamily: F.mono, fontSize: 10.5, color: C.muted, marginTop: 4 }}>
              {c.no} · ROOM 4B · {new Date(c.createdAt).toLocaleDateString()}
            </Text>
            <Rule style={{ marginVertical: 10, width: '100%' }} />
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={{ alignItems: 'center' }}>
                <Face spec={aFace} size={46} />
                <Text style={{ fontFamily: F.display, fontSize: 13, letterSpacing: 1, color: C.ink, marginTop: 4, textTransform: 'uppercase', fontWeight: '800' }}>
                  {c.filedBy === ME ? 'YOU' : byId(c.filedBy)?.short}
                </Text>
              </View>
              <Text style={{ fontFamily: F.serif, fontSize: 20, color: C.muted, fontStyle: 'italic' }}>v</Text>
              <View style={{ alignItems: 'center' }}>
                <Face spec={bFace} size={46} />
                <Text style={{ fontFamily: F.display, fontSize: 13, letterSpacing: 1, color: C.ink, marginTop: 4, textTransform: 'uppercase', fontWeight: '800' }}>
                  {c.against === ME ? 'YOU' : byId(c.against)?.short}
                </Text>
              </View>
            </View>
            <Text style={{ fontFamily: F.display, fontSize: 14, letterSpacing: 1, color: C.stamp, textTransform: 'uppercase', fontWeight: '900', marginTop: 14, textAlign: 'center', lineHeight: 18 }}>
              {charge?.title}
            </Text>
            <View style={{ marginVertical: 16 }}>
              <Stamp text={guilty ? 'GUILTY' : 'NOT GUILTY'} colour={guilty ? C.stamp : C.teal} size={30} rotate={-7} />
            </View>
            <Text style={{ fontFamily: F.serif, fontSize: 16, color: C.ink, fontStyle: 'italic', textAlign: 'center', lineHeight: 23 }}>
              {c.sentence?.text ?? 'No sentence. Clemency.'}
            </Text>
            <Text style={{ fontFamily: F.mono, fontSize: 10.5, color: C.muted, marginTop: 14 }}>
              JURY {tally} · {c.sentence?.served ? 'SENTENCE SERVED' : 'PENDING'}
            </Text>
            <Text style={{ fontFamily: F.serif, fontSize: 12, color: C.muted, fontStyle: 'italic', marginTop: 8, textAlign: 'center' }}>
              Filed with affection. Petty Court reconstructs.{'\n'}It does not surveil.
            </Text>
          </View>
        </View>

        <View style={{ marginTop: 16, gap: 10 }}>
          {isWeb ? (
            <Btn
              testID="share-save"
              size="lg"
              colour={C.stamp}
              onPress={async () => {
                play('served', { volume: 0.7 })
                haptic('success')
                try {
                  await savePicture(c)
                } catch {
                  /* offline rasterizer unavailable */
                }
              }}
            >
              Save the picture
            </Btn>
          ) : null}
          <Btn
            testID="share-copy"
            variant="outline"
            colour={C.ink}
            onPress={async () => {
              play('tap', { volume: 0.6 })
              const msg = verdictWords(c)
              try {
                if (isWeb && (navigator as any).clipboard) await (navigator as any).clipboard.writeText(msg)
                else await Share.share({ message: msg })
              } catch {
                /* no share sheet */
              }
            }}
          >
            {isWeb ? 'Copy the words' : 'Share the words'}
          </Btn>
          <Btn variant="ghost" onPress={() => router.back()}>
            Done
          </Btn>
        </View>

        {!isWeb ? (
          <Text style={{ fontFamily: F.mono, fontSize: 11, color: C.muted, marginTop: 12, textAlign: 'center', lineHeight: 16 }}>
            On a phone the clipping is shared as words. The rendered{'\n'}picture saves from the web build.
          </Text>
        ) : null}
      </ScrollView>
    </View>
  )
}