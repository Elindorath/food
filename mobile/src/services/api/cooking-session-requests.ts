import { abandonCookingSession } from './gen/clients/abandonCookingSession'
import { createCookingSession } from './gen/clients/createCookingSession'
import { finishCookingSession } from './gen/clients/finishCookingSession'
import { setCookingProgress } from './gen/clients/setCookingProgress'

import type { CookingProgress } from './gen/types/CookingProgress'
import type { CreateCookingSession } from './gen/types/CreateCookingSession'

/** The writes of a cooking session. */
export const cookingSessionRequests = {
  abandon: async (id: string) => {
    await abandonCookingSession({ path: { id } })
  },
  finish: async (id: string, changedAt: string) => {
    await finishCookingSession({ body: { changedAt }, path: { id } })
  },
  open: async (session: CreateCookingSession) => {
    await createCookingSession({ body: session })
  },
  setProgress: async (id: string, progress: CookingProgress) => {
    await setCookingProgress({ body: progress, path: { id } })
  },
}
