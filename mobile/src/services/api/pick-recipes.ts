import type { Slot } from '@/components/planning/planning'

type Pick = { recipeId: string; slot: Slot; }

/**
 * A recipe for each slot, at random among those of its month, never twice the same nor one of `plannedRecipeIds`;
 * a slot is left out once no recipe is left for it.
 */
export const pickRecipes = (slots: Slot[], recipeIdsByMonth: ReadonlyMap<number, string[]>, plannedRecipeIds: string[]) => {
  const used = new Set(plannedRecipeIds)
  const picks: Pick[] = []

  for (const slot of slots) {
    const candidates = (recipeIdsByMonth.get(slot.date.month) ?? []).filter((id) => {
      return !used.has(id)
    })
    const recipeId = candidates.at(Math.floor(Math.random() * candidates.length))

    if (recipeId !== undefined) {
      used.add(recipeId)
      picks.push({ recipeId, slot })
    }
  }

  return picks
}
