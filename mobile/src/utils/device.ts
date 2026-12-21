import { Platform } from 'react-native'

export type Device = 'android' | 'ipad' | 'iphone' | 'other'

const detectDevice = (): Device => {
  if (Platform.OS === 'ios') {
    return Platform.isPad ? 'ipad' : 'iphone'
  }

  return Platform.OS === 'android' ? 'android' : 'other'
}

/** The device the app runs on, for texts that name it or its settings. */
export const device = detectDevice()
