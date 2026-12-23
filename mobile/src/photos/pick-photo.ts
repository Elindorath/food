import { ImageManipulator, SaveFormat } from 'expo-image-manipulator'
import { getCameraPermissionsAsync, launchCameraAsync, launchImageLibraryAsync, requestCameraPermissionsAsync } from 'expo-image-picker'

import type { ImagePickerResult } from 'expo-image-picker'

/** The app has to be allowed to use the camera in the system settings. */
class CameraDeniedError extends Error {

  public override readonly name = 'CameraDeniedError'

}

/** Longest side of the photo sent, in pixels: the largest size the API keeps. */
const MAX_SIDE = 1_600
const QUALITY = 0.8

/** The system picker gives the chosen photo alone, without access to the others: it asks for nothing. */
const pickFromLibrary = async () => {
  return toJpeg(await launchImageLibraryAsync({ mediaTypes: 'images' }))
}

/** Asks for the camera first; undefined when the user has just refused it, `CameraDeniedError` when the system no longer asks. */
const takePhoto = async () => {
  const { canAskAgain, granted } = await getCameraPermissionsAsync()

  if (!granted) {
    if (!canAskAgain) {
      throw new CameraDeniedError('The camera is not allowed')
    }

    const answer = await requestCameraPermissionsAsync()

    if (!answer.granted) {
      return undefined
    }
  }

  return toJpeg(await launchCameraAsync({ mediaTypes: 'images' }))
}

/** The picked photo as a JPEG of the app's cache, or undefined when cancelled. */
const toJpeg = async ({ assets }: ImagePickerResult) => {
  const photo = assets?.[0]

  if (photo === undefined) {
    return undefined
  }

  const image = await ImageManipulator.manipulate(photo.uri, { maxHeight: MAX_SIDE, maxWidth: MAX_SIDE }).renderAsync()
  const { uri } = await image.saveAsync({ compress: QUALITY, format: SaveFormat.JPEG })

  return uri
}

export { CameraDeniedError, pickFromLibrary, takePhoto }
