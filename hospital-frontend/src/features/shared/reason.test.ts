import { describe, expect, it } from 'vitest'
import { emptyReason, reasonText } from './reason'

const options = ['Patient asked', 'Doctor unavailable']

describe('reasonText', () => {
  it('gives nothing until a reason is picked', () => {
    expect(reasonText(emptyReason, options)).toBe('')
    expect(reasonText({ choice: '', other: '' }, options)).toBe('')
  })

  it('gives the picked reason, or the typed one for Other', () => {
    expect(reasonText({ choice: '1', other: '' }, options)).toBe('Doctor unavailable')
    expect(reasonText({ choice: 'other', other: '  Flooded clinic  ' }, options)).toBe('Flooded clinic')
    expect(reasonText({ choice: 'other', other: '   ' }, options)).toBe('')
    expect(reasonText({ choice: '9', other: '' }, options)).toBe('')
  })
})
