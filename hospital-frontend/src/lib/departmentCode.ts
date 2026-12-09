type Named = { id: number; name: string }

const fillers = new Set(['AND', 'OF', 'THE', 'FOR', 'И', 'ПО', 'НА', 'ЗА'])
const vowels = /[AEIOUYАЪОУЕИЮЯ]/

function wordsOf(name: string) {
  const words = name
    .normalize('NFC')
    .toLocaleUpperCase()
    .split(/[^\p{L}]+/u)
    .filter(Boolean)
  const meaningful = words.filter((word) => !fillers.has(word))
  return meaningful.length > 0 ? meaningful : words
}

function candidates(name: string) {
  const words = wordsOf(name)
  const letters = words.join('')
  const first = words[0] ?? ''
  const second = words[1] ?? ''
  const list: string[] = []
  const add = (code: string) => {
    if (Array.from(code).length === 3) list.push(code)
  }
  add(Array.from(first).slice(0, 3).join(''))
  if (words.length >= 3) add(words.slice(0, 3).map((word) => Array.from(word)[0]).join(''))
  if (second) add(Array.from(first)[0] + Array.from(second).slice(0, 2).join(''))
  const head = Array.from(letters)[0] ?? ''
  const consonants = Array.from(letters.slice(head.length)).filter((letter) => !vowels.test(letter))
  if (consonants.length >= 2) add(head + consonants.slice(0, 2).join(''))
  const rest = Array.from(letters.slice(head.length))
  for (let i = 0; i < rest.length; i++) {
    for (let j = i + 1; j < rest.length; j++) add(head + rest[i] + rest[j])
  }
  const stem = Array.from(letters).slice(0, 2).join('').padEnd(2, 'X')
  for (let digit = 1; digit <= 9; digit++) add(`${stem}${digit}`)
  return list
}

export function departmentCodes(departments: readonly Named[]) {
  const codes = new Map<number, string>()
  const used = new Set<string>()
  for (const department of [...departments].sort((left, right) => left.id - right.id)) {
    const code = candidates(department.name).find((candidate) => !used.has(candidate)) ?? `D${department.id}`.slice(0, 3)
    used.add(code)
    codes.set(department.id, code)
  }
  return codes
}
