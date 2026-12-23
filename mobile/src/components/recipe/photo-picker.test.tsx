import { describe, expect, it, vi } from 'vitest'

import { fireEvent, render, screen } from '@/test-utilities'

import { PhotoPicker } from './photo-picker'

describe(PhotoPicker, () => {
  it('should ask for a photo while empty', async () => {
    expect.assertions(1)

    const onPick = vi.fn<() => void>()

    await render(<PhotoPicker onPick={onPick} />)
    await fireEvent.press(screen.getByLabelText('Ajouter une photo'))

    expect(onPick).toHaveBeenCalledExactlyOnceWith()
  })

  it('should ask for another photo when the one shown is touched', async () => {
    expect.assertions(1)

    const onPick = vi.fn<() => void>()

    await render(<PhotoPicker imageUrl="https://example.com/cookies.jpg" onPick={onPick} />)
    await fireEvent.press(screen.getByLabelText('Remplacer la photo'))

    expect(onPick).toHaveBeenCalledExactlyOnceWith()
  })

  it('should show another photo after one that failed to load', async () => {
    expect.assertions(2)

    const { rerender } = await render(<PhotoPicker imageUrl="https://example.com/missing.jpg" />)

    await fireEvent(screen.getByLabelText('Photo de la recette'), 'error')

    expect(screen.getByLabelText('Photo de la recette')).not.toHaveProp('source')

    await rerender(<PhotoPicker imageUrl="https://example.com/cookies.jpg" />)

    expect(screen.getByLabelText('Photo de la recette')).toHaveProp('source', [{ uri: 'https://example.com/cookies.jpg' }])
  })

  it('should remove the picked photo', async () => {
    expect.assertions(1)

    const onRemove = vi.fn<() => void>()

    await render(<PhotoPicker imageUrl="https://example.com/cookies.jpg" onRemove={onRemove} />)
    await fireEvent.press(screen.getByLabelText('Retirer la photo'))

    expect(onRemove).toHaveBeenCalledExactlyOnceWith()
  })
})
