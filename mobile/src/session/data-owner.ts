import { storage } from '@/utils/storage'

/** The user with an account whose data the device keeps, also once their session has ended. */
const DATA_OWNER_KEY = 'data-owner'

const forgetDataOwner = () => {
  storage.remove(DATA_OWNER_KEY)
}

const readDataOwner = () => {
  return storage.getString(DATA_OWNER_KEY)
}

const storeDataOwner = (userId: string) => {
  storage.set(DATA_OWNER_KEY, userId)
}

export { forgetDataOwner, readDataOwner, storeDataOwner }
