import type { SessionPrincipal } from '../auth/sessions.ts'
import { ProblemException } from '../problems/problem.ts'

const requireAuthor = (principal: SessionPrincipal, recipe: { createdByUserId: string; }) => {
  if (recipe.createdByUserId !== principal.userId) {
    throw new ProblemException('recipe-author-required')
  }
}

export { requireAuthor }
