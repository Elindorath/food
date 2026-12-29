import * as z from 'zod'

// A guest has no name and no address.
const currentUserSchema = z.object({ id: z.uuid(), name: z.string().nullable(), email: z.string().nullable() }).meta({ id: 'CurrentUser' })

export { currentUserSchema }
