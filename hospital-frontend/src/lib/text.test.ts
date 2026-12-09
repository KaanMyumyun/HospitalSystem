import { describe, expect, it } from 'vitest'
import { fold, matchesAll } from './text'

describe('matchesAll', () => {
  it('ignores case, accents and word order', () => {
    expect(matchesAll('Élena Markova · Cardiology', 'cardio elena')).toBe(true)
    expect(matchesAll('Elena Markova', 'ivan')).toBe(false)
    expect(matchesAll('Anything', '  ')).toBe(true)
  })

  it('folds Cyrillic without losing letters', () => {
    expect(fold('Йордан')).toBe('иордан')
    expect(matchesAll('Йордан Петров', 'петров')).toBe(true)
  })
})
