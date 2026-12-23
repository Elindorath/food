import { describe, expect, it, vi } from 'vitest'

import { unitsIn } from '@/services/api/units-stub'
import { fireEvent, instantAt, render, screen } from '@/test-utilities'

import { ShoppingListScreen } from './shopping-list-screen'

import type { ShoppingItem } from '@/components/shopping/shopping'
import type { ShoppingItemChange } from '@/components/shopping/shopping-item-draft'
import type { StockLocation } from '@/components/stock/stock'

const until = Temporal.PlainDate.from('2026-11-15')
const units = [
  { name: 'grammes', abbreviation: 'g', code: 'g' },
  { name: 'pièce', abbreviation: '', code: 'piece' },
]

const aisles = [
  { label: 'Fruits et légumes', value: 'produce' },
  { label: 'Crèmerie', value: 'dairy' },
  { label: 'Épicerie', value: 'grocery' },
]

const tomatoes: ShoppingItem = {
  id: 'i1',
  ingredientId: 'tomato',
  name: 'Tomates',
  aisle: 'produce',
  checked: false,
  quantity: 6,
  unitCode: 'piece',
  usages: [{ mealPlanEntryId: 'm1', date: Temporal.PlainDate.from('2026-11-11'), meal: 'lunch', quantity: 3, recipeTitle: 'Salade de tomates' }],
}
const butter: ShoppingItem = {
  id: 'i2',
  ingredientId: 'butter',
  name: 'Beurre',
  added: { quantity: 125, unitCode: 'g' },
  aisle: 'dairy',
  checked: false,
  quantity: 125,
  unitCode: 'g',
  usages: [],
}
const flour: ShoppingItem = { id: 'i3', ingredientId: 'flour', name: 'Farine', added: {}, aisle: 'grocery', checked: true, usages: [] }

