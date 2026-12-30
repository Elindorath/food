import { useEffect, useState } from 'react'

const DELAY_IN_MS = 300

/** `value`, once it stops changing. */
export const useDebounced = <Value>(value: Value) => {
  const [debounced, setDebounced] = useState(value)

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebounced(value)
    }, DELAY_IN_MS)

    return () => {
      clearTimeout(timer)
    }
  }, [value])

  return debounced
}
