import type * as z from 'zod'

const MAX_RANGE_DAYS = 31

// Dates from `from` to `to` included, forward over at most 31 days.
const checkDateRange = ({ from, to }: { from: Temporal.PlainDate; to: Temporal.PlainDate; }, context: z.RefinementCtx) => {
  const days = from.until(to).days

  if (days < 0 || days >= MAX_RANGE_DAYS) {
    context.addIssue({ code: 'custom', message: `The range runs forward over at most ${MAX_RANGE_DAYS} days`, path: ['to'] })
  }
}

export { checkDateRange }
