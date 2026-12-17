import { Image, View } from 'react-native'
import { router } from 'expo-router'
import { IdCard } from '../src/icons'
import { Button, H, Notice, Page, Sub, T, panel } from '../src/ui'
import { Call } from './help'
import { art, ids, items } from '../src/info'
export default function Roadside() {
  return (
    <Page title="Roadside assistance">
      <Notice warm>If you’re in danger, call 911 first. Stay clear of traffic.</Notice>
      <View style={panel}>
        <Image
          accessible={false}
          source={art.auto}
          style={{ width: 163, height: 105, alignSelf: 'center' }}
          resizeMode="contain"
        />
        <H>{items.auto}</H>
        <Sub>Policy {ids.auto}</Sub>
        <T>
          Call anytime for a jump start or a tow. The first 25 miles are covered. You pay for extra miles.
        </T>
        <Call />
      </View>
      <Button
        icon={IdCard}
        label="Show insurance card"
        variant="white"
        onPress={() => router.push('/card')}
      />
    </Page>
  )
}
