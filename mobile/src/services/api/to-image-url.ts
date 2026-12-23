import { API_BASE_URL } from '@/utils/constants'

/** The full address of an image: the API gives it relative to its own. */
export const toImageUrl = (path: string | null) => {
  if (path === null) {
    return undefined
  }

  const url = new URL(path, API_BASE_URL)

  return url.href
}
