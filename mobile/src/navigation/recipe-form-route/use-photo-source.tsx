import { useRef, useState } from 'react'
import { Linking } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { PhotoSourceSheet } from '@/components/recipe/photo-source-sheet'
import { CameraDeniedError, pickFromLibrary, takePhoto } from '@/photos/pick-photo'
import { generateId } from '@/services/api/generate-id'

import type { PhotoProblem } from '@/components/recipe/photo-source-sheet'
import type { RecipeFormPhoto } from '@/components/recipe/recipe-form'

type OnPicked = (photo: RecipeFormPhoto) => void

/** Gives the address of the photo on the device, or nothing when cancelled. */
type PhotoSourcePicker = () => Promise<string | undefined>

type PhotoSourceProps = {
  readonly isOpen: boolean;
  readonly onClose: () => void;
  readonly onPicked: OnPicked;
}

/** The choice of a photo: `open` shows where it comes from, and gives the photo picked to `onPicked`. */
export const usePhotoSource = () => {
  const [isOpen, setIsOpen] = useState(false)
  const onPickedRef = useRef<OnPicked>(undefined)

  return {
    sheet: (
      <PhotoSource
        isOpen={isOpen}
        onClose={
          () => {
            setIsOpen(false)
          }
        }
        onPicked={
          (photo) => {
            onPickedRef.current?.(photo)
          }
        }
      />
    ),
    open: (onPicked: OnPicked) => {
      onPickedRef.current = onPicked
      setIsOpen(true)
    },
  }
}

/** The sheet of the photo sources, with the picker each one opens and the problem it may meet. */
const PhotoSource = ({ isOpen, onClose, onPicked }: PhotoSourceProps) => {
  const insets = useSafeAreaInsets()
  const [problem, setProblem] = useState<PhotoProblem>()

  const closeProblem = () => {
    setProblem(undefined)
  }

  const givePhoto = async (from: PhotoSourcePicker) => {
    const uri = await from()

    if (uri !== undefined) {
      // Drawn with the photo: sending the form again after a failure reuses it, so the API keeps the photo once.
      onPicked({ id: generateId(), uri })
    }
  }

  const pick = async (from: PhotoSourcePicker) => {
    onClose()

    try {
      await givePhoto(from)
    } catch (error) {
      setProblem(error instanceof CameraDeniedError ? 'cameraDenied' : 'unreadable')
    }
  }

  return (
    <PhotoSourceSheet
      bottomInset={insets.bottom}
      onChooseFromLibrary={
        () => {
          void pick(pickFromLibrary)
        }
      }
      onDismiss={onClose}
      onDismissProblem={closeProblem}
      onOpenSystemSettings={
        () => {
          closeProblem()
          void Linking.openSettings()
        }
      }
      onTakePhoto={
        () => {
          void pick(takePhoto)
        }
      }
      problem={problem}
      topInset={insets.top}
      visible={isOpen}
    />
  )
}
