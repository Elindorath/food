import { describe, expect, it, vi } from 'vitest'

import { fireEvent, instantAt, render, screen, within } from '@/test-utilities'
import { toSystemDate } from '@/utils/system-dates'

import { InventoryScreen } from './inventory-screen'

import type { StockItem, StockItemChange, StockItemDraft } from '@/components/stock/stock'


const today = Temporal.PlainDate.from('2026-11-09')
const units = [
  { name: 'grammes', abbreviation: 'g', code: 'g' },
  { name: 'centilitres', abbreviation: 'cl', code: 'cl' },
]

const locations = [
  { label: 'Frigo', value: 'fridge' },
  { label: 'Congélateur', value: 'freezer' },
  { label: 'Placard', value: 'pantry' },
]

const cream: StockItem = { id: 's1', ingredientId: 'i1', name: 'Crème fraîche', expiresOn: Temporal.PlainDate.from('2026-11-12'), isBasic: false, location: 'fridge', quantity: '20', unitCode: 'cl' }
const butter: StockItem = { id: 's2', ingredientId: 'i2', name: 'Beurre', expiresOn: Temporal.PlainDate.from('2026-12-02'), isBasic: false, location: 'fridge', quantity: '250', unitCode: 'g' }
const flour: StockItem = { id: 's3', ingredientId: 'i3', name: 'Farine', isBasic: false, location: 'pantry', quantity: '1' }
const salt: StockItem = { id: 'basic:i4', ingredientId: 'i4', name: 'Sel', isBasic: true }
const reminderOff = { daysBefore: 3, enabled: false, hour: 17 }

/** Dismisses the open item sheet, as a swipe or its close button does. */
const closeItemSheet = async () => {
  await fireEvent(screen.getByText('Retirer du stock'), 'dismiss')
}

