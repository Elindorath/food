import * as z from 'zod'

const currentUserSchema = z.object({ id: z.uuid(), name: z.string(), email: z.string() }).meta({ id: 'CurrentUser' })

export { currentUserSchema }
