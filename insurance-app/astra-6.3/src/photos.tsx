import { useEffect, useState } from 'react'
import { Image, Modal, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import * as Picker from 'expo-image-picker'
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator'
import { Camera, Images, Trash2, Check, X } from '../src/icons'
import { getImage, Kind, saveImage, web } from './store'
import { samples } from './info'
import { Button, Notice, Tap, T, row, ink, useScale } from './ui'

function PhotoView({ source, accept, close }: { source: any; accept?: () => void; close: () => void }) {
  return (
    <Modal animationType="fade" visible onRequestClose={close} transparent={false}>
      <SafeAreaView style={{ flex: 1, backgroundColor: '#092820', gap: 20, padding: 20 }}>
        <View style={{ ...row, justifyContent: 'space-between' }}>
          <T color="white" head size={21} weight="bold">
            {accept ? 'Camera · Sample photo' : 'Claim photo'}
          </T>
          <Tap label="Close photo" id="close-photo" style={{ alignItems: 'center' }} onPress={close}>
            <X color="white" size={28} />
          </Tap>
        </View>
        <Image
          accessibilityLabel="Photo of the damage"
          accessible
          source={source}
          style={{ width: '100%', flex: 1 }}
          resizeMode="contain"
        />
        {accept && (
          <Button label="Use this photo" icon={Check} id="use-photo" variant="light" onPress={accept} />
        )}
        <Button label={accept ? 'Cancel' : 'Close'} variant="white" onPress={close} />
      </SafeAreaView>
    </Modal>
  )
}
function Thumb({ id, index, remove }: { id: string; index: number; remove?: () => void }) {
  const [uri, set] = useState(''),
    [zoom, show] = useState(false)
  const sample = id.startsWith('sample-') ? samples[id.slice(7) as Kind] : undefined
  useEffect(() => {
    if (!sample)
      getImage(id)
        .then(set)
        .catch(() => {})
  }, [id])
  const source = sample || { uri }
  if (!sample && !uri) return <T>Loading photo…</T>
  return (
    <View style={{ maxWidth: '100%' }}>
      <Tap label={'View photo ' + (index + 1)} onPress={() => show(true)}>
        <Image
          source={source}
          style={{
            width: remove ? 102 : 154,
            maxWidth: '100%',
            height: remove ? 88 : 130,
            borderRadius: 13,
          }}
        />
      </Tap>
      {remove && (
        <Tap label={'Remove photo ' + (index + 1)} onPress={remove} style={{ alignItems: 'center' }}>
          <Trash2 size={21} color={ink} />
        </Tap>
      )}
      {zoom && <PhotoView source={source} close={() => show(false)} />}
    </View>
  )
}
export function Photos({ photos, change }: { photos: string[]; change?: (next: string[]) => void }) {
  return (
    <View style={{ ...row, flexWrap: 'wrap', gap: 9 }}>
      {photos.map((id, i) => (
        <Thumb
          key={id}
          id={id}
          index={i}
          remove={change ? () => change(photos.filter((_, n) => n !== i)) : undefined}
        />
      ))}
    </View>
  )
}
export function AddPhotos({
  kind,
  photos,
  change,
  onBusy,
}: {
  kind: Kind
  photos: string[]
  change: (next: string[]) => void
  onBusy?: (busy: boolean) => void
}) {
  const [preview, show] = useState(false),
    [error, warn] = useState(''),
    [busy, working] = useState(false)
  const { big } = useScale()
  async function pick(camera: boolean) {
    warn('')
    if (camera && web) {
      show(true)
      return
    }
    working(true)
    onBusy?.(true)
    try {
      if (camera && !(await Picker.requestCameraPermissionsAsync()).granted) {
        warn('Camera access is off. Choose an existing photo or allow access in Settings.')
        return
      }
      const options: Picker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.9 }
      const result = camera
        ? await Picker.launchCameraAsync(options)
        : await Picker.launchImageLibraryAsync(options)
      if (result.canceled) return
      const image = result.assets[0]
      const ctx = ImageManipulator.manipulate(image.uri)
      if (Math.max(image.width, image.height) > 1200)
        ctx.resize(image.width >= image.height ? { width: 1200 } : { height: 1200 })
      const resized = await ctx.renderAsync()
      const { base64 } = await resized.saveAsync({
        format: SaveFormat.JPEG,
        compress: 0.75,
        base64: true,
      })
      if (!base64) throw Error()
      change([...photos, await saveImage('data:image/jpeg;base64,' + base64)])
    } catch {
      warn('We couldn’t save this photo. Try a smaller photo or send it to Lena later.')
    } finally {
      working(false)
      onBusy?.(false)
    }
  }
  const sample = 'sample-' + kind
  return (
    <View style={{ gap: 12 }}>
      {photos.length > 0 && <Photos photos={photos} change={change} />}
      {photos.length < 5 ? (
        <View style={{ ...row, alignItems: 'stretch', gap: 10, flexDirection: big ? 'column' : 'row' }}>
          <Button
            id="camera"
            label="Take photo"
            disabled={busy}
            icon={Camera}
            variant="mint"
            onPress={() => pick(true)}
            style={{ paddingHorizontal: 6, ...(!big && { flex: 1 }) }}
          />
          <Button
            id="choose"
            label="Choose"
            disabled={busy}
            icon={Images}
            variant="white"
            onPress={() => pick(false)}
            style={{ paddingHorizontal: 6, ...(!big && { flex: 1 }) }}
          />
        </View>
      ) : (
        <T>5 photos added. You can send more in Messages.</T>
      )}
      {busy && <T live>Preparing photo…</T>}
      {!!error && <Notice warm>{error}</Notice>}
      {preview && (
        <PhotoView
          source={samples[kind]}
          close={() => show(false)}
          accept={() => {
            if (!photos.includes(sample)) change([...photos, sample])
            else warn('You’ve already added this sample. Choose another photo from your device.')
            show(false)
          }}
        />
      )}
    </View>
  )
}
