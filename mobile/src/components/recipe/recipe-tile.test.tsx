import { describe, expect, it, vi } from 'vitest'

import { fireEvent, render, screen } from '@/test-utilities'

import { RecipeTile } from './recipe-tile'

describe(RecipeTile, () => {
  it('should render the total time, difficulty and rating', async () => {
    expect.assertions(3)

    await render(
      <RecipeTile cookingTime={15} difficulty={2} preparationTime={10} rating={4.5} title="Crêpes" />,
    )

    expect(screen.getByText('25 min')).toBeOnTheScreen()
    expect(screen.getByText('Facile')).toBeOnTheScreen()
    expect(screen.getByText('4,5')).toBeOnTheScreen()
  })

  it('should call onPress', async () => {
    expect.assertions(1)

    const onPress = vi.fn<() => void>()

    await render(<RecipeTile onPress={onPress} title="Crêpes" />)
    await fireEvent.press(screen.getByText('Crêpes'))

    expect(onPress).toHaveBeenCalledExactlyOnceWith()
  })
})
