const APPEARANCE = [
  /\b(ugly|hot|pretty|cute|fit|skinny|fat|obese|thin|body|weight|face|hair|smile|teeth|age|old|young)\b/i,
  /\b(stupid|dumb|idiot|lazy|boring|annoying|weird|strange|weirdo)\b/i,
  /\b(race|gender|religion|country|accent|family|mom|mum|dad|father|mother|sister|brother|kid|baby)\b/i,
  /\b(disab|autistic|gay|trans|queer)\b/i,
  /\b(hate|worthless|loser|failure|nobody|pathetic)\b/i,
]

const KIND_NOTE =
  'The Bench strikes that charge. Petty Court hears charges about what people did — not about how they look, their body, their family, or anything they cannot change. Pick something they actually did.'

export function strikeReason(text: string): string | null {
  const t = text.trim()
  if (t.length < 4) return 'The Bench needs a little more than that. Say what they did.'
  if (t.length > 160) return 'That is a statement of claim, not a charge. Keep it to one damning sentence.'
  for (const re of APPEARANCE) {
    if (re.test(t)) return KIND_NOTE
  }
  return null
}

export const KIND_NOTE_TEXT = KIND_NOTE