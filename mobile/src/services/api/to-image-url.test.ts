import { describe, expect, it, vi } from 'vitest'

import { toImageUrl } from './to-image-url'

vi.mock(import('@/utils/constants'), async (importOriginal) => {
  return { ...(await importOriginal()), API_BASE_URL: 'https://food.example/api' }
})

describe(toImageUrl, () => {
  it('should complete the address of a photo with that of the API, path included', () => {
    expect(toImageUrl('/photos/p1?size=small')).toBe('https://food.example/api/photos/p1?size=small')
  })

  it('should keep a full address, and give none without photo', () => {
    expect(toImageUrl('https://example.com/p1.jpg')).toBe('https://example.com/p1.jpg')
    expect(toImageUrl(null)).toBeUndefined()
  })
})
