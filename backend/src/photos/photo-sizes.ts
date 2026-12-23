import sharp from 'sharp'

import type { Buffer } from 'node:buffer'

import type { PhotoSize } from './photo-url.ts'

// Longest side of each size, in pixels.
const LONGEST_SIDES = { large: 1_600, small: 600 } as const satisfies { [size in PhotoSize]: number }
const QUALITY = 80
// The largest photo decoded, above the 48 megapixels of a phone camera.
const MAX_PIXELS = 50_000_000

// libvips decodes nothing but a JPEG in memory.
sharp.block({ operation: ['VipsForeignLoad'] })
sharp.unblock({ operation: ['VipsForeignLoadJpegBuffer'] })

/*
 * The photo upright, in each size, never enlarged; `undefined` when `photo` is not a readable JPEG.
 * Its metadata, the GPS position among them, are left out: sharp writes none unless asked.
 */
const toPhotoSizes = async (photo: Buffer) => {
  const upright = sharp(photo, { failOn: 'error', limitInputPixels: MAX_PIXELS }).autoOrient()

  const toSize = async (longestSide: number) => {
    return upright.clone().resize({ fit: 'inside', height: longestSide, width: longestSide, withoutEnlargement: true })
      .jpeg({ quality: QUALITY })
      .toBuffer()
  }

  try {
    const [large, small] = await Promise.all([toSize(LONGEST_SIDES.large), toSize(LONGEST_SIDES.small)])

    return { large, small }
  } catch {
    return undefined
  }
}

export { toPhotoSizes }
