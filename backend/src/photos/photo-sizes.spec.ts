import { Buffer } from 'node:buffer'

import sharp from 'sharp'
import { assert, describe, expect, it } from 'vitest'

import { toPhotoSizes } from './photo-sizes.ts'

// cspell:words exif

const ORANGE = { b: 0, g: 128, r: 255 }

const createImage = (width: number, height: number) => {
  return sharp({ create: { background: ORANGE, channels: 3, height, width } })
}

const dimensionsOf = async (jpeg: Buffer) => {
  const { height, width } = await sharp(jpeg).metadata()

  return { height, width }
}

describe(toPhotoSizes, () => {
  it.for([
    { case: 'reduce a large photo to its longest side', expected: { large: { height: 1_200, width: 1_600 }, small: { height: 450, width: 600 } }, height: 3_000, width: 4_000 },
    { case: 'keep the dimensions of a photo smaller than a size', expected: { large: { height: 800, width: 400 }, small: { height: 600, width: 300 } }, height: 800, width: 400 },
  ])('should $case', async ({ expected, height, width }) => {
    expect.assertions(1)

    const sizes = await toPhotoSizes(await createImage(width, height).jpeg()
      .toBuffer())

    assert.exists(sizes)

    expect({ large: await dimensionsOf(sizes.large), small: await dimensionsOf(sizes.small) }).toStrictEqual(expected)
  })

  it('should turn the photo upright and remove its metadata, the GPS position included', async () => {
    expect.assertions(3)

    /* eslint-disable @typescript-eslint/naming-convention, unicorn/name-replacements -- Names of the Exif tags. */
    const gps = { IFD3: { GPSLatitude: '48/1 51/1 0/1', GPSLatitudeRef: 'N' } }
    /* eslint-enable @typescript-eslint/naming-convention, unicorn/name-replacements */
    // Orientation 6: taken with the phone held upright, shown turned by a quarter.
    const photo = await createImage(400, 200).withExif(gps)
      .withMetadata({ orientation: 6 })
      .jpeg()
      .toBuffer()
    const { exif } = await sharp(photo).metadata()
    const sizes = await toPhotoSizes(photo)

    assert.exists(sizes)

    const large = await sharp(sizes.large).metadata()

    expect(exif).toBeDefined()
    expect({ height: large.height, width: large.width }).toStrictEqual({ height: 400, width: 200 })
    expect({ exif: large.exif, orientation: large.orientation }).toStrictEqual({ exif: undefined, orientation: undefined })
  })

  it('should refuse a PNG, a truncated JPEG and bytes that are no image', async () => {
    expect.assertions(1)

    const png = await createImage(20, 20).png()
      .toBuffer()
    const jpeg = await createImage(400, 400).jpeg()
      .toBuffer()

    await expect(Promise.all([
      toPhotoSizes(png),
      toPhotoSizes(jpeg.subarray(0, jpeg.length / 2)),
      toPhotoSizes(Buffer.from('not an image')),
    ])).resolves.toStrictEqual([undefined, undefined, undefined])
  })
})
