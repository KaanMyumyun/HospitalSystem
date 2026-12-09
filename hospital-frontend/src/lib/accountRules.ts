export type UsernameProblem = 'required' | 'invalid'

export function usernameProblem(name: string): UsernameProblem | null {
  const trimmed = name.trim()
  if (!trimmed) return 'required'
  return /^[A-Za-z][A-Za-z0-9_.-]{2,39}$/.test(trimmed) ? null : 'invalid'
}

export function passwordProblem(password: string) {
  return password.length < 8 ? 'short' : null
}