describe(ShoppingListScreen, () => {
  it('should say until when the planned meals are counted', async () => {
    expect.assertions(2)

    await render(<ShoppingListScreen items={[butter, tomatoes]} units={units} until={until} />)

    expect(screen.getByText('Repas planifiés jusqu’au')).toBeOnTheScreen()
    expect(screen.getByText('dimanche 15')).toBeOnTheScreen()
  })

  it('should list the items to buy by aisle', async () => {
    expect.assertions(4)

    await render(<ShoppingListScreen aisles={aisles} items={[butter, tomatoes]} units={units} until={until} />)

    expect(screen.getByText('Fruits et légumes')).toBeOnTheScreen()
    expect(screen.getByText('Pour : Salade de tomates')).toBeOnTheScreen()
    expect(screen.getByText('125 g')).toBeOnTheScreen()
    expect(screen.getByText('Ajouté à la main')).toBeOnTheScreen()
  })

  it('should check an item', async () => {
    expect.assertions(1)

    const onCheckItem = vi.fn<(id: string, isChecked: boolean) => void>()

    await render(<ShoppingListScreen items={[butter, tomatoes]} onCheckItem={onCheckItem} units={units} until={until} />)
    await fireEvent.press(screen.getByRole('checkbox', { name: /Tomates/u }))

    expect(onCheckItem).toHaveBeenCalledWith('i1', true)
  })

  it('should add a known ingredient or one created from the typed text', async () => {
    expect.assertions(2)

    const onAddIngredient = vi.fn<(id: string) => void>()
    const onCreateIngredient = vi.fn<(name: string) => void>()

    await render(
      <ShoppingListScreen
        onAddIngredient={onAddIngredient}
        onCreateIngredient={onCreateIngredient}
        suggestions={[{ id: 'c1', name: 'Citron' }]}
        until={until}
      />,
    )
    await fireEvent.changeText(screen.getByLabelText('Ajouter un article'), 'cit')
    await fireEvent.press(screen.getByText('Citron'))
    await fireEvent.changeText(screen.getByLabelText('Ajouter un article'), 'cit')
    await fireEvent.press(screen.getByText('Créer « cit »'))

    expect(onAddIngredient).toHaveBeenCalledExactlyOnceWith('c1')
    expect(onCreateIngredient).toHaveBeenCalledExactlyOnceWith('cit')
  })

  it('should list the meals of an item from its sheet, without a quantity to edit', async () => {
    expect.assertions(3)

    await render(<ShoppingListScreen items={[tomatoes]} units={units} until={until} />)
    await fireEvent(screen.getByRole('checkbox', { name: /Tomates/u }), 'longPress')

    expect(screen.getByText('UTILISÉ DANS')).toBeOnTheScreen()
    expect(screen.getByText('Salade de tomates · mer. 11, midi')).toBeOnTheScreen()
    expect(screen.queryByLabelText('Quantité')).toBeNull()
  })

  it('should list the recipes an item was added from, with their quantity and no date', async () => {
    expect.assertions(3)

    const recipeNeeds = [{ recipeId: 'r1', quantity: 2, recipeTitle: 'Ratatouille' }]

    await render(<ShoppingListScreen items={[{ ...tomatoes, recipeNeeds, usages: [] }]} units={units} until={until} />)
    await fireEvent(screen.getByRole('checkbox', { name: /Tomates/u }), 'longPress')

    expect(screen.getByText('Ratatouille')).toBeOnTheScreen()
    expect(screen.getByText('2')).toBeOnTheScreen()
    expect(screen.queryByLabelText('Quantité')).toBeNull()
  })

  it('should write the quantity of an item added by hand once it has a unit', async () => {
    expect.assertions(2)

    const onChangeItem = vi.fn<(id: string, change: ShoppingItemChange) => void>()

    await render(<ShoppingListScreen items={[flour]} onChangeItem={onChangeItem} units={units} until={until} />)
    await fireEvent(screen.getByRole('checkbox', { name: /Farine/u }), 'longPress')
    await fireEvent.changeText(screen.getByLabelText('Quantité'), '1,5')
    await fireEvent(screen.getByLabelText('Quantité'), 'blur')

    expect(onChangeItem).not.toHaveBeenCalled()

    await fireEvent.press(screen.getByText('Unité'))
    await fireEvent.press(screen.getByText('g'))

    expect(onChangeItem).toHaveBeenCalledExactlyOnceWith('i3', { quantity: 1.5, unitCode: 'g' })
  })

  it('should edit a quantity in the chosen unit system, and send nothing until it changes', async () => {
    expect.assertions(3)

    const onChangeItem = vi.fn<(id: string, change: ShoppingItemChange) => void>()

    await render(<ShoppingListScreen items={[butter]} onChangeItem={onChangeItem} units={unitsIn('imperial')} until={until} />)
    await fireEvent(screen.getByRole('checkbox', { name: /Beurre/u }), 'longPress')

    expect(screen.getByLabelText('Quantité')).toHaveDisplayValue('4,5')

    await fireEvent(screen.getByLabelText('Quantité'), 'blur')

    expect(onChangeItem).not.toHaveBeenCalled()

    await fireEvent.changeText(screen.getByLabelText('Quantité'), '8')
    await fireEvent(screen.getByLabelText('Quantité'), 'blur')

    expect(onChangeItem).toHaveBeenCalledExactlyOnceWith('i2', { quantity: 8, unitCode: 'oz' })
  })

  it('should clear the quantity of an item added by hand', async () => {
    expect.assertions(1)

    const onChangeItem = vi.fn<(id: string, change: ShoppingItemChange) => void>()

    await render(<ShoppingListScreen items={[butter]} onChangeItem={onChangeItem} units={units} until={until} />)
    await fireEvent(screen.getByRole('checkbox', { name: /Beurre/u }), 'longPress')
    await fireEvent.changeText(screen.getByLabelText('Quantité'), '')
    await fireEvent(screen.getByLabelText('Quantité'), 'blur')

    expect(onChangeItem).toHaveBeenCalledExactlyOnceWith('i2', { quantity: null, unitCode: null })
  })

  it('should show a change that could not be saved', async () => {
    expect.assertions(1)

    await render(<ShoppingListScreen changeError="La liste n'a pas pu être modifiée." items={[tomatoes]} until={until} />)

    expect(screen.getByText("La liste n'a pas pu être modifiée.")).toBeOnTheScreen()
  })

  it('should remove an item and offer to restore it', async () => {
    expect.assertions(4)

    const onRemoveItem = vi.fn<(id: string) => void>()
    const onRestoreItem = vi.fn<(item: ShoppingItem) => void>()

    await render(
      <ShoppingListScreen items={[tomatoes]} onRemoveItem={onRemoveItem} onRestoreItem={onRestoreItem} until={until} />,
    )
    await fireEvent(screen.getByRole('checkbox', { name: /Tomates/u }), 'longPress')
    await fireEvent.press(screen.getByText('Retirer de la liste'))

    expect(onRemoveItem).toHaveBeenCalledWith('i1')
    expect(screen.getByText('Retiré de la liste : Tomates')).toBeOnTheScreen()

    await fireEvent.press(screen.getByText('Annuler'))

    expect(onRestoreItem).toHaveBeenCalledWith(tomatoes)
    expect(screen.queryByText('Retiré de la liste : Tomates')).toBeNull()
  })

  it('should put the cart away, each item to the location of its aisle or the one chosen', async () => {
    expect.assertions(3)

    const onPutAway = vi.fn<(locations: { [id: string]: StockLocation; }) => void>()

    await render(
      <ShoppingListScreen
        aisleLocations={new Map([['dairy', 'fridge']])}
        items={[tomatoes, flour, { ...butter, checked: true }]}
        locations={[{ label: 'Frigo', value: 'fridge' }, { label: 'Congélateur', value: 'freezer' }, { label: 'Placard', value: 'pantry' }]}
        onPutAway={onPutAway}
        units={units}
        until={until}
      />,
    )
    await fireEvent.press(screen.getByText('Ranger dans le stock'))

    expect(screen.getByText('Placard')).toBeOnTheScreen()

    await fireEvent.press(screen.getByTestId(`location-${flour.id}`))
    await fireEvent.press(screen.getByText('Congélateur'))
    await fireEvent.press(screen.getByText('Ranger (2)'))

    expect(screen.getByText('Dans le panier')).toBeOnTheScreen()
    expect(onPutAway).toHaveBeenCalledWith({ [butter.id]: 'fridge', [flour.id]: 'freezer' })
  })

  it('should put a stocked ingredient back in the list', async () => {
    expect.assertions(2)

    const onUnstock = vi.fn<(id: string) => void>()

    await render(
      <ShoppingListScreen
        items={[tomatoes]}
        onUnstock={onUnstock}
        stocked={[{ id: 's1', name: 'Huile d’olive', aisle: 'grocery' }, { id: 's2', name: 'Sel', aisle: 'spices' }]}
        until={until}
      />,
    )
    await fireEvent.press(screen.getByText('Déjà en stock'))
    await fireEvent.press(screen.getByText('Sel'))

    expect(screen.getByText('Huile d’olive, sel')).toBeOnTheScreen()
    expect(onUnstock).toHaveBeenCalledWith('s2')
  })

  it('should invite to plan meals when the list is empty', async () => {
    expect.assertions(2)

    const onOpenPlanning = vi.fn<() => void>()

    await render(<ShoppingListScreen onOpenPlanning={onOpenPlanning} until={until} />)
    await fireEvent.press(screen.getByText('Ouvrir le planning'))

    expect(screen.getByText('Votre liste est vide')).toBeOnTheScreen()
    expect(onOpenPlanning).toHaveBeenCalledExactlyOnceWith()
  })

  it('should show a skeleton instead of the empty state while loading', async () => {
    expect.assertions(2)

    await render(<ShoppingListScreen until={until} isLoading />)

    expect(screen.getByLabelText('Chargement de la liste')).toBeOnTheScreen()
    expect(screen.queryByText('Votre liste est vide')).toBeNull()
  })

  it('should warn when offline', async () => {
    expect.assertions(1)

    await render(<ShoppingListScreen items={[tomatoes]} offlineSince={instantAt('2026-11-12T18:40')} until={until} />)

    expect(screen.getByText('Hors ligne · liste du 12 nov., 18:40')).toBeOnTheScreen()
  })

  it('should offer to retry when the list could not be loaded', async () => {
    expect.assertions(3)

    const onRetry = vi.fn<() => void>()

    await render(<ShoppingListScreen onRetry={onRetry} until={until} hasError />)
    await fireEvent.press(screen.getByText('Réessayer'))

    expect(screen.getByText('Impossible de charger la liste')).toBeOnTheScreen()
    expect(screen.queryByText('Ajouter un article')).toBeNull()
    expect(onRetry).toHaveBeenCalledExactlyOnceWith()
  })
})
