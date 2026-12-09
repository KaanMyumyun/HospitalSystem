import { useEffect, useState } from 'react'

export function useDelay(ms: number, active = true) {
  const [passed, setPassed] = useState(false)
  const [wasActive, setWasActive] = useState(active)
  if (wasActive !== active) {
    setWasActive(active)
    if (!active) setPassed(false)
  }
  useEffect(() => {
    if (!active) return
    const timer = window.setTimeout(() => setPassed(true), ms)
    return () => window.clearTimeout(timer)
  }, [ms, active])
  return active && passed
}
