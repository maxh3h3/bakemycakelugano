import type { Config } from 'drizzle-kit';

// Railway Postgres. Schema changes: edit lib/db/schema.ts, then
// `npx drizzle-kit generate` writes the SQL into lib/db/migrations for review.
export default {
  schema: './lib/db/schema.ts',
  out: './lib/db/migrations',
  dialect: 'postgresql',
  dbCredentials: {
    url: process.env.DATABASE_URL!,
  },
} satisfies Config;
