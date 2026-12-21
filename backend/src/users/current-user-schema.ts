import * as z from 'zod'

const currentUserSchema = z.object({ id: z.uuid() }).meta({ id: 'CurrentUser' })

export { currentUserSchema }
