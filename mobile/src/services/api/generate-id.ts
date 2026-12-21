import { getRandomValues } from 'expo-crypto'
import { v7 } from 'uuid'

const RANDOM_BYTES = 16

/** UUIDv7 for an object the app creates; Hermes has no `crypto.getRandomValues`, so `expo-crypto` provides the bytes. */
export const generateId = () => {
  return v7({ rng: () => {
    return getRandomValues(new Uint8Array(RANDOM_BYTES))
  } })
}
