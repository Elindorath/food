import * as z from 'zod'

const adminParametersSchema = z.object({ id: z.uuid() })

type AdminParameters = z.output<typeof adminParametersSchema>

export { adminParametersSchema }
export type { AdminParameters }
