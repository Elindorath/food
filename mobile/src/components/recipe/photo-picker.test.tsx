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

  it('should remove the picked photo', async () => {
    expect.assertions(1)

    const onRemove = vi.fn<() => void>()

    await render(<PhotoPicker imageUrl="https://example.com/cookies.jpg" onRemove={onRemove} />)
    await fireEvent.press(screen.getByLabelText('Retirer la photo'))

    expect(onRemove).toHaveBeenCalledExactlyOnceWith()
  })
})
