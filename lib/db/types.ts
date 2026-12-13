import { customType } from 'drizzle-orm/pg-core';

/**
 * timestamptz as a string in the format PostgREST (Supabase) returned:
 * "2026-12-13T12:00:00.123456+00:00". Postgres sends "2026-12-13 12:00:00.123456+00"
 * (the connection runs in UTC, see lib/db/index.ts), so swap the space for a T
 * and complete the offset. Values already in ISO form (nested JSON) pass through.
 */
export function toIsoTimestamp(value: string): string {
  const s = value.includes(' ') ? value.replace(' ', 'T') : value;
  return /[+-]\d\d$/.test(s) ? `${s}:00` : s;
}

export const timestamptz = customType<{ data: string; driverData: string }>({
  dataType() {
    return 'timestamp with time zone';
  },
  fromDriver(value) {
    return value == null ? value : toIsoTimestamp(String(value));
  },
});
