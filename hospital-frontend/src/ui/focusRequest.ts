let pending = false

export function requestHeadingFocus() {
  pending = true
}

export function takeHeadingFocus() {
  const value = pending
  pending = false
  return value
}
