import { describe, expect, it, vi } from 'vitest'

import { fireEvent, render, screen } from '@/test-utilities'

import { StepInputRow } from './step-input-row'

describe(StepInputRow, () => {
  it('should move the step through its accessibility actions', async () => {
    expect.assertions(2)

    const onMove = vi.fn<(offset: -1 | 1) => void>()

    await render(
      <StepInputRow
        duration=""
        instruction="Mélanger."
        onDurationChange={vi.fn<(duration: string) => void>()}
        onInstructionChange={vi.fn<(instruction: string) => void>()}
        onMove={onMove}
        position={2}
        stepCount={2}
      />,
    )

    const handle = screen.getByLabelText("Réordonner l'étape 2")

    expect(handle.props.accessibilityActions).toStrictEqual([{ name: 'moveUp', label: 'Monter' }])

    await fireEvent(handle, 'accessibilityAction', { nativeEvent: { actionName: 'moveUp' } })

    expect(onMove).toHaveBeenCalledWith(-1)
  })
})
