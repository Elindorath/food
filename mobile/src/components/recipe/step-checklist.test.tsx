import { describe, expect, it, vi } from 'vitest'

import { fireEvent, render, screen } from '@/test-utilities'

import { StepChecklist } from './step-checklist'

describe(StepChecklist, () => {
  it('should show the duration under a step and toggle it by position', async () => {
    expect.assertions(2)

    const onToggle = vi.fn<(index: number) => void>()

    await render(
      <StepChecklist
        checked={[]}
        onToggle={onToggle}
        steps={[{ duration: 10, instruction: 'Préchauffer le four.' }, { instruction: 'Enfourner.' }]}
      />,
    )
    await fireEvent.press(screen.getByText('Enfourner.'))

    expect(screen.getByText('10 min')).toBeOnTheScreen()
    expect(onToggle).toHaveBeenCalledWith(1)
  })
})
