import { useSyncExternalStore } from 'react'

import { storage } from '@/utils/storage'

const ANSWERED_KEY = 'reminderPromptAnswered'

const subscribe = (listener: () => void) => {
  const subscription = storage.addOnValueChangedListener((key) => {
    if (key === ANSWERED_KEY) {
      listener()
    }
  })

  return () => {
    subscription.remove()
  }
}

/** Whether « Recevoir un rappel ? » was answered, which it is once for good. */
const useReminderPromptAnswer = () => {
  const isAnswered = useSyncExternalStore(subscribe, () => {
    return storage.getBoolean(ANSWERED_KEY) === true
  })

  return {
    isAnswered,
    answer: () => {
      storage.set(ANSWERED_KEY, true)
    },
  }
}

export { useReminderPromptAnswer }
