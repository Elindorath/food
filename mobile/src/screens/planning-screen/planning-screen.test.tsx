import { describe, expect, it, vi } from 'vitest'

import { fireEvent, instantAt, render, screen, within } from '@/test-utilities'

import { PlanningScreen } from './planning-screen'

import type { FilledSlots, Meal, PlannedMeal, PlannedMealChange, Slot } from '@/components/planning/planning'


const today = Temporal.PlainDate.from('2026-11-11')
const risotto: PlannedMeal = {
  id: 'm1',
  date: Temporal.PlainDate.from('2026-11-12'),
  meal: 'dinner',
  recipe: { id: 'r1', cookingTime: 25, preparationTime: 15, title: 'Risotto' },
  servings: 4,
}

describe(PlanningScreen, () => {
  it('should open on the current week without its past days', async () => {
    expect.assertions(5)

    await render(<PlanningScreen meals={[risotto]} today={today} />)

    expect(screen.getByText('9 – 15 novembre')).toBeOnTheScreen()
    expect(screen.getByRole('header', { name: 'Mercredi 11' })).toBeOnTheScreen()
    expect(screen.getByText('Aujourd’hui')).toBeOnTheScreen()
    expect(screen.getByText('4 portions · 40 min')).toBeOnTheScreen()
    expect(screen.queryByText('Lundi 9')).toBeNull()
  })

  it('should show the past days of the current week on demand', async () => {
    expect.assertions(1)

    await render(<PlanningScreen meals={[risotto]} today={today} />)
    await fireEvent.press(screen.getByText('Afficher lundi et mardi'))

    expect(screen.getByText('Lundi 9')).toBeOnTheScreen()
  })

  it('should browse to the next week', async () => {
    expect.assertions(4)

    const onChangeWeek = vi.fn<(weekStart: Temporal.PlainDate) => void>()

    await render(<PlanningScreen meals={[risotto]} onChangeWeek={onChangeWeek} today={today} />)

    expect(screen.queryByText('Rien de prévu cette semaine')).toBeNull()

    await fireEvent.press(screen.getByLabelText('Semaine suivante'))

    expect(screen.getByText('16 – 22 novembre')).toBeOnTheScreen()
    expect(screen.getByText('Lundi 16')).toBeOnTheScreen()
    expect(onChangeWeek).toHaveBeenLastCalledWith(Temporal.PlainDate.from('2026-11-16'))
  })

  it('should come back to the current week', async () => {
    expect.assertions(2)

    const onChangeWeek = vi.fn<(weekStart: Temporal.PlainDate) => void>()

    await render(<PlanningScreen meals={[risotto]} onChangeWeek={onChangeWeek} today={today} />)
    await fireEvent.press(screen.getByLabelText('Semaine suivante'))
    await fireEvent.press(screen.getByText('Revenir à cette semaine'))

    expect(screen.getByText('9 – 15 novembre')).toBeOnTheScreen()
    expect(onChangeWeek).toHaveBeenLastCalledWith(Temporal.PlainDate.from('2026-11-09'))
  })

  it('should offer no way back on an empty current week', async () => {
    expect.assertions(2)

    await render(<PlanningScreen today={today} />)

    expect(screen.getByText('Rien de prévu cette semaine')).toBeOnTheScreen()
    expect(screen.queryByText('Revenir à cette semaine')).toBeNull()
  })

  it('should plan a recipe found in the search of the slot', async () => {
    expect.assertions(1)

    const onAddMeal = vi.fn<(date: Temporal.PlainDate, meal: Meal, recipeId: string) => void>()

    await render(<PlanningScreen onAddMeal={onAddMeal} search={{ results: [{ id: 'r2', title: 'Curry' }] }} today={today} />)
    await fireEvent.press(screen.getAllByLabelText('Ajouter un repas le midi')[0])
    await fireEvent.press(screen.getByText('Curry'))

    expect(onAddMeal).toHaveBeenCalledWith(today, 'lunch', 'r2')
  })

  it('should open the sheet of the requested slot, then say so', async () => {
    expect.assertions(2)

    const onAddMeal = vi.fn<(date: Temporal.PlainDate, meal: Meal, recipeId: string) => void>()
    const onOpenRequestedSlot = vi.fn<() => void>()

    await render(
      <PlanningScreen
        onAddMeal={onAddMeal}
        onOpenRequestedSlot={onOpenRequestedSlot}
        requestedSlot={{ date: today, meal: 'dinner' }}
        search={{ results: [{ id: 'r2', title: 'Curry' }] }}
        today={today}
      />,
    )
    await fireEvent.press(screen.getByText('Curry'))

    expect(onAddMeal).toHaveBeenCalledWith(today, 'dinner', 'r2')
    expect(onOpenRequestedSlot).toHaveBeenCalledExactlyOnceWith()
  })

  it('should change the servings and the day of a meal', async () => {
    expect.assertions(4)

    const onChangeMeal = vi.fn<(id: string, change: PlannedMealChange) => void>()

    await render(<PlanningScreen meals={[risotto]} onChangeMeal={onChangeMeal} today={today} />)
    await fireEvent.press(screen.getByLabelText('Actions sur Risotto'))
    await fireEvent.press(screen.getByLabelText('Augmenter'))

    expect(onChangeMeal).toHaveBeenLastCalledWith('m1', { servings: 5 })
    expect(screen.getByText('jeu. 12 · Soir')).toBeOnTheScreen()

    await fireEvent.press(screen.getByText('Changer de jour'))
    await fireEvent.press(screen.getByRole('tab', { name: 'Midi' }))
    await fireEvent.press(screen.getByText('vendredi 13 novembre'))

    expect(onChangeMeal).toHaveBeenLastCalledWith('m1', { date: Temporal.PlainDate.from('2026-11-13'), meal: 'lunch' })
    expect(screen.getByText('Retirer du planning')).toBeOnTheScreen()
  })

  it('should remove a meal with a way to undo', async () => {
    expect.assertions(2)

    const onRemoveMeal = vi.fn<(id: string) => void>()
    const onRestoreMeal = vi.fn<(meal: PlannedMeal) => void>()

    await render(<PlanningScreen meals={[risotto]} onRemoveMeal={onRemoveMeal} onRestoreMeal={onRestoreMeal} today={today} />)
    await fireEvent.press(screen.getByLabelText('Actions sur Risotto'))
    await fireEvent.press(screen.getByText('Retirer du planning'))

    expect(onRemoveMeal).toHaveBeenCalledWith('m1')

    await fireEvent.press(within(screen.getByTestId('removed-toast')).getByText('Annuler'))

    expect(onRestoreMeal).toHaveBeenCalledWith(risotto)
  })

  it('should stay read-only offline', async () => {
    expect.assertions(3)

    await render(<PlanningScreen meals={[risotto]} offlineSince={instantAt('2026-11-11T08:05')} today={today} />)

    expect(screen.getByText('Hors ligne · planning du 11 nov., 8:05')).toBeOnTheScreen()

    await fireEvent.press(screen.getByLabelText('Actions sur Risotto'))

    expect(screen.getByText('Indisponible hors ligne')).toBeOnTheScreen()
    expect(screen.queryByText('Retirer du planning')).toBeNull()
  })

  it('should offer to fill the slots from today on, unless offline or in a past week', async () => {
    expect.assertions(5)

    const onFillSlots = vi.fn<(slots: Slot[], onFilled: (filled: FilledSlots) => void) => void>()
    const { rerender } = await render(<PlanningScreen onFillSlots={onFillSlots} today={today} />)

    await fireEvent.press(screen.getByText('Remplir avec des plats'))

    // Wednesday to Sunday, lunch and dinner.
    expect(onFillSlots.mock.calls[0]?.[0]).toHaveLength(10)
    expect(onFillSlots.mock.calls[0]?.[0][0]).toStrictEqual({ date: today, meal: 'lunch' })

    await rerender(<PlanningScreen offlineSince={instantAt('2026-11-11T08:05')} onFillSlots={onFillSlots} today={today} />)
    await fireEvent.press(screen.getByText('Remplir avec des plats'))

    expect(screen.getByText('Indisponible hors ligne')).toBeOnTheScreen()
    expect(onFillSlots).toHaveBeenCalledExactlyOnceWith(expect.any(Array), expect.any(Function))

    await fireEvent.press(screen.getByLabelText('Semaine précédente'))

    expect(screen.queryByText('Remplir avec des plats')).toBeNull()
  })

  it('should show a skeleton while loading', async () => {
    expect.assertions(2)

    await render(<PlanningScreen today={today} isLoading />)

    expect(screen.getByLabelText('Chargement du planning')).toBeOnTheScreen()
    expect(screen.queryByText('Mercredi 11')).toBeNull()
  })

  it('should offer to retry when the planning fails to load', async () => {
    expect.assertions(2)

    const onRetry = vi.fn<() => void>()

    await render(<PlanningScreen onRetry={onRetry} hasError />)
    await fireEvent.press(screen.getByText('Réessayer'))

    expect(screen.getByText('Impossible de charger le planning')).toBeOnTheScreen()
    expect(onRetry).toHaveBeenCalledExactlyOnceWith()
  })
})