describe(InventoryScreen, () => {
  it('should show the items expiring soon apart from their location', async () => {
    expect.assertions(2)

    await render(<InventoryScreen items={[cream, butter, flour]} locations={locations} today={today} units={units} />)

    expect(screen.getByText('À consommer bientôt')).toBeOnTheScreen()
    expect(screen.getByText('À consommer avant le 12 nov.')).toBeOnTheScreen()
  })

  it('should group the other items by location', async () => {
    expect.assertions(4)

    await render(<InventoryScreen items={[cream, butter, flour]} locations={locations} today={today} units={units} />)

    expect(screen.getByText('Frigo')).toBeOnTheScreen()
    expect(screen.getByText('Jusqu’au 2 déc.')).toBeOnTheScreen()
    expect(screen.getByText('Placard')).toBeOnTheScreen()
    expect(screen.getByText('cl')).toBeOnTheScreen()
  })

  it('should offer to cook with the stock', async () => {
    expect.assertions(1)

    const onCookWithStock = vi.fn<() => void>()

    await render(<InventoryScreen items={[cream, butter, flour]} locations={locations} onCookWithStock={onCookWithStock} today={today} units={units} />)
    await fireEvent.press(screen.getByText('Cuisiner avec ce que j’ai'))

    expect(onCookWithStock).toHaveBeenCalledExactlyOnceWith()
  })

  it('should open the sheet of the requested item, and call back', async () => {
    expect.assertions(2)

    const onOpenRequestedItem = vi.fn<() => void>()

    await render(<InventoryScreen items={[butter]} locations={locations} onOpenRequestedItem={onOpenRequestedItem} requestedItemId={butter.id} today={today} units={units} />)

    expect(screen.getByText('Retirer du stock')).toBeOnTheScreen()
    expect(onOpenRequestedItem).toHaveBeenCalledExactlyOnceWith()
  })

  it('should call back without a sheet when the requested item left the stock', async () => {
    expect.assertions(2)

    const onOpenRequestedItem = vi.fn<() => void>()

    await render(<InventoryScreen items={[butter]} locations={locations} onOpenRequestedItem={onOpenRequestedItem} requestedItemId={cream.id} today={today} units={units} />)

    expect(screen.queryByText('Retirer du stock')).toBeNull()
    expect(onOpenRequestedItem).toHaveBeenCalledExactlyOnceWith()
  })

  it('should show the calendar in the language of the app, without a region', async () => {
    expect.assertions(1)

    await render(<InventoryScreen items={[flour]} locations={locations} today={today} units={units} />)
    await fireEvent.press(screen.getByText('Farine'))
    await fireEvent.press(screen.getByText('Choisir une date'))

    expect(screen.getByTestId('date-picker')).toHaveProp('locale', 'fr')
  })

  it('should list the basics as chips', async () => {
    expect.assertions(3)

    const onRemoveItem = vi.fn<(id: string) => void>()

    await render(<InventoryScreen items={[salt]} locations={locations} onRemoveItem={onRemoveItem} today={today} />)
    await fireEvent.press(screen.getByLabelText('Retirer Sel'))

    expect(screen.getByText('Basiques')).toBeOnTheScreen()
    expect(onRemoveItem).toHaveBeenCalledWith('basic:i4')
    expect(screen.getByText('Sel retiré du stock')).toBeOnTheScreen()
  })

  it('should add a known ingredient at the location of its aisle', async () => {
    expect.assertions(3)

    const onAddItem = vi.fn<(item: StockItemDraft, ingredientId: string) => void>()

    await render(
      <InventoryScreen
        locations={locations}
        onAddItem={onAddItem}
        suggestions={[{ id: 'c1', name: 'Beurre demi-sel', location: 'fridge', unitCode: 'g' }]}
        today={today}
        units={units}
      />,
    )
    await fireEvent.changeText(screen.getByLabelText('Ajouter au stock'), 'beu')
    await fireEvent.press(screen.getByText('Beurre demi-sel'))

    expect(screen.getByText('Proposé d’après le rayon de l’ingrédient.')).toBeOnTheScreen()
    expect(screen.getByText('Frigo')).toBeOnTheScreen()

    await fireEvent.changeText(screen.getByLabelText('Quantité'), '250')
    await fireEvent.press(screen.getByText('Ajouter'))

    expect(onAddItem).toHaveBeenCalledWith(
      { name: 'Beurre demi-sel', isBasic: false, location: 'fridge', quantity: '250', unitCode: 'g' },
      'c1',
    )
  })

  it('should choose a date in the calendar from today, and send it once the sheet closes', async () => {
    expect.assertions(3)

    const onChangeItem = vi.fn<(id: string, change: StockItemChange) => void>()

    await render(<InventoryScreen items={[flour]} locations={locations} onChangeItem={onChangeItem} today={today} />)
    await fireEvent.press(screen.getByText('Farine'))
    await fireEvent.press(screen.getByText('Choisir une date'))

    expect(screen.getByTestId('date-picker').props.minimumDate).toStrictEqual(toSystemDate(today))

    await fireEvent(screen.getByTestId('date-picker'), 'valueChange', {}, toSystemDate(Temporal.PlainDateTime.from('2026-11-11T14:30')))

    expect(onChangeItem).not.toHaveBeenCalled()

    await closeItemSheet()

    expect(onChangeItem).toHaveBeenCalledExactlyOnceWith('s3', { expiresOn: Temporal.PlainDate.from('2026-11-11') })
  })

  it('should remove the date with « Sans date »', async () => {
    expect.assertions(1)

    const onChangeItem = vi.fn<(id: string, change: StockItemChange) => void>()

    await render(<InventoryScreen items={[butter]} locations={locations} onChangeItem={onChangeItem} today={today} />)
    await fireEvent.press(screen.getByText('Beurre'))
    await fireEvent.press(screen.getByText('mercredi 2 décembre'))
    await fireEvent.press(screen.getByText('Sans date'))
    await closeItemSheet()

    expect(onChangeItem).toHaveBeenCalledWith('s2', { expiresOn: undefined })
  })

  it('should remove an item and offer to restore it', async () => {
    expect.assertions(2)

    const onRemoveItem = vi.fn<(id: string) => void>()
    const onRestoreItem = vi.fn<(item: StockItem) => void>()

    await render(<InventoryScreen items={[butter]} locations={locations} onRemoveItem={onRemoveItem} onRestoreItem={onRestoreItem} today={today} />)
    await fireEvent.press(screen.getByText('Beurre'))
    await fireEvent.press(screen.getByText('Retirer du stock'))
    await closeItemSheet()
    await fireEvent.press(within(screen.getByTestId('removed-toast')).getByText('Annuler'))

    expect(onRemoveItem).toHaveBeenCalledWith('s2')
    expect(onRestoreItem).toHaveBeenCalledWith(butter)
  })

  it('should ask for reminders once an item is added with a date', async () => {
    expect.assertions(3)

    const onEnableReminders = vi.fn<() => void>()

    await render(
      <InventoryScreen
        onCreateIngredient={
          (name, start) => {
            start({ id: 'milk', name, unitCode: 'l' })
          }
        }
        onEnableReminders={onEnableReminders}
        reminder={{ daysBefore: 1, enabled: true, hour: 8 }}
        today={today}
        askReminders
      />,
    )
    await fireEvent.changeText(screen.getByLabelText('Ajouter au stock'), 'Lait')
    await fireEvent.press(screen.getByText('Créer « Lait »'))
    await fireEvent.press(screen.getByText('Choisir une date'))
    await fireEvent(screen.getByTestId('date-picker'), 'valueChange', {}, toSystemDate(Temporal.PlainDate.from('2026-11-11')))
    await fireEvent.press(screen.getByText('Ajouter'))

    expect(screen.getByText('Food peut vous prévenir 1 jour avant qu’un article arrive à sa date « À consommer avant », avec des recettes pour l’utiliser.')).toBeOnTheScreen()
    expect(screen.getByText('Un résumé par jour, à 08:00. Vous pourrez le désactiver dans les réglages.')).toBeOnTheScreen()

    await fireEvent.press(screen.getByText('Activer les rappels'))

    expect(onEnableReminders).toHaveBeenCalledExactlyOnceWith()
  })

  it('should tell the reminders are off under the date', async () => {
    expect.assertions(1)

    await render(<InventoryScreen items={[flour]} locations={locations} today={today} remindersDisabled />)
    await fireEvent.press(screen.getByText('Farine'))

    expect(screen.getByText('Rappels désactivés. Activez les notifications dans les réglages.')).toBeOnTheScreen()
  })

  it('should tell the reminders are turned off in the account under the date', async () => {
    expect.assertions(1)

    await render(<InventoryScreen items={[flour]} locations={locations} reminder={reminderOff} today={today} />)
    await fireEvent.press(screen.getByText('Farine'))

    expect(screen.getByText('Rappels désactivés dans votre compte.')).toBeOnTheScreen()
  })

  it('should open the shopping list from the empty stock', async () => {
    expect.assertions(2)

    const onOpenShoppingList = vi.fn<() => void>()

    await render(<InventoryScreen onOpenShoppingList={onOpenShoppingList} today={today} />)
    await fireEvent.press(screen.getByText('Ouvrir les courses'))

    expect(screen.getByText('Votre stock est vide')).toBeOnTheScreen()
    expect(onOpenShoppingList).toHaveBeenCalledExactlyOnceWith()
  })

  it('should stay read-only offline', async () => {
    expect.assertions(3)

    const onRemoveItem = vi.fn<(id: string) => void>()

    await render(<InventoryScreen items={[butter]} locations={locations} offlineSince={instantAt('2026-11-09T18:40')} onRemoveItem={onRemoveItem} today={today} />)
    await fireEvent.press(screen.getByText('Beurre'))

    expect(screen.getByText('Hors ligne · stock du 9 nov., 18:40')).toBeOnTheScreen()
    expect(screen.getByText('Indisponible hors ligne')).toBeOnTheScreen()
    expect(screen.queryByText('Retirer du stock')).toBeNull()
  })

  it('should make a batch a basic at once, without the changes made before', async () => {
    expect.assertions(1)

    const onChangeItem = vi.fn<(id: string, change: StockItemChange) => void>()

    await render(<InventoryScreen items={[butter]} locations={locations} onChangeItem={onChangeItem} today={today} />)
    await fireEvent.press(screen.getByText('Beurre'))
    await fireEvent.changeText(screen.getByLabelText('Quantité'), '125')
    await fireEvent(screen.getByRole('switch'), 'valueChange', true)
    await closeItemSheet()

    expect(onChangeItem).toHaveBeenCalledExactlyOnceWith('s2', { isBasic: true })
  })

  it('should not offer to create an ingredient without onCreateIngredient', async () => {
    expect.assertions(1)

    await render(<InventoryScreen today={today} />)
    await fireEvent.changeText(screen.getByLabelText('Ajouter au stock'), 'Lait')

    expect(screen.queryByText('Créer « Lait »')).toBeNull()
  })

  it('should show a refused change until it is dismissed', async () => {
    expect.assertions(2)

    const onDismissError = vi.fn<() => void>()

    await render(<InventoryScreen changeError="Le stock n'a pas pu être modifié." onDismissError={onDismissError} today={today} />)

    expect(screen.getByText("Le stock n'a pas pu être modifié.")).toBeOnTheScreen()

    await fireEvent(screen.getByText("Le stock n'a pas pu être modifié."), 'dismiss')

    expect(onDismissError).toHaveBeenCalledExactlyOnceWith()
  })

  it('should show the error with a retry', async () => {
    expect.assertions(2)

    const onRetry = vi.fn<() => void>()

    await render(<InventoryScreen onRetry={onRetry} hasError />)
    await fireEvent.press(screen.getByText('Réessayer'))

    expect(screen.getByText('Impossible de charger le stock')).toBeOnTheScreen()
    expect(onRetry).toHaveBeenCalledExactlyOnceWith()
  })

  it('should keep the add field while loading', async () => {
    expect.assertions(3)

    await render(<InventoryScreen isLoading />)

    expect(screen.getByLabelText('Ajouter au stock')).toBeOnTheScreen()
    expect(screen.getByLabelText('Chargement du stock')).toBeOnTheScreen()
    expect(screen.queryByText('Votre stock est vide')).toBeNull()
  })
})
