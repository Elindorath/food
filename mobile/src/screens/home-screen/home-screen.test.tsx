import { describe, expect, it, vi } from 'vitest'

import { fireEvent, instantAt, render, screen } from '@/test-utilities'

import { HomeScreen } from './home-screen'

import type { Meal, PlannedMeal } from '@/components/planning/planning'

const evening = Temporal.PlainDateTime.from('2026-11-11T19:00')

const salad: PlannedMeal = {
  id: 'm1',
  date: Temporal.PlainDate.from('2026-11-11'),
  meal: 'lunch',
  recipe: { id: 'r1', preparationTime: 15, title: 'Salade de tomates' },
  servings: 2,
}

describe(HomeScreen, () => {
  it('should greet by the time of day and the first name', async () => {
    expect.assertions(2)

    await render(<HomeScreen firstName="Joachim" initials="JM" now={evening} />)

    expect(screen.getByText('Bonsoir Joachim')).toBeOnTheScreen()
    expect(screen.getByText('mercredi 11 novembre')).toBeOnTheScreen()
  })

  it('should say Bonjour without a name before the evening', async () => {
    expect.assertions(1)

    await render(<HomeScreen now={Temporal.PlainDateTime.from('2026-11-11T09:00')} />)

    expect(screen.getByText('Bonjour')).toBeOnTheScreen()
  })

  it('should lay out the meals of the day only', async () => {
    expect.assertions(3)

    const onAddMeal = vi.fn<(meal: Meal) => void>()
    const tomorrow = { ...salad, id: 'm2', date: Temporal.PlainDate.from('2026-11-12'), recipe: { id: 'r2', title: 'Risotto' } }

    await render(<HomeScreen meals={[salad, tomorrow]} now={evening} onAddMeal={onAddMeal} />)
    await fireEvent.press(screen.getByLabelText('Ajouter un repas le soir'))

    expect(screen.getByText('2 portions · 15 min')).toBeOnTheScreen()
    expect(screen.queryByText('Risotto')).toBeNull()
    expect(onAddMeal).toHaveBeenCalledWith('dinner')
  })

  it('should open the recipe of a meal, and the sheet of its actions', async () => {
    expect.assertions(2)

    const onOpenRecipe = vi.fn<(id: string) => void>()

    await render(<HomeScreen meals={[salad]} now={evening} onOpenRecipe={onOpenRecipe} />)
    await fireEvent.press(screen.getByText('Salade de tomates'))
    await fireEvent.press(screen.getByLabelText('Actions sur Salade de tomates'))

    expect(onOpenRecipe).toHaveBeenCalledExactlyOnceWith('r1')
    expect(screen.getByText('Ouvrir la recette')).toBeOnTheScreen()
  })

  it('should open the sheet of a meal whose recipe was deleted', async () => {
    expect.assertions(2)

    const onOpenRecipe = vi.fn<(id: string) => void>()

    await render(<HomeScreen meals={[{ ...salad, archived: true }]} now={evening} onOpenRecipe={onOpenRecipe} />)
    await fireEvent.press(screen.getByText('Salade de tomates'))

    expect(screen.getByText('Retirer du planning')).toBeOnTheScreen()
    expect(onOpenRecipe).not.toHaveBeenCalled()
  })

  it('should offer to put back a meal removed from its sheet', async () => {
    expect.assertions(2)

    const onRemoveMeal = vi.fn<(id: string) => void>()
    const onRestoreMeal = vi.fn<(meal: PlannedMeal) => void>()

    await render(<HomeScreen meals={[salad]} now={evening} onRemoveMeal={onRemoveMeal} onRestoreMeal={onRestoreMeal} />)
    await fireEvent.press(screen.getByLabelText('Actions sur Salade de tomates'))
    await fireEvent.press(screen.getByText('Retirer du planning'))
    await fireEvent.press(screen.getByText('Annuler'))

    expect(onRemoveMeal).toHaveBeenCalledExactlyOnceWith('m1')
    expect(onRestoreMeal).toHaveBeenCalledExactlyOnceWith(salad)
  })

  it('should hide the sections with nothing to show', async () => {
    expect.assertions(4)

    await render(<HomeScreen meals={[]} now={evening} shoppingList={{ itemCount: 0, until: Temporal.PlainDate.from('2026-11-15') }} />)

    expect(screen.getByText('Aujourd’hui')).toBeOnTheScreen()
    expect(screen.queryByText('À consommer bientôt')).toBeNull()
    expect(screen.queryByText('Courses')).toBeNull()
    expect(screen.queryByText('Idées de recettes')).toBeNull()
  })

  it('should hide the meals of the day until they are known', async () => {
    expect.assertions(1)

    await render(<HomeScreen now={evening} />)

    expect(screen.queryByText('Aujourd’hui')).toBeNull()
  })

  it('should list the expiring items and the shopping list', async () => {
    expect.assertions(4)

    const onOpenItem = vi.fn<(id: string) => void>()

    await render(
      <HomeScreen
        expiringItems={[{ id: 's1', name: 'Crème fraîche', expiresOn: Temporal.PlainDate.from('2026-11-12'), quantity: '20', unit: 'cl' }]}
        now={evening}
        onOpenItem={onOpenItem}
        shoppingList={{ itemCount: 14, until: Temporal.PlainDate.from('2026-11-15') }}
      />,
    )
    await fireEvent.press(screen.getByText('Crème fraîche'))

    expect(screen.getByText('À consommer avant le 12 nov.')).toBeOnTheScreen()
    expect(screen.getByText('14 articles à acheter')).toBeOnTheScreen()
    expect(screen.getByText('Pour les repas jusqu’au dimanche 15')).toBeOnTheScreen()
    expect(onOpenItem).toHaveBeenCalledWith('s1')
  })

  it('should warn when offline and hide the recipe ideas', async () => {
    expect.assertions(2)

    await render(
      <HomeScreen now={evening} offlineSince={instantAt('2026-11-11T18:40')} recipeIdeas={[{ id: 'r1', title: 'Ratatouille' }]} />,
    )

    expect(screen.getByText('Hors ligne · données du 11 nov., 18:40')).toBeOnTheScreen()
    expect(screen.queryByText('Ratatouille')).toBeNull()
  })

  it('should welcome a first launch', async () => {
    expect.assertions(3)

    const onAddRecipe = vi.fn<() => void>()

    await render(<HomeScreen now={evening} onAddRecipe={onAddRecipe} isFirstLaunch />)
    await fireEvent.press(screen.getByText('Ajouter une recette'))

    expect(screen.getByText('Bienvenue')).toBeOnTheScreen()
    expect(screen.queryByText('Aujourd’hui')).toBeNull()
    expect(onAddRecipe).toHaveBeenCalledExactlyOnceWith()
  })

  it('should keep the greeting while loading', async () => {
    expect.assertions(2)

    await render(<HomeScreen firstName="Joachim" now={evening} isLoading />)

    expect(screen.getByText('Bonsoir Joachim')).toBeOnTheScreen()
    expect(screen.queryByText('Aujourd’hui')).toBeNull()
  })
})
