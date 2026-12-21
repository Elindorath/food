import { describe, expect, it, vi } from 'vitest'

import { fireEvent, instantAt, render, screen } from '@/test-utilities'

import { ShoppingListScreen } from './shopping-list-screen'

import type { ShoppingItem, StockLocation } from '@/components/shopping/shopping'
import type { ShoppingItemChange } from '@/components/shopping/shopping-item-sheet'


const until = Temporal.PlainDate.from('2026-11-15')
const units = [
  { name: 'grammes', abbreviation: 'g', code: 'g' },
  { name: 'pièce', abbreviation: '', code: 'piece' },
]

const tomatoes: ShoppingItem = {
  id: 'i1',
  name: 'Tomates',
  aisle: 'produce',
  checked: false,
  quantity: '6',
  unitCode: 'piece',
  usages: [{ date: Temporal.PlainDate.from('2026-11-11'), meal: 'lunch', quantity: '3', recipeTitle: 'Salade de tomates' }],
}
const butter: ShoppingItem = { id: 'i2', name: 'Beurre', aisle: 'dairy', checked: false, quantity: '125', unitCode: 'g', usages: [] }
const flour: ShoppingItem = { id: 'i3', name: 'Farine', aisle: 'grocery', checked: true, quantity: '250', unitCode: 'g', usages: [] }

describe(ShoppingListScreen, () => {
  it('should say until when the planned meals are counted', async () => {
    expect.assertions(2)

    await render(<ShoppingListScreen items={[butter, tomatoes]} units={units} until={until} />)

    expect(screen.getByText('Repas planifiés jusqu’au')).toBeOnTheScreen()
    expect(screen.getByText('dimanche 15')).toBeOnTheScreen()
  })

  it('should list the items to buy by aisle', async () => {
    expect.assertions(4)

    await render(<ShoppingListScreen items={[butter, tomatoes]} units={units} until={until} />)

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

  it('should add a known ingredient or create an item', async () => {
    expect.assertions(2)

    const onAddIngredient = vi.fn<(id: string) => void>()
    const onCreateItem = vi.fn<(name: string) => void>()

    await render(
      <ShoppingListScreen
        onAddIngredient={onAddIngredient}
        onCreateItem={onCreateItem}
        suggestions={[{ id: 'c1', name: 'Citron' }]}
        until={until}
      />,
    )
    await fireEvent.changeText(screen.getByLabelText('Ajouter un article'), 'cit')
    await fireEvent.press(screen.getByText('Citron'))
    await fireEvent.changeText(screen.getByLabelText('Ajouter un article'), 'cit')
    await fireEvent.press(screen.getByText('Créer « cit »'))

    expect(onAddIngredient).toHaveBeenCalledWith('c1')
    expect(onCreateItem).toHaveBeenCalledWith('cit')
  })

  it('should edit an item from its sheet', async () => {
    expect.assertions(4)

    const onChangeItem = vi.fn<(id: string, change: ShoppingItemChange) => void>()

    await render(<ShoppingListScreen items={[tomatoes]} onChangeItem={onChangeItem} units={units} until={until} />)
    await fireEvent(screen.getByRole('checkbox', { name: /Tomates/u }), 'longPress')
    await fireEvent.changeText(screen.getByLabelText('Quantité'), '8')
    await fireEvent.press(screen.getByLabelText('Rayon, Fruits et légumes'))
    await fireEvent.press(screen.getByText('Épicerie'))

    expect(screen.getByText('UTILISÉ DANS')).toBeOnTheScreen()
    expect(screen.getByText('Salade de tomates · mer. 11, midi')).toBeOnTheScreen()
    expect(onChangeItem).toHaveBeenCalledWith('i1', { quantity: '8' })
    expect(onChangeItem).toHaveBeenCalledWith('i1', { aisle: 'grocery' })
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

  it('should put the cart away, each item to its location', async () => {
    expect.assertions(2)

    const onPutAway = vi.fn<(locations: { [id: string]: StockLocation; }) => void>()

    await render(
      <ShoppingListScreen items={[tomatoes, flour, { ...butter, checked: true }]} onPutAway={onPutAway} units={units} until={until} />,
    )
    await fireEvent.press(screen.getByText('Ranger dans le stock'))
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
      <ShoppingListScreen items={[tomatoes]} onUnstock={onUnstock} stocked={[{ id: 's1', name: 'Huile d’olive' }, { id: 's2', name: 'Sel' }]} until={until} />,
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
