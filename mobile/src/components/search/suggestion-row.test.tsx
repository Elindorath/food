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
})
