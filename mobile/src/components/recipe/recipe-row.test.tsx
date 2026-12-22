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

  it.for([
    { count: 0, text: 'Rien ne manque' },
    { count: 1, text: 'Il manque 1 ingrédient' },
    { count: 3, text: 'Il manque 3 ingrédients' },
  ])('should say $text for $count missing ingredients', async ({ count, text }) => {
    expect.assertions(1)

    await render(<RecipeRow missingIngredientCount={count} title="Crêpes" />)

    expect(screen.getByText(text)).toBeOnTheScreen()
  })

  it('should not mention missing ingredients outside a search by ingredients', async () => {
    expect.assertions(1)

    await render(<RecipeRow title="Crêpes" />)

    expect(screen.queryByText(/manque/u)).not.toBeOnTheScreen()
  })

  it('should call onPress', async () => {
    expect.assertions(1)

    const onPress = vi.fn<() => void>()

    await render(<RecipeRow onPress={onPress} title="Crêpes" />)
    await fireEvent.press(screen.getByText('Crêpes'))

    expect(onPress).toHaveBeenCalledExactlyOnceWith()
  })
})
