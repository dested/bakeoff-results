import { Image, ScrollView, View } from 'react-native'
import { router } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import {
  ArrowUpRight,
  ChevronRight,
  Clock3,
  CarFront,
  FilePenLine,
  IdCard,
  MessageCircle,
  WifiOff,
} from '../src/icons'
import {
  T,
  Title,
  Sub,
  Tap,
  green,
  pad,
  row,
  panel,
  Logo,
  Help,
  Tabs,
  Banner,
  useScale,
  Badge,
  muted,
} from '../src/ui'
import { caseInfo } from '../src/cases'
import { art, day, shift, dueIn } from '../src/info'
import { useData, unread, startDraft, web } from '../src/store'

function Hero() {
  const { top } = useSafeAreaInsets()
  const { big, width } = useScale(),
    { draft } = useData()
  const height = Math.min(width, 550) * 0.672
  const inset = web ? 18 : Math.max(top, 12) + 4
  return (
    <View>
      <View style={{ backgroundColor: '#FFE4AD', minHeight: height + Math.max(0, inset - 20) }}>
        <Image
          source={art.lake}
          accessible={false}
          style={{ width: '100%', height, position: 'absolute', bottom: 0 }}
          resizeMode="stretch"
        />
        <View
          style={{
            ...pad,
            paddingTop: inset,
            paddingBottom: big ? height * 0.65 : 0,
            gap: big ? 18 : 13,
          }}
        >
          <View style={{ ...row, justifyContent: 'space-between' }}>
            <Logo />
            <Help />
          </View>
          <Title size={width < 390 ? 35 : 40}>Hello, June</Title>
        </View>
      </View>
      <View
        style={{
          ...pad,
          ...row,
          alignItems: 'stretch',
          marginTop: -35,
          flexDirection: big ? 'column' : 'row',
        }}
      >
        {[true, false].map((claim) => {
          const Icon = claim ? FilePenLine : IdCard,
            color = claim ? 'white' : green
          const label = claim ? (draft ? 'Resume claim' : 'Report a claim') : 'Insurance card'
          return (
            <Tap
              key={label}
              label={label}
              id={claim ? 'report' : 'card'}
              onPress={() => {
                if (claim) {
                  startDraft()
                  router.push('/report')
                } else router.push('/card')
              }}
              style={{
                backgroundColor: claim ? green : 'white',
                ...(big ? {} : { flex: 1 }),
                paddingHorizontal: 17,
                paddingVertical: 17,
                gap: 15,
                borderRadius: 20,
                boxShadow: '0px 4px 11px rgba(28,46,35,0.11)',
              }}
            >
              <View style={{ ...row, justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <Icon color={claim ? '#FFDD94' : green} size={32} strokeWidth={1.8} />
                <ArrowUpRight size={21} color={claim ? '#C4DED4' : muted} />
              </View>
              <T color={color} weight="bold" size={width < 414 ? 17 : 19}>
                {label}
              </T>
            </Tap>
          )
        })}
      </View>
    </View>
  )
}
function Task({
  badge,
  warm,
  title,
  detail,
  image,
  onPress,
  id,
  icon,
}: {
  badge: string
  warm?: boolean
  title: string
  detail: string
  image: number
  onPress: () => void
  id: string
  icon?: typeof Clock3
}) {
  const { big } = useScale()
  return (
    <Tap
      id={id}
      label={[badge, title, detail].join(' ')}
      onPress={onPress}
      style={{ ...panel, ...row, gap: 10, paddingVertical: 18, paddingHorizontal: 15 }}
    >
      {!big && <Image source={image} style={{ width: 86, height: 90 }} resizeMode="contain" />}
      <View style={{ flex: 1, gap: 5 }}>
        <Badge label={badge} warm={warm} icon={icon} />
        <T weight="bold" size={21} style={{ marginTop: 3 }}>
          {title}
        </T>
        <Sub>{detail}</Sub>
      </View>
      <ChevronRight color={green} size={23} />
    </Tap>
  )
}
export default function Home() {
  const { issue, receipt, claims, draft } = useData(),
    { big } = useScale()
  const { needs: roof, pending: roofPending } = caseInfo('roof')
  return (
    <View style={{ flex: 1 }}>
      <Banner home />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: big ? 35 : 18 }}
      >
        <Hero />
        <View style={{ ...pad, gap: 14, marginTop: 29 }}>
          <Title size={28}>Up next</Title>
          {draft && (
            <Task
              id="draft"
              badge="Draft saved"
              icon={Clock3}
              image={art[draft.kind]}
              title={draft.what || 'Your report'}
              detail="Continue where you left off."
              onPress={() => router.push('/report')}
            />
          )}
          {claims.map((c, index) => {
            const { needs, pending, status } = caseInfo(c.id)
            if (index > 0 && c.arrived && !needs && !pending && !unread(c.id)) return null
            const saved = !c.arrived || pending
            return (
              <Task
                key={c.id}
                id="recent"
                badge={!c.arrived ? 'Saved on phone' : status}
                warm={needs}
                icon={saved ? WifiOff : needs || unread(c.id) ? MessageCircle : undefined}
                title={c.what}
                detail={
                  saved
                    ? 'Will send automatically.'
                    : needs || unread(c.id)
                      ? 'Read Lena’s message.'
                      : 'Claim #' + c.number + ' · With Lena Brooks'
                }
                image={art[c.kind]}
                onPress={() => router.push({ pathname: '/claim', params: { id: c.id } })}
              />
            )
          })}
          <Task
            id="roof"
            badge={
              roof
                ? 'Action needed'
                : roofPending
                  ? 'Photo saved'
                  : unread('roof')
                    ? 'New message'
                    : 'In review'
            }
            warm={roof}
            title="Roof damage claim"
            detail={
              roof
                ? 'Send a photo of your roof'
                : roofPending
                  ? 'Will send automatically.'
                  : unread('roof')
                    ? 'Lena sent a message'
                    : 'Lena is reviewing your photo'
            }
            image={art.home}
            onPress={() => router.push('/claim?id=roof')}
          />
          <Task
            id="bill"
            badge={receipt ? 'Paid' : dueIn(issue)}
            icon={receipt ? undefined : Clock3}
            title={receipt ? 'Bill paid' : '$186.40 due ' + day(shift(issue, 6))}
            detail={receipt ? 'View your receipt' : '$12 more than last month'}
            image={art.mail}
            onPress={() => router.push('/billing')}
          />
        </View>
        <Tap
          label="24/7 roadside assistance"
          id="roadside"
          onPress={() => router.push('/roadside')}
          style={{ ...row, justifyContent: 'center', marginHorizontal: 20, marginTop: 22, gap: 9 }}
        >
          <CarFront color={green} size={23} />
          <T color={green} weight="bold" size={17}>
            24/7 roadside assistance
          </T>
          <ChevronRight size={19} color={green} />
        </Tap>
        {big && <Tabs />}
      </ScrollView>
      {!big && <Tabs />}
    </View>
  )
}
