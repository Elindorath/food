import { i18n } from '@lingui/core'
import { describe, expect, it, vi } from 'vitest'

import { themeOptions } from '@/account/settings'
import { fireEvent, render, screen } from '@/test-utilities'

import { OptionScreen } from './option-screen'

import type { ThemePreference } from '@/account/settings'

describe(OptionScreen, () => {
  it('should mark the chosen option and report a new choice', async () => {
    expect.assertions(2)

    const onChange = vi.fn<(value: ThemePreference) => void>()

    await render(<OptionScreen onChange={onChange} options={themeOptions(i18n)} sectionTitle="Apparence" title="Thème" value="system" />)
    await fireEvent.press(screen.getByText('Sombre'))

    expect(screen.getByRole('button', { name: /Système/u, selected: true })).toBeOnTheScreen()
    expect(onChange).toHaveBeenCalledWith('dark')
  })
})
