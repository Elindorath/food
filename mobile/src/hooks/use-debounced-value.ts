import { useEffect, useState } from 'react'

/** `value` once it has stayed the same for `delay` milliseconds. */
export const useDebouncedValue = <Value>(value: Value, delay: number) => {
  const [debounced, setDebounced] = useState(value)

  useEffect(() => {
    const timeout = setTimeout(() => {
      setDebounced(value)
    }, delay)

    return () => {
      clearTimeout(timeout)
    }
  }, [delay, value])

  return debounced
}
