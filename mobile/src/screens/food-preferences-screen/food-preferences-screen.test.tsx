import { describe, expect, it, vi } from 'vitest'

import { DEFAULT_SETTINGS } from '@/account/settings'
import { fireEvent, render, screen } from '@/test-utilities'

import { FoodPreferencesScreen } from './food-preferences-screen'

import type { FoodPreferences } from './food-preferences-screen'

describe(FoodPreferencesScreen, () => {
  it('should pick a single diet and toggle a restriction', async () => {
    expect.assertions(1)

    const onChange = vi.fn<(patch: Partial<FoodPreferences>) => void>()

    await render(<FoodPreferencesScreen onChange={onChange} value={{ ...DEFAULT_SETTINGS, restrictions: ['glutenFree'] }} />)
    await fireEvent.press(screen.getByText('Végétalien'))
    await fireEvent.press(screen.getByText('Sans gluten'))

    expect(onChange.mock.calls).toStrictEqual([[{ diet: 'vegan' }], [{ restrictions: [] }]])
  })

  it('should pick a season preference and a climate zone among those given', async () => {
    expect.assertions(2)

    const onChange = vi.fn<(patch: Partial<FoodPreferences>) => void>()

    await render(
      <FoodPreferencesScreen
        climateZones={[{ label: 'France métropolitaine', value: 'FR' }, { label: 'La Réunion', value: 'RE' }]}
        onChange={onChange}
        value={DEFAULT_SETTINGS}
      />,
    )
    await fireEvent.press(screen.getByText('Rien hors saison'))
    await fireEvent.press(screen.getByText('La Réunion'))

    expect(onChange.mock.calls).toStrictEqual([[{ seasonPreference: 'notOutOfSeason' }], [{ climateZoneCode: 'RE' }]])
    expect(screen.getByText('Les recettes sont proposées toute l’année.')).toBeOnTheScreen()
  })

  it('should add and remove an ingredient to avoid', async () => {
    expect.assertions(1)

    const onChange = vi.fn<(patch: Partial<FoodPreferences>) => void>()
    const value = { ...DEFAULT_SETTINGS, avoidedIngredients: [{ id: 'i1', name: 'Arachide' }] }

    await render(
      <FoodPreferencesScreen ingredientOptions={[{ id: 'i2', name: 'Céleri' }]} onChange={onChange} value={value} />,
    )
    await fireEvent.press(screen.getByLabelText('Retirer Sans arachide'))
    await fireEvent.changeText(screen.getByLabelText('Ajouter un ingrédient à éviter'), 'cél')
    await fireEvent.press(screen.getByText('Céleri'))

    expect(onChange.mock.calls).toStrictEqual([
      [{ avoidedIngredients: [] }],
      [{ avoidedIngredients: [{ id: 'i1', name: 'Arachide' }, { id: 'i2', name: 'Céleri' }] }],
    ])
  })

  it('should take no more ingredients to avoid once there are 20', async () => {
    expect.assertions(2)

    const avoidedIngredients = Array.from({ length: 20 }, (_, index) => {
      return { id: `i${index}`, name: `Ingrédient ${index}` }
    })

    await render(<FoodPreferencesScreen onChange={vi.fn<(patch: Partial<FoodPreferences>) => void>()} value={{ ...DEFAULT_SETTINGS, avoidedIngredients }} />)

    expect(screen.getByLabelText('Ajouter un ingrédient à éviter')).toHaveProp('editable', false)
    expect(screen.getByText('20 ingrédients au plus : retirez-en un pour en ajouter un autre.')).toBeOnTheScreen()
  })
})
