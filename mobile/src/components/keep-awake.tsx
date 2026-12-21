import { useKeepAwake } from 'expo-keep-awake'

/** Keeps the screen awake while it is rendered. */
export const KeepAwake = () => {
  useKeepAwake()

  return null
}
