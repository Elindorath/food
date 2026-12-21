import { describe, expect, it, vi } from 'vitest'

import { fireEvent, render, screen } from '@/test-utilities'

import { RecipeRow } from './recipe-row'

describe(RecipeRow, () => {
  it('should render the total time, difficulty and rating', async () => {
    expect.assertions(3)

    await render(<RecipeRow cookingTime={130} difficulty={3} preparationTime={20} rating={4.2} title="Crêpes" />)

    expect(screen.getByText('2 h 30')).toBeOnTheScreen()
    expect(screen.getByText('Moyen')).toBeOnTheScreen()
    expect(screen.getByText('4,2')).toBeOnTheScreen()
  })

  it('should call onPress', async () => {
    expect.assertions(1)

    const onPress = vi.fn<() => void>()

    await render(<RecipeRow onPress={onPress} title="Crêpes" />)
    await fireEvent.press(screen.getByText('Crêpes'))

    expect(onPress).toHaveBeenCalledExactlyOnceWith()
  })
})
