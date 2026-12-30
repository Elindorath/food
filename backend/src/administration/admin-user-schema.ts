import * as z from 'zod'

import { instantSchema } from '../common/zod/instant-schema.ts'
import { createPageSchema, paginationSchema } from '../common/zod/pagination-schema.ts'

const MAX_SEARCH_LENGTH = 100

const userKindSchema = z.enum(['ACCOUNT', 'GUEST']).meta({ id: 'UserKind', description: 'GUEST: without an account, with a session still open.' })

const adminUserQuerySchema = paginationSchema.extend({
  kind: userKindSchema.default('ACCOUNT'),
  q: z.string().trim()
    .max(MAX_SEARCH_LENGTH)
    .optional()
    .meta({ description: 'Text the name or the address contains, case and accents ignored. A guest has neither.' }),
})

const adminUserSchema = z.object({
  id: z.uuid(),
  // Null for a guest, as the address.
  name: z.string().nullable(),
  createdAt: instantSchema,
  email: z.string().nullable(),
  // When one of the open sessions last renewed its tokens, every 15 minutes of use at most. Null without an open session.
  lastActiveAt: instantSchema.nullable(),
  recipeCount: z.int().min(0),
}).meta({ id: 'AdminUser' })

const adminUserPageSchema = createPageSchema('AdminUserPage', adminUserSchema)

type AdminUserPage = z.output<typeof adminUserPageSchema>
type AdminUserQuery = z.output<typeof adminUserQuerySchema>

export { adminUserPageSchema, adminUserQuerySchema }
export type { AdminUserPage, AdminUserQuery }
