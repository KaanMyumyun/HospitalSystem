import { useEffect, useRef, useState } from 'react'

export function useInvalidFocus<T extends HTMLElement = HTMLElement>() {
  const rootRef = useRef<T>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (attempt === 0) return
    rootRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
  }, [attempt])

  const focusInvalid = () => setAttempt((count) => count + 1)
  return [rootRef, focusInvalid] as const
}
