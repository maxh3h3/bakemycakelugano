import postgres from 'postgres';
import { drizzle } from 'drizzle-orm/postgres-js';
import * as tables from './schema';
import * as relations from './relations';

/**
 * Server-only database client (Railway Postgres).
 * One pool per server process; in dev the module reloads, so keep it on globalThis.
 */
const schema = { ...tables, ...relations };

function connect() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not set');
  const client = postgres(url, {
    max: Number(process.env.DATABASE_POOL_MAX ?? 10),
    idle_timeout: 30,
    connect_timeout: 10,
    // Timestamps come back as "+00", which lib/db/types.ts turns into "+00:00".
    connection: { TimeZone: 'UTC' },
    // Railway's private network has no TLS; its public proxy does.
    ssl: /\.railway\.internal|localhost|127\.0\.0\.1/.test(url) ? false : 'require',
  });
  return drizzle(client, { schema });
}

type Db = ReturnType<typeof connect>;
const g = globalThis as unknown as { __bmcDb?: Db };

export const db: Db = new Proxy({} as Db, {
  get(_target, prop) {
    g.__bmcDb ??= connect();
    return Reflect.get(g.__bmcDb, prop);
  },
});

export * from './schema';

export type * from './rows';
export type * from './json-types';

/** The db itself or a transaction handle: helpers that take one work in both. */
export type Executor = Db | Parameters<Parameters<Db['transaction']>[0]>[0];
