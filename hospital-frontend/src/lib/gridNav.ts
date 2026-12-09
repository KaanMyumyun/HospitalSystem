export type Cell = { r: number; c: number }

const steps: Record<string, [number, number]> = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
}

export function isGridKey(key: string) {
  return key in steps || key === 'Home' || key === 'End'
}

export function nextCell(open: readonly (readonly boolean[])[], from: Cell, key: string): Cell | null {
  const row = open[from.r] ?? []
  if (key === 'Home' || key === 'End') {
    const order = row.map((_, index) => (key === 'Home' ? index : row.length - 1 - index))
    const c = order.find((index) => row[index])
    return c === undefined || c === from.c ? null : { r: from.r, c }
  }
  const step = steps[key]
  if (!step) return null
  let { r, c } = from
  for (;;) {
    r += step[0]
    c += step[1]
    if (r < 0 || r >= open.length || c < 0 || c >= (open[r]?.length ?? 0)) return null
    if (open[r]?.[c]) return { r, c }
  }
}

export function firstOpenCell(open: readonly (readonly boolean[])[]): Cell | null {
  for (let r = 0; r < open.length; r++) {
    const c = open[r]?.findIndex(Boolean) ?? -1
    if (c >= 0) return { r, c }
  }
  return null
}
