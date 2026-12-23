const PHOTO_SIZES = ['large', 'small'] as const

type PhotoSize = typeof PHOTO_SIZES[number]

// Address of a photo, relative to the API; none without a photo.
const photoUrlOf = (photoId: string | null, size: PhotoSize) => {
  return photoId === null ? null : `/photos/${photoId}?size=${size}`
}

export { PHOTO_SIZES, photoUrlOf }
export type { PhotoSize }
