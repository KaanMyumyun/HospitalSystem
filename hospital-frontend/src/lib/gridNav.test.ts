import { describe, expect, it } from 'vitest'
import { firstOpenCell, isGridKey, nextCell } from './gridNav'

const open = [
  [false, true, false],
  [false, false, false],
  [true, false, true],
]

describe('nextCell', () => {
  it('skips cells that cannot be used', () => {
    expect(nextCell(open, { r: 0, c: 1 }, 'ArrowDown')).toBeNull()
    expect(nextCell(open, { r: 2, c: 0 }, 'ArrowRight')).toEqual({ r: 2, c: 2 })
    expect(nextCell(open, { r: 2, c: 2 }, 'ArrowLeft')).toEqual({ r: 2, c: 0 })
  })

  it('stops at the edge', () => {
    expect(nextCell(open, { r: 0, c: 1 }, 'ArrowUp')).toBeNull()
    expect(nextCell(open, { r: 2, c: 2 }, 'ArrowRight')).toBeNull()
  })

  it('jumps to the first or last usable cell of the row', () => {
    expect(nextCell(open, { r: 2, c: 2 }, 'Home')).toEqual({ r: 2, c: 0 })
    expect(nextCell(open, { r: 2, c: 0 }, 'End')).toEqual({ r: 2, c: 2 })
    expect(nextCell(open, { r: 0, c: 1 }, 'Home')).toBeNull()
  })

  it('ignores other keys', () => {
    expect(nextCell(open, { r: 0, c: 1 }, 'a')).toBeNull()
    expect(isGridKey('ArrowLeft')).toBe(true)
    expect(isGridKey('Enter')).toBe(false)
  })
})

describe('firstOpenCell', () => {
  it('finds the first usable cell, row by row', () => {
    expect(firstOpenCell(open)).toEqual({ r: 0, c: 1 })
    expect(firstOpenCell([[false], [false]])).toBeNull()
  })
})
