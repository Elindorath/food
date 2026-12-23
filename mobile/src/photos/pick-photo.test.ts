import { PermissionStatus as Status } from 'expo'
import { ImageManipulator } from 'expo-image-manipulator'
import { getCameraPermissionsAsync, launchCameraAsync, launchImageLibraryAsync, requestCameraPermissionsAsync } from 'expo-image-picker'
import { describe, expect, it, vi } from 'vitest'

import { CameraDeniedError, pickFromLibrary, takePhoto } from './pick-photo'

const picked = { assets: [{ height: 4_032, uri: 'file:///picked.heic', width: 3_024 }], canceled: false as const }
const undetermined = { canAskAgain: true, expires: 'never' as const, granted: false, status: Status.UNDETERMINED }
const denied = { canAskAgain: false, expires: 'never' as const, granted: false, status: Status.DENIED }

describe('the photo picked', () => {
  describe(pickFromLibrary, () => {
    it('should give the chosen photo as a JPEG no larger than the API keeps', async () => {
      expect.assertions(2)

      vi.mocked(launchImageLibraryAsync).mockResolvedValueOnce(picked)

      await expect(pickFromLibrary()).resolves.toBe('file:///picked.heic.jpg')
      expect(ImageManipulator.manipulate).toHaveBeenCalledWith('file:///picked.heic', { maxHeight: 1_600, maxWidth: 1_600 })
    })

    it('should give nothing when cancelled', async () => {
      expect.assertions(1)

      await expect(pickFromLibrary()).resolves.toBeUndefined()
    })
  })

  describe(takePhoto, () => {
    it('should give the photo taken once the camera is allowed', async () => {
      expect.assertions(1)

      vi.mocked(getCameraPermissionsAsync).mockResolvedValueOnce(undetermined)
      vi.mocked(launchCameraAsync).mockResolvedValueOnce(picked)

      await expect(takePhoto()).resolves.toBe('file:///picked.heic.jpg')
    })

    it('should give nothing when the user has just refused the camera', async () => {
      expect.assertions(1)

      vi.mocked(getCameraPermissionsAsync).mockResolvedValueOnce(undetermined)
      vi.mocked(requestCameraPermissionsAsync).mockResolvedValueOnce(denied)

      await expect(takePhoto()).resolves.toBeUndefined()
    })

    it('should tell a camera refused before', async () => {
      expect.assertions(1)

      vi.mocked(getCameraPermissionsAsync).mockResolvedValueOnce(denied)

      await expect(takePhoto()).rejects.toThrow(CameraDeniedError)
    })
  })
})
