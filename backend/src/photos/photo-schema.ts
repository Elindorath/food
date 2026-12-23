import * as z from 'zod'

import { clientIdSchema } from '../common/zod/client-id-schema.ts'

import { PHOTO_SIZES } from './photo-url.ts'

const uploadParametersSchema = z.object({ id: clientIdSchema })

const photoParametersSchema = z.object({ id: z.uuid() })

const photoQuerySchema = z.object({ size: z.enum(PHOTO_SIZES).default('large') })

type PhotoParameters = z.output<typeof photoParametersSchema>
type PhotoQuery = z.output<typeof photoQuerySchema>
type UploadParameters = z.output<typeof uploadParametersSchema>

export { photoParametersSchema, photoQuerySchema, uploadParametersSchema }
export type { PhotoParameters, PhotoQuery, UploadParameters }
