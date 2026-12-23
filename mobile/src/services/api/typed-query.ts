const TYPED_CACHE_MS = 300_000

/** Options of a query that follows what the user types: dropped soon after its use, never kept on the device. */
export const typedQuery = { gcTime: TYPED_CACHE_MS, meta: { isTyped: true } }
