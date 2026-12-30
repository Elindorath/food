/** The keys of the queries: a change invalidates every query under its section. */
export const keys = {
  ingredientLists: ['ingredients', 'list'],
  ingredients: ['ingredients'],
  recipeLists: ['recipes', 'list'],
  recipes: ['recipes'],
  references: ['references'],
  summary: ['summary'],
  users: ['users'],
} as const
