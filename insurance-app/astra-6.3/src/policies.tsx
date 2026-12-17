import { View } from 'react-native'
import { CheckCircle2, CircleHelp, CircleX } from '../src/icons'
import { Kind } from './store'
import { green, orange, muted, panel, row, T } from './ui'

export const amounts = { home: 89, auto: 78.4, marine: 19 }
export const deductibles = { home: '$1,000', auto: '$500', marine: '$250' }
export const limits = {
  home: 'Up to $360,000 to rebuild your home and $180,000 for your belongings. If someone is hurt on your property, liability protection is up to $300,000.',
  auto: 'For your own car, up to its value just before the loss. If you hurt someone else, up to $100,000 each and $300,000 total per crash. Up to $100,000 for damage to others’ property.',
  marine:
    'Up to $14,000 for the boat, motor and trailer. Up to $300,000 if you hurt someone or damage their property.',
}
export type Answer = [0 | 1 | 2, string, string, string]
export const answers: Record<Kind, Answer[]> = {
  auto: [
    [
      0,
      'Hitting a deer',
      'Animal strikes are covered. For $2,000 of damage to your Subaru, you pay $500 and we pay $1,500.',
      'animals wildlife hit collision',
    ],
    [
      0,
      'Crashes, theft & storms',
      'Your car is covered for collisions, a stolen vehicle, hail and falling trees. You pay the first $500 for each incident.',
      'accident wind damage vandalism stolen',
    ],
    [
      0,
      'Broken windshield',
      'Glass repair or replacement is included. You pay $0.',
      'windows rock crack',
    ],
    [
      0,
      'Roadside help',
      'We pay for a jump start or a tow up to 25 miles. You pay for extra miles. Call us before arranging a truck.',
      'towing battery',
    ],
    [
      1,
      'Rental while your car is fixed',
      'Only after a covered loss. We pay up to $40 a day for 30 days. You pay any extra.',
      'rental reimbursement',
    ],
    [
      2,
      'Wear and tear',
      'Routine repairs, worn tires and mechanical breakdowns are your responsibility.',
      'engine maintenance',
    ],
    [
      2,
      'Driving for hire',
      'No coverage while using the Subaru for paid deliveries or rides.',
      'rideshare taxi business',
    ],
  ],
  home: [
    [
      0,
      'Wind, fire & hail',
      'We pay for sudden damage to the house, including a tree falling on the roof. You pay the first $1,000.',
      'storm branch shingles lightning snow',
    ],
    [
      1,
      'Water through the ceiling',
      'It depends on the cause. Rain through a new storm hole or water from a burst pipe is covered after $1,000. A long-running leak, worn roof or the pipe repair itself is excluded.',
      'water leak leaking plumbing rain ice',
    ],
    [
      2,
      'Flooding & sewer backup',
      'Water coming up from the lake, ground or drains isn’t covered. You would pay the full cost.',
      'sump pump flood water basement',
    ],
    [
      0,
      'Theft & damaged belongings',
      'Your belongings are covered for theft and fire after $1,000. Stolen jewelry has a separate $1,500 limit.',
      'personal property burglary stolen',
    ],
    [
      1,
      'Somewhere to stay',
      'If covered damage makes it unsafe to live at home, we cover extra living costs up to $36,000. Keep your receipts.',
      'hotel rental displacement',
    ],
    [
      2,
      'Rot, pests & maintenance',
      'Insect damage, mold from slow leaks and replacing old materials are your responsibility.',
      'mould wear and tear',
    ],
  ],
  marine: [
    [
      0,
      'Dock damage & collisions',
      'Grounding or hitting a dock is covered. For a $1,490 hull repair, you pay $250 and we pay $1,240.',
      'accident hull scrape',
    ],
    [
      0,
      'Theft, fire & storms',
      'Your boat, motor and trailer are protected on and off the water. You pay $250 per incident.',
      'stolen wind damage',
    ],
    [
      1,
      'Where you sail',
      'You’re covered on inland US lakes and rivers, including Lake Superior, within 25 miles of shore. Beyond that there’s no cover.',
      'navigation limits distance',
    ],
    [
      2,
      'Freezing & wear',
      'We don’t pay for corrosion, ice damage from skipped winter care, or an engine failure caused by wear.',
      'winterization breakdown motor',
    ],
    [
      2,
      'Racing or paid trips',
      'Personal trips only. You pay for any loss during a race, rental or paid charter.',
      'hire rent',
    ],
  ],
}
export function AnswerBox({ answer: [status, name, text], policy }: { answer: Answer; policy?: string }) {
  const Icon = [CheckCircle2, CircleHelp, CircleX][status],
    color = [green, '#825011', orange][status]
  return (
    <View style={{ ...panel, gap: 8 }}>
      <View style={{ ...row, gap: 8 }}>
        <Icon color={color} size={21} />
        <T color={color} weight="bold" size={16}>
          {policy ? policy + ' · ' : ''}
          {['Covered', 'It depends', 'Not covered'][status]}
        </T>
      </View>
      <T weight="bold" size={20}>
        {name}
      </T>
      <T color={muted}>{text}</T>
    </View>
  )
}
