import * as z from 'zod'

const seasonMatchSchema = z.enum(['IN_SEASON', 'NOT_OUT_OF_SEASON'])
  .meta({
    id: 'SeasonMatch',
    description: 'Recipes a season filter keeps among those without any seasonal ingredient. IN_SEASON: none. NOT_OUT_OF_SEASON: all of them.',
  })

export { seasonMatchSchema }
