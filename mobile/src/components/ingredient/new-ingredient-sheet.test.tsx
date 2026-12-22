import { describe, expect, it, vi } from 'vitest'

import { fireEvent, render, screen } from '@/test-utilities'

import { NewIngredientSheet } from './new-ingredient-sheet'

import type { MeasuredUnit, NewIngredientValues } from './new-ingredient'

const aisles = [{ label: 'Fruits et légumes', value: 'produce' }, { label: 'Épicerie', value: 'grocery' }]
const units: MeasuredUnit[] = [
  { name: 'gramme', abbreviation: 'g', code: 'g', dimension: 'MASS' },
  { name: 'kilogramme', abbreviation: 'kg', code: 'kg', dimension: 'MASS' },
  { name: 'millilitre', abbreviation: 'ml', code: 'ml', dimension: 'VOLUME' },
  { name: 'pièce', abbreviation: '', code: 'piece', dimension: 'COUNT' },
  { name: 'pincée', abbreviation: '', code: 'pinch', dimension: 'COUNT' },
]

const renderSheet = async (props: { error?: string; onCreate?: (values: NewIngredientValues) => void; } = {}) => {
  const onCreate = props.onCreate ?? vi.fn<(values: NewIngredientValues) => void>()

  await render(<NewIngredientSheet aisles={aisles} error={props.error} name="Tomates cerises " onCreate={onCreate} onDismiss={vi.fn<() => void>()} units={units} visible />)

  return { onCreate }
}

describe(NewIngredientSheet, () => {
  it('should start from the typed name in the grocery aisle, with each measure and its units', async () => {
    expect.assertions(4)

    await renderSheet()

    expect(screen.getByDisplayValue('Tomates cerises')).toBeOnTheScreen()
    expect(screen.getByText('Épicerie')).toBeOnTheScreen()
    expect(screen.getByText('pièce, pincée')).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Créer' })).toBeDisabled()
  })

  it('should create with the aisle, the measures and the default unit chosen', async () => {
    expect.assertions(1)

    const { onCreate } = await renderSheet()

    await fireEvent.press(screen.getByText('Épicerie'))
    await fireEvent.press(screen.getByText('Fruits et légumes'))
    await fireEvent.press(screen.getByText('Au poids'))
    await fireEvent.press(screen.getByText('À la pièce'))
    await fireEvent.press(screen.getByText('Unité par défaut'))
    await fireEvent.press(screen.getByText('pincée'))
    await fireEvent.press(screen.getByText('Créer'))

    expect(onCreate).toHaveBeenCalledExactlyOnceWith({ name: 'Tomates cerises', aisleCode: 'produce', measures: ['MASS', 'COUNT'], unitCode: 'pinch' })
  })

  it('should offer only the units of the measures checked', async () => {
    expect.assertions(2)

    await renderSheet()
    await fireEvent.press(screen.getByText('Au volume'))
    await fireEvent.press(screen.getByText('Unité par défaut'))

    expect(screen.getByText('ml')).toBeOnTheScreen()
    expect(screen.queryByText('kg')).not.toBeOnTheScreen()
  })

  it('should show why the last creation failed', async () => {
    expect.assertions(1)

    await renderSheet({ error: 'Création impossible. Vérifiez la connexion et réessayez.' })

    expect(screen.getByText('Création impossible. Vérifiez la connexion et réessayez.')).toBeOnTheScreen()
  })
})
