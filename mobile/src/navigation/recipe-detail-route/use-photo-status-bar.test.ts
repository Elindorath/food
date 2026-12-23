import { act } from '@testing-library/react-native'
import { describe, expect, it, vi } from 'vitest'

import { renderHook } from '@/test-utilities'

import { usePhotoStatusBar } from './use-photo-status-bar'

describe(usePhotoStatusBar, () => {
  it('should be light from the time the photo shows until it is scrolled past', async () => {
    expect.assertions(4)

    const setOptions = vi.fn<(options: object) => void>()
    const { result } = await renderHook(() => {
      return usePhotoStatusBar({ setOptions }, 'https://api.test/photos/1')
    })

    expect(setOptions).toHaveBeenLastCalledWith({ statusBarStyle: 'dark' })

    await act(() => {
      result.current.onPhotoLoad()
    })

    expect(setOptions).toHaveBeenLastCalledWith({ statusBarStyle: 'light' })

    await act(() => {
      result.current.onPhotoScroll(false)
    })

    expect(setOptions).toHaveBeenLastCalledWith({ statusBarStyle: 'dark' })

    await act(() => {
      result.current.onPhotoScroll(true)
    })

    expect(setOptions).toHaveBeenLastCalledWith({ statusBarStyle: 'light' })
  })

  it('should be that of the theme again once the photo is removed', async () => {
    expect.assertions(2)

    const setOptions = vi.fn<(options: object) => void>()
    const withPhoto: { photoUrl: string | undefined; } = { photoUrl: 'https://api.test/photos/1' }
    const { rerender, result } = await renderHook(({ photoUrl }: { photoUrl: string | undefined; }) => {
      return usePhotoStatusBar({ setOptions }, photoUrl)
    }, { initialProps: withPhoto })

    await act(() => {
      result.current.onPhotoLoad()
    })

    expect(setOptions).toHaveBeenLastCalledWith({ statusBarStyle: 'light' })

    await rerender({ photoUrl: undefined })

    expect(setOptions).toHaveBeenLastCalledWith({ statusBarStyle: 'dark' })
  })
})
