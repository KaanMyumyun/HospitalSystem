const alphabet = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'

export function generatePassword(groups = 3, groupLength = 4) {
  const values = new Uint32Array(groups * groupLength)
  crypto.getRandomValues(values)
  const characters = Array.from(values, (value) => alphabet[value % alphabet.length])
  return Array.from({ length: groups }, (_, index) =>
    characters.slice(index * groupLength, (index + 1) * groupLength).join(''),
  ).join('-')
}
