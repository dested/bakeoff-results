import { useEffect, useRef, useState } from 'react'
import { View } from 'react-native'
import * as Location from 'expo-location'
import { Clock3, Navigation } from '../src/icons'
import { clock, dateTime } from './info'
import { Draft, editDraft, state } from './store'
import { Button, Field, Notice, Sub, T, Tap, panel, row, green, useScale } from './ui'

export function Where({ d, next }: { d: Draft; next: () => void }) {
  const [locating, busy] = useState(false),
    [warning, warn] = useState(''),
    [change, show] = useState(false)
  const instant = new Date(d.when)
  const [date, setDate] = useState(instant.toLocaleDateString('en-US'))
  const [time, setTime] = useState(clock(d.when).replace(/\s/g, ' '))
  const { big } = useScale()
  const current = useRef(0)
  useEffect(
    () => () => {
      current.current++
    },
    [],
  )
  const write = (where: string) => {
    current.current++
    warn('')
    busy(false)
    editDraft({ where })
  }
  async function locate() {
    const token = ++current.current
    warn('')
    busy(true)
    try {
      const position = async () => {
        if (!(await Location.requestForegroundPermissionsAsync()).granted) throw Error()
        return Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High })
      }
      const pos = await Promise.race([
        position(),
        new Promise<never>((_, reject) => setTimeout(reject, 6500)),
      ])
      if (token === current.current && state().draft?.step === 2)
        write(pos.coords.latitude.toFixed(5) + ', ' + pos.coords.longitude.toFixed(5))
    } catch {
      if (token === current.current)
        warn('No location available. Type a nearby landmark or add it later.')
    } finally {
      if (token === current.current) busy(false)
    }
  }
  function proceed() {
    if (change) {
      const match = date.trim().match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})$/)
      const tm = time.trim().match(/^(\d{1,2}):(\d{2})\s*(am|pm)?$/i)
      if (!match || !tm || +tm[1] > 23 || +tm[2] > 59 || (tm[3] && (+tm[1] > 12 || +tm[1] < 1))) {
        warn('Use a date like 4/28/2026 and a time like 6:15 PM.')
        return
      }
      const [, m, day, y] = match
      const h = tm[3] ? (+tm[1] % 12) + (tm[3].toLowerCase() === 'pm' ? 12 : 0) : +tm[1]
      const value = new Date(+y, +m - 1, +day, h, +tm[2])
      if (value.getMonth() !== +m - 1 || value.getDate() !== +day || +value > Date.now() || +y < 1900) {
        warn('Check the date and time. It needs to be a real date in the past.')
        return
      }
      editDraft({ when: value.toISOString() })
    }
    if (!d.where.trim()) editDraft({ where: 'I’ll add the location later' })
    next()
  }
  return (
    <>
      <View style={panel}>
        <Button
          label={locating ? 'Locating…' : 'Use my location'}
          disabled={locating}
          icon={Navigation}
          variant="mint"
          onPress={locate}
        />
        <Field
          label="Address or nearby landmark"
          testID="location"
          placeholder="Street, mile marker or town"
          maxLength={300}
          value={d.where.startsWith('I’ll add') ? '' : d.where}
          onChangeText={write}
        />
        <Sub>A rough location is fine. You can also leave it blank and tell Lena later.</Sub>
      </View>
      <View style={panel}>
        <View
          style={{
            ...row,
            flexWrap: 'wrap',
            ...(big && { flexDirection: 'column', alignItems: 'flex-start' }),
          }}
        >
          <Clock3 color={green} size={23} />
          <View style={big ? {} : { flex: 1 }}>
            <Sub>When it happened</Sub>
            <T weight="bold">{dateTime(d.when)}</T>
          </View>
          {!change && (
            <Tap label="Change time and date" onPress={() => show(true)}>
              <T weight="bold" color={green} style={{ textDecorationLine: 'underline' }}>
                Change
              </T>
            </Tap>
          )}
        </View>
        {change && (
          <>
            <Field label="Date (month/day/year)" value={date} onChangeText={setDate} />
            <Field label="Time (hour:minute AM or PM)" value={time} onChangeText={setTime} />
            <Button
              label="Keep original time"
              variant="plain"
              onPress={() => {
                show(false)
                warn('')
              }}
            />
          </>
        )}
      </View>
      {!!warning && <Notice warm>{warning}</Notice>}
      <Button id="where-next" label="Continue" onPress={proceed} />
    </>
  )
}
