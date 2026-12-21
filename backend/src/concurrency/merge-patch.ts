import { isDeepStrictEqual } from 'node:util'

type Json = boolean | number | string | Json[] | { [key: string]: Json; } | null

// RFC 7396, except that `null` sets a member to `null`: the representation keeps every member.
const applyMergePatch = (target: Json | undefined, patch: Json): Json => {
  if (typeof patch !== 'object' || !patch || Array.isArray(patch)) {
    return patch
  }

  const result = (typeof target === 'object' && target && !Array.isArray(target)) ? { ...target } : {}

  for (const [name, value] of Object.entries(patch)) {
    result[name] = value === null ? null : applyMergePatch(result[name], value)
  }

  return result
}

// The patch changes nothing: a retry of an update whose response was lost.
const isAlreadyApplied = (current: Json, patch: Json) => {
  return isDeepStrictEqual(applyMergePatch(current, patch), current)
}

export { applyMergePatch, isAlreadyApplied }
export type { Json }
