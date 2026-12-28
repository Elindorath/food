import { describe, expect, it, vi } from 'vitest'

import { DEFAULT_SETTINGS } from '@/account/settings'
import { fireEvent, render, screen } from '@/test-utilities'

import { FiltersPanel } from './filters-panel'
import { filtersOf } from './recipe-filters'

import type { RecipeFilters } from './recipe-filters'

const TOMATO = { id: '019b0f7e-0000-7000-8000-0000000000c3', name: 'Tomate' }
const BUTTER = { id: '019b0f7e-0000-7000-8000-0000000000c2', name: 'Beurre' }

const dishTypes = [{ code: 'MAIN', label: 'Plat' }, { code: 'DESSERT', label: 'Dessert' }]
const initial = filtersOf({ ...DEFAULT_SETTINGS, avoidedIngredients: [BUTTER] })

const renderPanel = async (value: RecipeFilters = initial) => {
  const onChange = vi.fn<(filters: RecipeFilters) => void>()

  await render(<FiltersPanel dishTypes={dishTypes} onChange={onChange} requiredOptions={[TOMATO, BUTTER]} value={value} />)

  return onChange
}

describe(FiltersPanel, () => {
  it('should show every filter off but the preferences', async () => {
    expect.assertions(4)

    await renderPanel()

    expect(screen.getByText('Toutes durées')).toBeOnTheScreen()
    expect(screen.getByText('Jusqu\'à 5 sur 5 : toutes les difficultés.')).toBeOnTheScreen()
    expect(screen.getByLabelText('Retirer Sans beurre')).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Toutes', selected: true })).toBeOnTheScreen()
  })

  it.for([
    { case: 'a dish type', change: { dishTypeCodes: ['MAIN'] }, label: 'Plat' },
    { case: 'a diet', change: { diet: 'vegan' }, label: 'Végétalien' },
    { case: 'a restriction', change: { restrictions: ['glutenFree'] }, label: 'Sans gluten' },
    { case: 'a season filter, for the current month', change: { season: { match: 'inSeason', period: 'now' } }, label: 'De saison' },
    { case: 'a minimal rating', change: { minRating: 4 }, label: '4 ★ et +' },
  ] as const)('should set $case', async ({ change, label }) => {
    expect.assertions(1)

    const onChange = await renderPanel()

    await fireEvent.press(screen.getByText(label))

    expect(onChange).toHaveBeenCalledExactlyOnceWith({ ...initial, ...change })
  })

  it('should take off a dish type picked again', async () => {
    expect.assertions(1)

    const onChange = await renderPanel({ ...initial, dishTypeCodes: ['MAIN', 'DESSERT'] })

    await fireEvent.press(screen.getByText('Plat'))

    expect(onChange).toHaveBeenCalledExactlyOnceWith({ ...initial, dishTypeCodes: ['DESSERT'] })
  })

  it('should offer the periods only once a season filter is on', async () => {
    expect.assertions(1)

    await renderPanel()

    expect(screen.queryByText('Hiver')).not.toBeOnTheScreen()
  })

  it.for([
    { case: 'another period', label: 'Hiver', season: { match: 'inSeason', period: 'winter' } },
    { case: 'the other filter, for the same period', label: 'Rien hors saison', season: { match: 'notOutOfSeason', period: 'summer' } },
    { case: 'no season filter', label: 'Toutes saisons', season: undefined },
  ] as const)('should change the season filter for $case', async ({ label, season }) => {
    expect.assertions(1)

    const onChange = await renderPanel({ ...initial, season: { match: 'inSeason', period: 'summer' } })

    await fireEvent.press(screen.getByText(label))

    expect(onChange).toHaveBeenCalledExactlyOnceWith({ ...initial, season })
  })

  it('should set the maximal difficulty and say how far it goes', async () => {
    expect.assertions(2)

    const onChange = await renderPanel({ ...initial, maxDifficulty: 3 })

    await fireEvent.press(screen.getByText('2'))

    expect(screen.getByText('Jusqu\'à 3 sur 5.')).toBeOnTheScreen()
    expect(onChange).toHaveBeenCalledExactlyOnceWith({ ...initial, maxDifficulty: 2 })
  })

  it('should add a required ingredient among the suggestions, without those already picked', async () => {
    expect.assertions(2)

    const onChange = await renderPanel()

    await fireEvent.changeText(screen.getByLabelText('Avec ces ingrédients'), 'to')

    expect(screen.queryByText('Beurre')).not.toBeOnTheScreen()

    await fireEvent.press(screen.getByText('Tomate'))

    expect(onChange).toHaveBeenCalledExactlyOnceWith({ ...initial, requiredIngredients: [TOMATO] })
  })

  it('should show the maximal total duration', async () => {
    expect.assertions(1)

    await renderPanel({ ...initial, maxTotalMinutes: 45 })

    expect(screen.getByText('≤ 45 min')).toBeOnTheScreen()
  })
})
