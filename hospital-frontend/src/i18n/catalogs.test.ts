import { describe, expect, it } from 'vitest'
import { bg } from './bg'
import { en } from './en'

type Leaf = { path: string; english: unknown; bulgarian: unknown }

function leaves(english: unknown, bulgarian: unknown, path = 't'): Leaf[] {
  if (english && typeof english === 'object' && !Array.isArray(english)) {
    const keys = new Set([...Object.keys(english), ...Object.keys((bulgarian as object | undefined) ?? {})])
    return [...keys].flatMap((key) =>
      leaves((english as Record<string, unknown>)[key], (bulgarian as Record<string, unknown> | undefined)?.[key], `${path}.${key}`),
    )
  }
  return [{ path, english, bulgarian }]
}

const all = leaves(en, bg)

describe('the catalogs', () => {
  it('have the same keys, and each Bulgarian entry has the same kind as the English one', () => {
    const mismatched = all.filter(({ english, bulgarian }) => typeof english !== typeof bulgarian).map(({ path }) => path)
    expect(mismatched).toEqual([])
  })

  it('leave no Bulgarian text empty', () => {
    const empty = all.filter(({ bulgarian }) => typeof bulgarian === 'string' && !bulgarian.trim()).map(({ path }) => path)
    expect(empty).toEqual([])
  })

  it('leave no English behind in the Bulgarian catalog', () => {
    const latinOnly = all
      .filter(({ bulgarian }) => typeof bulgarian === 'string' && /[A-Za-z]{2,}/.test(bulgarian) && !/[а-яА-Я]/.test(bulgarian))
      .map(({ path, bulgarian }) => `${path}: ${String(bulgarian)}`)
    expect(latinOnly).toEqual([])
  })

  it('use the right plural form for one and for many', () => {
    expect(en.affected.confirm(1)).toBe('Cancel 1 booking and save')
    expect(en.affected.confirm(3)).toBe('Cancel 3 bookings and save')
    expect(bg.affected.confirm(1)).toBe('Отмени 1 час и запази')
    expect(bg.affected.confirm(3)).toBe('Отмени 3 часа и запази')
    expect(en.booking.age(1)).toBe('1 year')
    expect(bg.booking.age(41)).toBe('41 години')
  })
})
