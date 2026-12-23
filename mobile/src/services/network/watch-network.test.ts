import { onlineManager } from '@tanstack/react-query'
import { addNetworkStateListener, getNetworkStateAsync } from 'expo-network'
import { describe, expect, it, vi } from 'vitest'

import { watchNetwork } from './watch-network'

vi.mock(import('expo-network'), () => {
  return {
    addNetworkStateListener: vi.fn<typeof addNetworkStateListener>(() => {
      return { remove: vi.fn<() => void>() }
    }),
    getNetworkStateAsync: vi.fn<typeof getNetworkStateAsync>(async () => {
      return { isConnected: true }
    }),
  }
})

describe(watchNetwork, () => {
  it('should start offline when the device has no network', async () => {
    expect.hasAssertions()

    vi.mocked(getNetworkStateAsync).mockResolvedValueOnce({ isConnected: false })

    watchNetwork()

    await vi.waitFor(() => {
      expect(onlineManager.isOnline()).toBe(false)
    })
  })

  it('should follow the network of the device, a state it does not know being online', () => {
    expect.assertions(3)

    watchNetwork()

    const onChange = vi.mocked(addNetworkStateListener).mock.lastCall?.[0]

    onChange?.({ isConnected: false })

    expect(onlineManager.isOnline()).toBe(false)

    onChange?.({})

    expect(onlineManager.isOnline()).toBe(true)

    onChange?.({ isConnected: true })

    expect(onlineManager.isOnline()).toBe(true)
  })
})
