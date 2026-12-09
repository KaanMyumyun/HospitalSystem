import pg from 'pg'
import { databaseConnection } from './database.ts'

function clientConfig(connection: string): pg.ClientConfig {
  const settings = new Map(
    connection
      .split(';')
      .filter((setting) => setting.includes('='))
      .map((setting) => {
        const separator = setting.indexOf('=')
        return [setting.slice(0, separator).trim().toLowerCase(), setting.slice(separator + 1).trim()]
      }),
  )
  const first = (...keys: string[]) => keys.map((key) => settings.get(key)).find((value) => value !== undefined)
  return {
    host: first('host', 'server'),
    port: Number(first('port') ?? 5432),
    user: first('username', 'user id', 'userid', 'user name', 'user'),
    password: first('password', 'pwd'),
    database: first('database', 'db'),
  }
}

export async function withDatabase<T>(work: (client: pg.Client) => Promise<T>) {
  const client = new pg.Client(clientConfig(databaseConnection()))
  await client.connect()
  try {
    return await work(client)
  } finally {
    await client.end()
  }
}
