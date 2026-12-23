import { describe, expect, it, vi } from 'vitest'

import { fireEvent, render, screen } from '@/test-utilities'

import { SuggestionRow } from './suggestion-row'

describe(SuggestionRow, () => {
  it('should call onPress and onRemove', async () => {
    expect.assertions(2)

    const onPress = vi.fn<() => void>()
    const onRemove = vi.fn<() => void>()

    await render(<SuggestionRow label="carbonara" onPress={onPress} onRemove={onRemove} />)
    await fireEvent.press(screen.getByText('carbonara'))
    await fireEvent.press(screen.getByLabelText('Effacer « carbonara »'))

    expect(onPress).toHaveBeenCalledExactlyOnceWith()
    expect(onRemove).toHaveBeenCalledExactlyOnceWith()
  })

  it('should show the highlighted part in bold', async () => {
    expect.assertions(1)

    await render(<SuggestionRow highlight={{ end: 7, start: 0 }} icon="shoppingBasket" label="Velouté de potimarron" />)

    expect(screen.getByText('Velouté')).toBeOnTheScreen()
  })
})
