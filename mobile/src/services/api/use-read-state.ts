import { useIsOnline } from '../network/use-is-online'

import type { UseQueryResult } from '@tanstack/react-query'

type Read = Pick<UseQueryResult, 'data' | 'dataUpdatedAt' | 'isError' | 'isPending'>

/** What a screen shows of a read; offline, the data of the cache with its date, or an error without any. */
const readStateOf = (read: Read, isOnline: boolean) => {
  if (isOnline) {
    return { hasError: read.isError, isLoading: read.isPending, offlineSince: undefined }
  }

  return read.data === undefined
    ? { hasError: true, isLoading: false, offlineSince: undefined }
    : { hasError: false, isLoading: false, offlineSince: Temporal.Instant.fromEpochMilliseconds(read.dataUpdatedAt) }
}

const useReadState = (read: Read) => {
  return readStateOf(read, useIsOnline())
}

export { readStateOf, useReadState }
