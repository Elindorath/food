import type { SessionPrincipal } from '../auth/sessions.ts'
import { ProblemException } from '../problems/problem.ts'

type RecipePolicy = (principal: SessionPrincipal, recipe: { createdByUserId: string; }) => void

// For the routes that `AdministratorGuard` protects: an administrator changes the recipe of anyone.
const allowAdministrator: RecipePolicy = () => {
  // Nothing to check here.
}

const requireAuthor: RecipePolicy = (principal, recipe) => {
  if (recipe.createdByUserId !== principal.userId) {
    throw new ProblemException('recipe-author-required')
  }
}

export { allowAdministrator, requireAuthor }
export type { RecipePolicy }
