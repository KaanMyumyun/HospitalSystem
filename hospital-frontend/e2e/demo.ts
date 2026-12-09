import { admin, apiOrigin } from './settings.ts'
import { withDatabase } from './sql.ts'

const accounts = [
  { name: 'DemoReception', role: 'DemoFrontDesk' },
  { name: 'DemoAdmin', role: 'DemoAdmin' },
]

async function post(path: string, headers: Record<string, string>, body: unknown, token?: string) {
  return fetch(`${apiOrigin}/api${path}`, {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body),
  })
}

export async function ensureDemoAccounts(headers: Record<string, string>) {
  const signIn = await post('/auth/login', headers, admin)
  const { token } = (await signIn.json()) as { token: string }
  for (const account of accounts) {
    await post('/users', headers, { name: account.name, password: 'unused-demo-password' }, token)
  }
  await withDatabase(async (client) => {
    for (const account of accounts) {
      await client.query(`UPDATE "Users" SET "Role" = $1, "SecurityStamp" = gen_random_uuid()::text WHERE "Name" = $2 AND "Role" <> $1`, [
        account.role,
        account.name,
      ])
    }
  })
}
