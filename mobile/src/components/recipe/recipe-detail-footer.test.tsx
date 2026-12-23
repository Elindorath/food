import { describe, expect, it, vi } from 'vitest'

import { fireEvent, render, screen } from '@/test-utilities'

import { RecipeDetailFooter } from './recipe-detail-footer'

describe(RecipeDetailFooter, () => {
  it('should start cooking when no step is checked', async () => {
    expect.assertions(1)

    const onStartCooking = vi.fn<() => void>()

    await render(<RecipeDetailFooter checkedStepCount={0} isCooking={false} onStartCooking={onStartCooking} stepCount={4} />)
    await fireEvent.press(screen.getByText('Commencer la recette'))

    expect(onStartCooking).toHaveBeenCalledExactlyOnceWith()
  })

  it('should offer to plan the recipe before cooking starts', async () => {
    expect.assertions(1)

    const onPlan = vi.fn<() => void>()

    await render(<RecipeDetailFooter checkedStepCount={0} isCooking={false} onPlan={onPlan} stepCount={4} />)
    await fireEvent.press(screen.getByText('Planifier'))

    expect(onPlan).toHaveBeenCalledExactlyOnceWith()
  })

  it('should say when the recipe is planned, and offer to move it', async () => {
    expect.assertions(2)

    const onPlan = vi.fn<() => void>()

    await render(
      <RecipeDetailFooter
        checkedStepCount={0}
        isCooking={false}
        onPlan={onPlan}
        planned={{ date: Temporal.PlainDate.from('2026-11-13'), meal: 'dinner' }}
        stepCount={4}
      />,
    )
    await fireEvent.press(screen.getByText('Replanifier'))

    expect(screen.getByText('Prévue vendredi 13 novembre, soir')).toBeOnTheScreen()
    expect(onPlan).toHaveBeenCalledExactlyOnceWith()
  })

  it('should offer to resume or restart once steps are checked', async () => {
    expect.assertions(2)

    const onRestart = vi.fn<() => void>()

    await render(<RecipeDetailFooter checkedStepCount={2} isCooking={false} onRestart={onRestart} stepCount={4} />)
    await fireEvent.press(screen.getByText('Recommencer'))

    expect(screen.getByText('Reprendre · 2 / 4')).toBeOnTheScreen()
    expect(onRestart).toHaveBeenCalledExactlyOnceWith()
  })

  it('should show the progress while cooking', async () => {
    expect.assertions(2)

    const onFinish = vi.fn<() => void>()

    await render(<RecipeDetailFooter checkedStepCount={2} onFinish={onFinish} stepCount={4} isCooking />)
    await fireEvent.press(screen.getByText('Terminer'))

    expect(screen.getByText('2 / 4 étapes')).toBeOnTheScreen()
    expect(onFinish).toHaveBeenCalledExactlyOnceWith()
  })
})
