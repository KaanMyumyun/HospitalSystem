export type ReasonValue = { choice: string | null; other: string }

export const emptyReason: ReasonValue = { choice: null, other: '' }

export function reasonText(value: ReasonValue, options: readonly string[]) {
  if (value.choice === null || value.choice === '') return ''
  if (value.choice === 'other') return value.other.trim()
  const index = Number(value.choice)
  return Number.isInteger(index) ? (options[index] ?? '') : ''
}
