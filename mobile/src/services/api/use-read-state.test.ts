import { QueryClient, QueryObserver, queryOptions } from '@tanstack/react-query'
import { describe, expect, it } from 'vitest'

import { instantAt } from '@/test-utilities'

import { readStateOf } from './use-read-state'

const readAt = instantAt('2026-11-11T18:40')
const neverReadOptions = queryOptions<string[]>({ enabled: false, queryKey: ['never-read'] })
const loadedOptions = queryOptions<string[]>({ enabled: false, initialData: [], initialDataUpdatedAt: readAt.epochMilliseconds, queryKey: ['loaded'] })

/** The read a screen gets with `options`. */
const readWith = (options: typeof loadedOptions | typeof neverReadOptions) => {
  const observer = new QueryObserver<string[]>(new QueryClient(), options)

  return observer.getCurrentResult()
}

const loaded = readWith(loadedOptions)
const neverRead = readWith(neverReadOptions)

describe(readStateOf, () => {
  it('should follow the read online', () => {
    expect.assertions(3)

    const failed = Object.assign(readWith(neverReadOptions), { isError: true, isPending: false })

    expect(readStateOf(loaded, true)).toStrictEqual({ hasError: false, isLoading: false, offlineSince: undefined })
    expect(readStateOf(neverRead, true)).toStrictEqual({ hasError: false, isLoading: true, offlineSince: undefined })
    expect(readStateOf(failed, true)).toStrictEqual({ hasError: true, isLoading: false, offlineSince: undefined })
  })

  it('should date the data shown offline, even when its last refresh failed', () => {
    expect.assertions(2)

    const { hasError, offlineSince } = readStateOf(Object.assign(readWith(loadedOptions), { isError: true }), false)

    expect(hasError).toBe(false)
    expect(offlineSince?.equals(readAt)).toBe(true)
  })

  it('should be an error offline without data, rather than load without end', () => {
    expect.assertions(1)

    expect(readStateOf(neverRead, false)).toStrictEqual({ hasError: true, isLoading: false, offlineSince: undefined })
  })
})
