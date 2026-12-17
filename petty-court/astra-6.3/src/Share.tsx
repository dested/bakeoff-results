import * as Sharing from 'expo-sharing'
import React, { useRef, useState } from 'react'
import { View } from 'react-native'
import Svg from 'react-native-svg'
import { captureRef } from 'react-native-view-shot'
import { Star, Wordmark, gold, ink, mint, paper, peach, white } from './Bench'
import { Face, names } from './Faces'
import { Icon } from './Icons'
import { Suit, crimes, guilty, number, order, tally } from './law'
import { Stamp } from './Reveal'
import { Action, Foot, Head, Label, Page, T, center, edge, gap, row, shade, web } from './ui'
export function Share({ c, info }: { c: Suit; info: (s: string) => void }) {
  const card = useRef<React.ElementRef<typeof View>>(null)
  const g = guilty(c)
  const [busy, set] = useState(false)
  async function save() {
    if (busy || !card.current) return
    set(true)
    try {
      if (web) {
        const { toBlob } = require('html-to-image')
        const data = await toBlob(card.current, { pixelRatio: 3 })
        if (!data) throw Error()
        const name = 'Petty-Court-' + c.id + '.png'
        const file = new File([data], name, { type: 'image/png' })
        const share = { files: [file] }
        if (navigator.canShare?.(share)) {
          await navigator.share(share)
          return
        }
        const url = URL.createObjectURL(data)
        const a = document.createElement('a')
        a.href = url
        a.download = name
        document.body.appendChild(a)
        a.click()
        a.remove()
        setTimeout(() => URL.revokeObjectURL(url), 30000)
        info('Verdict saved as a PNG.')
      } else {
        const url = await captureRef(card, { format: 'png', quality: 1, result: 'tmpfile' })
        await Sharing.shareAsync(url, { mimeType: 'image/png', UTI: 'public.png' })
      }
    } catch (e: any) {
      if (e?.name !== 'AbortError') info('Couldn’t export. You can take a screenshot of this card.')
    } finally {
      set(false)
    }
  }
  return (
    <>
      <Page>
        <View collapsable={false} ref={card} style={{ backgroundColor: '#312238', padding: 12 }}>
          <View
            style={{
              backgroundColor: g ? gold : mint,
              borderRadius: 15,
              paddingHorizontal: 16,
              paddingVertical: 18,
              gap: 14,
            }}
          >
            <View style={[row, { justifyContent: 'space-between' }]}>
              <Svg width={109} height={77} viewBox="-15 -10 235 160">
                <Wordmark />
              </Svg>
              <View style={{ alignItems: 'flex-end', gap: 3 }}>
                <Label>Official ruling</Label>
                <Head n={21}>Case {number(c.id)}</Head>
              </View>
            </View>
            <View style={[center, { gap: 9 }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                <Svg width={40} height={84}>
                  <Star x={16} y={25} />
                  <Star x={30} y={58} s={0.5} color={ink} />
                </Svg>
                <Face id={c.who} happy={c.done || !g} size={118} />
                <Svg width={40} height={84}>
                  <Star x={16} y={21} s={0.5} color={ink} />
                  <Star x={24} y={55} />
                </Svg>
              </View>
              <Head n={25}>{names[c.who]}</Head>
              <Stamp
                bg={g ? peach : white}
                size={g ? 33 : 24}
                label={c.appeal === 'won' ? 'OVERTURNED' : g ? 'GUILTY' : 'NOT GUILTY'}
              />
            </View>
            <View
              style={[
                edge,
                { marginTop: 3, backgroundColor: paper, padding: 15, alignItems: 'center', gap: 8 },
              ]}
            >
              <Label>
                {tally(c)} guilty · {5 - tally(c)} clear
              </Label>
              <Head n={22} align="center">
                {crimes[c.what].title}
              </Head>
              <T n={16} align="center">
                {g ? order(c) : 'Walks free. For now.'}
              </T>
              {c.done && (
                <View
                  style={[edge, gap(6), { backgroundColor: mint, paddingVertical: 5, paddingHorizontal: 11 }]}
                >
                  <Icon name="check" size={17} />
                  <Label>Sentence served</Label>
                </View>
              )}
            </View>
            <T f="Black" n={13} align="center">
              PETTY COURT • LEGALLY MEANINGLESS
            </T>
          </View>
        </View>
        <T n={14} c={shade} align="center">
          Only the ruling travels. No evidence or comments.
        </T>
      </Page>
      <Foot>
        <Action on={save} id="save" icon={web ? 'save' : 'share'}>
          {busy ? 'Printing…' : web ? 'Save verdict card' : 'Share image'}
        </Action>
      </Foot>
    </>
  )
}
