import React, { useEffect, useRef, useState } from 'react'
import { Text, type StyleProp, type TextStyle } from 'react-native'
import { play } from '../audio/sound'

export function Typewriter({
  text,
  speed = 26,
  style,
  onDone,
  clickSound = false,
  testID,
}: {
  text: string
  speed?: number
  style?: StyleProp<TextStyle>
  onDone?: () => void
  clickSound?: boolean
  testID?: string
}) {
  const [n, setN] = useState(0)
  const done = useRef(false)
  useEffect(() => {
    setN(0)
    done.current = false
    let i = 0
    const id = setInterval(() => {
      i += 1
      setN(i)
      if (clickSound && i % 3 === 0) play('type', { volume: 0.12 })
      if (i >= text.length) {
        clearInterval(id)
        if (!done.current) {
          done.current = true
          onDone?.()
        }
      }
    }, speed)
    return () => clearInterval(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text])

  return (
    <Text testID={testID} style={style}>
      {text.slice(0, n)}
      {n < text.length ? <Text style={{ opacity: 0.5 }}>▍</Text> : null}
    </Text>
  )
}