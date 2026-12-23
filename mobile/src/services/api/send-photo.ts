import { File as DeviceFile } from 'expo-file-system'

import { ResponseError } from './gen/.kubb/client'
import { uploadPhoto } from './gen/clients/uploadPhoto'
import { isRetryable } from './is-retryable'

import type { RecipeFormPhoto } from '@/components/recipe/recipe-form'

/** The photo can no longer be read on the device, or the API refused it: another one has to be picked. */
class UnusablePhotoError extends Error {

  public override readonly name = 'UnusablePhotoError'

}

const readBytes = async (uri: string) => {
  const file = new DeviceFile(uri)

  try {
    return await file.bytes()
  } catch (error) {
    throw new UnusablePhotoError('The photo cannot be read', { cause: error })
  }
}

/** Sends the photo picked in a form, for its recipe to take. Sent again under the same id, it changes nothing. */
const sendPhoto = async ({ id, uri }: RecipeFormPhoto) => {
  const bytes = await readBytes(uri)

  try {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- The client sends bytes as they are, and React Native cannot make a Blob of them
    await uploadPhoto({ body: bytes as unknown as Blob, path: { id } })
  } catch (error) {
    if (ResponseError.is(error) && !isRetryable(error)) {
      throw new UnusablePhotoError('The API refused the photo', { cause: error })
    }

    throw error
  }
}

export { sendPhoto, UnusablePhotoError }
