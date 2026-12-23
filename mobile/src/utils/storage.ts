import { createMMKV } from 'react-native-mmkv'

/** What the app keeps on the device between launches. */
const storage = createMMKV({ id: 'food' })

export { storage }
