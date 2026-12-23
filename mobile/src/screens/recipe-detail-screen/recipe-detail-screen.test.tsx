import { useKeepAwake } from 'expo-keep-awake'
import { describe, expect, it, vi } from 'vitest'

import { fireEvent, render, screen } from '@/test-utilities'

import { RecipeDetailScreen } from './recipe-detail-screen'

import type { CookingProgress } from './recipe-detail-screen'

vi.mock(import('expo-keep-awake'), () => {
  return { useKeepAwake: vi.fn<typeof useKeepAwake>() }
})

const recipe = {
  cookingTime: 12,
  difficulty: 2,
  ingredients: [
    { name: 'Farine', quantity: 250, unit: 'g' },
    { name: 'Beurre', quantity: 125, unit: 'g' },
  ],
  preparationTime: 20,
  servings: 12,
  steps: [{ instruction: 'Préchauffer le four.' }, { instruction: 'Enfourner.' }],
  title: 'Cookies',
}

describe(RecipeDetailScreen, () => {
  it('should render the key figures', async () => {
    expect.assertions(3)

    await render(<RecipeDetailScreen {...recipe} />)

    expect(screen.getByText('32 min')).toBeOnTheScreen()
    expect(screen.getByText('Facile')).toBeOnTheScreen()
    // The servings, among the figures and in the Stepper of the ingredients.
    expect(screen.getAllByText('12')).toHaveLength(2)
  })

  it('should render the ingredients and steps', async () => {
    expect.assertions(3)

    await render(<RecipeDetailScreen {...recipe} />)

    expect(screen.getByText('2 ingrédients')).toBeOnTheScreen()
    expect(screen.getByText('Farine')).toBeOnTheScreen()
    expect(screen.getByText('Préchauffer le four.')).toBeOnTheScreen()
  })

  it('should tell on scroll whether the photo is still behind the status bar', async () => {
    expect.assertions(1)

    const onPhotoScroll = vi.fn<(isBehindStatusBar: boolean) => void>()

    await render(<RecipeDetailScreen {...recipe} onPhotoScroll={onPhotoScroll} />)
    await fireEvent.scroll(screen.getByText('Farine'), { nativeEvent: { contentOffset: { x: 0, y: 299 } } })
    await fireEvent.scroll(screen.getByText('Farine'), { nativeEvent: { contentOffset: { x: 0, y: 300 } } })

    expect(onPhotoScroll.mock.calls).toStrictEqual([[true], [false]])
  })

  it('should start cooking from the footer', async () => {
    expect.assertions(1)

    const onStartCooking = vi.fn<() => void>()

    await render(<RecipeDetailScreen {...recipe} onStartCooking={onStartCooking} />)
    await fireEvent.press(screen.getByText('Commencer la recette'))

    expect(onStartCooking).toHaveBeenCalledExactlyOnceWith()
  })

  it('should delete the recipe once confirmed', async () => {
    expect.assertions(2)

    const onDelete = vi.fn<() => void>()

    await render(<RecipeDetailScreen {...recipe} onDelete={onDelete} />)
    await fireEvent.press(screen.getByLabelText('Actions sur la recette'))
    await fireEvent.press(screen.getByText('Supprimer la recette'))

    expect(onDelete).not.toHaveBeenCalled()

    await fireEvent.press(screen.getByText('Supprimer'))

    expect(onDelete).toHaveBeenCalledExactlyOnceWith()
  })

  it('should check off ingredients and steps while cooking, screen kept awake', async () => {
    expect.assertions(3)

    const onProgressChange = vi.fn<(progress: CookingProgress) => void>()

    await render(
      <RecipeDetailScreen
        {...recipe}
        mode="cooking"
        onProgressChange={onProgressChange}
        progress={{ ingredients: [0], steps: [] }}
      />,
    )
    await fireEvent.press(screen.getByText('Enfourner.'))

    expect(screen.getByText('1 / 2 prêts')).toBeOnTheScreen()
    expect(useKeepAwake).toHaveBeenCalledExactlyOnceWith()
    expect(onProgressChange).toHaveBeenCalledWith({ ingredients: [0], steps: [1] })
  })

  it('should ask before leaving cooking with checked steps', async () => {
    expect.assertions(2)

    const onExitCooking = vi.fn<() => void>()

    await render(
      <RecipeDetailScreen
        {...recipe}
        mode="cooking"
        onExitCooking={onExitCooking}
        progress={{ ingredients: [], steps: [0] }}
      />,
    )
    await fireEvent.press(screen.getByLabelText('Retour'))

    expect(onExitCooking).not.toHaveBeenCalled()

    await fireEvent.press(screen.getByText('Quitter'))

    expect(onExitCooking).toHaveBeenCalledExactlyOnceWith()
  })

  it('should start the recipe over once the restart is confirmed', async () => {
    expect.assertions(2)

    const onRestart = vi.fn<() => void>()

    await render(
      <RecipeDetailScreen {...recipe} onRestart={onRestart} progress={{ ingredients: [1], steps: [0, 1] }} />,
    )
    await fireEvent.press(screen.getByText('Recommencer'))

    expect(screen.getByText('Les 2 étapes cochées seront décochées. Cette action est définitive.')).toBeOnTheScreen()

    await fireEvent.press(screen.getAllByText('Recommencer')[1])

    expect(onRestart).toHaveBeenCalledExactlyOnceWith()
  })
})
