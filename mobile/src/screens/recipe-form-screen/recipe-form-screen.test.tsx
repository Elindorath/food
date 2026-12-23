import { describe, expect, it, vi } from 'vitest'

import { unitsIn } from '@/services/api/units-stub'
import { fireEvent, render, screen } from '@/test-utilities'

import { RecipeFormScreen } from './recipe-form-screen'

import type { RecipeFormData } from '@/components/recipe/recipe-form'

import type { RecipeFormScreenProps } from './recipe-form-screen'

const units = [
  { name: 'gramme', abbreviation: 'g', code: 'g' },
  { name: 'kilogramme', abbreviation: 'kg', code: 'kg' },
]

const dishTypes = [
  { code: 'STARTER', label: 'Entrée' },
  { code: 'MAIN', label: 'Plat' },
]

const fillRequiredFields = async () => {
  await fireEvent.changeText(screen.getByPlaceholderText('Ex. Cookies aux pépites de chocolat'), 'Cookies')
  await fireEvent.press(screen.getByText('2'))
  await fireEvent.press(screen.getByText('Plat'))
}

describe(RecipeFormScreen, () => {
  it('should flag the missing fields on submit', async () => {
    expect.assertions(4)

    const onSubmit = vi.fn<(formData: RecipeFormData) => void>()

    await render(<RecipeFormScreen dishTypes={dishTypes} onSubmit={onSubmit} />)
    await fireEvent.press(screen.getByText('Enregistrer'))

    expect(screen.getByText('Indiquez le nom de la recette.')).toBeOnTheScreen()
    expect(screen.getByText('Choisissez un type de plat.')).toBeOnTheScreen()
    expect(screen.getByText('3 champs à corriger')).toBeOnTheScreen()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('should submit the parsed values', async () => {
    expect.assertions(1)

    const onSubmit = vi.fn<(formData: RecipeFormData) => void>()

    await render(<RecipeFormScreen dishTypes={dishTypes} onSubmit={onSubmit} />)
    await fillRequiredFields()
    await fireEvent.press(screen.getByText('Enregistrer'))

    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({
      difficulty: 2,
      dishTypeCode: 'MAIN',
      ingredients: [],
      servings: 4,
      steps: [],
      title: 'Cookies',
    }))
  })

  it('should keep a single dish type selected', async () => {
    expect.assertions(2)

    await render(<RecipeFormScreen dishTypes={dishTypes} />)
    await fireEvent.press(screen.getByText('Entrée'))
    await fireEvent.press(screen.getByText('Plat'))

    expect(screen.getByRole('button', { name: 'Plat', selected: true })).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Entrée', selected: false })).toBeOnTheScreen()
  })

  it('should add a suggested ingredient with its default unit', async () => {
    expect.assertions(2)

    await render(
      <RecipeFormScreen ingredientOptions={[{ id: 'i1', name: 'Farine', defaultUnitCode: 'g' }]} units={units} />,
    )
    await fireEvent.changeText(screen.getByPlaceholderText('Ajouter un ingrédient'), 'Far')
    await fireEvent.press(screen.getByText('Farine'))

    expect(screen.getByLabelText('Quantité de Farine')).toBeOnTheScreen()
    expect(screen.getByText('g')).toBeOnTheScreen()
  })

  it('should pick the unit of an ingredient from the sheet', async () => {
    expect.assertions(1)

    await render(
      <RecipeFormScreen
        initialValues={
          {
            difficulty: 2,
            dishTypeCode: 'MAIN',
            ingredients: [{ ingredientId: 'flour', name: 'Farine', quantity: 250, unitCode: '' }],
            servings: 12,
            steps: [],
            title: 'Cookies',
          }
        }
        units={units}
      />,
    )
    await fireEvent.press(screen.getByText('Unité'))
    await fireEvent.press(screen.getByText('kg (kilogramme)'))

    expect(screen.getByText('kg')).toBeOnTheScreen()
  })

  it('should offer only the units the ingredient is measured in', async () => {
    expect.assertions(2)

    await render(
      <RecipeFormScreen
        initialValues={
          {
            difficulty: 2,
            dishTypeCode: 'MAIN',
            ingredients: [{ ingredientId: 'flour', name: 'Farine', quantity: 250, unitCode: '', unitCodes: ['g'] }],
            servings: 12,
            steps: [],
            title: 'Cookies',
          }
        }
        units={units}
      />,
    )
    await fireEvent.press(screen.getByText('Unité'))

    expect(screen.getByText('g (gramme)')).toBeOnTheScreen()
    expect(screen.queryByText('kg (kilogramme)')).toBeNull()
  })

  it('should propose the unit of the chosen system, and keep the lines of the recipe as written', async () => {
    expect.assertions(3)

    await render(
      <RecipeFormScreen
        ingredientOptions={[{ id: 'sugar', name: 'Sucre', defaultUnitCode: 'g', unitCodes: ['g', 'kg', 'oz', 'lb'] }]}
        initialValues={
          {
            difficulty: 2,
            dishTypeCode: 'MAIN',
            ingredients: [{ ingredientId: 'flour', name: 'Farine', quantity: 250, unitCode: 'g', unitCodes: ['g', 'kg', 'oz', 'lb'] }],
            servings: 12,
            steps: [],
            title: 'Cookies',
          }
        }
        units={unitsIn('imperial')}
      />,
    )
    await fireEvent.changeText(screen.getByPlaceholderText('Ajouter un ingrédient'), 'suc')
    await fireEvent.press(screen.getByText('Sucre'))

    expect(screen.getByText('g')).toBeOnTheScreen()
    expect(screen.getByDisplayValue('250')).toBeOnTheScreen()
    expect(screen.getByText('oz')).toBeOnTheScreen()
  })

  it('should confirm before discarding changes', async () => {
    expect.assertions(2)

    const onClose = vi.fn<() => void>()

    await render(<RecipeFormScreen dishTypes={dishTypes} onClose={onClose} />)
    await fillRequiredFields()
    await fireEvent.press(screen.getAllByLabelText('Fermer')[0])

    expect(onClose).not.toHaveBeenCalled()

    await fireEvent.press(screen.getByText('Abandonner'))

    expect(onClose).toHaveBeenCalledExactlyOnceWith()
  })

  it('should close right away when nothing changed', async () => {
    expect.assertions(1)

    const onClose = vi.fn<() => void>()

    await render(<RecipeFormScreen onClose={onClose} />)
    await fireEvent.press(screen.getAllByLabelText('Fermer')[0])

    expect(onClose).toHaveBeenCalledExactlyOnceWith()
  })

  it('should offer « Créer » only when asked to', async () => {
    expect.assertions(2)

    const { rerender } = await render(<RecipeFormScreen />)

    await fireEvent.changeText(screen.getByPlaceholderText('Ajouter un ingrédient'), 'Safran')

    expect(screen.queryByText('Créer « Safran »')).toBeNull()

    await rerender(<RecipeFormScreen onCreateIngredient={vi.fn<NonNullable<RecipeFormScreenProps['onCreateIngredient']>>()} />)
    await fireEvent.changeText(screen.getByPlaceholderText('Ajouter un ingrédient'), 'Safran')

    expect(screen.getByText('Créer « Safran »')).toBeOnTheScreen()
  })

  it('should offer a photo only with a way to pick one', async () => {
    expect.assertions(2)

    const { rerender } = await render(<RecipeFormScreen />)

    expect(screen.queryByText('Ajouter une photo')).toBeNull()

    await rerender(
      <RecipeFormScreen
        onPickPhoto={
          async () => {
            // Resolves with no photo
          }
        }
      />
    )

    expect(screen.getByText('Ajouter une photo')).toBeOnTheScreen()
  })

  it('should show the label alone of a unit without abbreviation, in its field and in the list', async () => {
    expect.assertions(1)

    await render(
      <RecipeFormScreen
        initialValues={
          {
            difficulty: 1,
            dishTypeCode: 'MAIN',
            ingredients: [{ ingredientId: 'i1', name: 'Œuf', quantity: 2, unitCode: 'piece' }],
            servings: 4,
            steps: [],
            title: 'Crêpes',
          }
        }
        units={[{ name: 'pièce', abbreviation: '', code: 'piece' }]}
      />,
    )

    expect(screen.getAllByText('pièce')).toHaveLength(2)
  })

  it('should show why the last submit failed', async () => {
    expect.assertions(2)

    await render(<RecipeFormScreen submitError="La recette n'a pas pu être enregistrée." />)

    expect(screen.getByText("La recette n'a pas pu être enregistrée.")).toBeOnTheScreen()
    expect(screen.queryByText('Voir')).toBeNull()
  })
})
