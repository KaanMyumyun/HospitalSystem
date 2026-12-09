export function fold(text: string) {
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLocaleLowerCase()
}

export function matchesAll(haystack: string, needle: string) {
  const words = fold(needle).split(/\s+/).filter(Boolean)
  if (words.length === 0) return true
  const target = fold(haystack)
  return words.every((word) => target.includes(word))
}
