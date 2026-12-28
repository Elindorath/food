import { API_BASE_URL } from '@/utils/constants'

/** The full address of an image: the API gives it relative to its own, which may have a path. */
export const toImageUrl = (path: string | null) => {
  if (path === null) {
    return undefined
  }

  return path.startsWith('/') ? `${API_BASE_URL}${path}` : path
}
