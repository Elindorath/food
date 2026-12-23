import { describe, expect, it } from 'vitest'

import { DEFAULT_SETTINGS } from '@/account/settings'
import { storeSettings } from '@/account/stored-settings'
import { fireEvent, screen, waitFor, within } from '@/test-utilities'

import { InventoryRoute } from './inventory-route'
import { closeItemSheet, renderRoute, stubApi } from './inventory-stub'

describe(InventoryRoute, () => {
  it('should show and edit a batch in the chosen unit system, and send nothing while it is unchanged', async () => {
    expect.assertions(4)

    storeSettings({ ...DEFAULT_SETTINGS, unitSystem: 'imperial' })

    const writes = stubApi()

    await renderRoute()

    await expect(screen.findByText('9')).resolves.toBeOnTheScreen()

    await fireEvent.press(screen.getByText('Beurre'))

    expect(screen.getByLabelText('Quantité')).toHaveDisplayValue('9')

    await closeItemSheet()

    expect(writes).toStrictEqual([])

    await fireEvent.press(screen.getByText('Beurre'))
    await fireEvent.changeText(screen.getByLabelText('Quantité'), '8')
    await closeItemSheet()

    await waitFor(() => {
      expect(writes).toMatchObject([{ body: { quantity: 8, unitCode: 'oz' }, method: 'PATCH' }])
    })
  })

  it('should bring back the exact quantity of a removed batch, not the one converted to show', async () => {
    expect.assertions(1)

    storeSettings({ ...DEFAULT_SETTINGS, unitSystem: 'imperial' })

    const writes = stubApi()

    await renderRoute()
    await fireEvent.press(await screen.findByText('Beurre'))
    await fireEvent.press(screen.getByText('Retirer du stock'))
    await closeItemSheet()
    await fireEvent.press(within(screen.getByTestId('removed-toast')).getByText('Annuler'))

    await waitFor(() => {
      expect(writes).toMatchObject([{ method: 'DELETE' }, { body: { quantity: 250, unitCode: 'g' }, method: 'POST' }])
    })
  })

  it('should propose the unit of the chosen system for a new item', async () => {
    expect.assertions(1)

    storeSettings({ ...DEFAULT_SETTINGS, unitSystem: 'imperial' })

    const writes = stubApi({ items: [] })

    await renderRoute()
    await fireEvent.changeText(await screen.findByLabelText('Ajouter au stock'), 'crè')
    await fireEvent.press(await screen.findByText('Crème fraîche'))
    await fireEvent.changeText(screen.getByLabelText('Quantité'), '7')
    await fireEvent.press(screen.getByText('Ajouter'))

    expect(writes).toMatchObject([{ body: { quantity: 7, unitCode: 'fl-oz' }, method: 'POST' }])
  })
})
