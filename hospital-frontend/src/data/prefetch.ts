let timer: number | undefined

export function hoverPrefetch(run: () => void) {
  return {
    onHoverStart: () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(run, 150)
    },
    onHoverEnd: () => window.clearTimeout(timer),
  }
}
