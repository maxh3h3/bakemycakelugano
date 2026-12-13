/**
 * Postgres error code (e.g. '23505' unique violation) from an error thrown by a
 * query. Drizzle wraps the driver error, so look at the cause too.
 */
export function pgErrorCode(error: unknown): string | undefined {
  let e: any = error;
  for (let i = 0; e && i < 3; i++, e = e.cause) {
    if (typeof e.code === 'string') return e.code;
  }
  return undefined;
}

export const isUniqueViolation = (error: unknown) => pgErrorCode(error) === '23505';
