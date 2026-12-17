export {
  sql,
  eq,
  and,
  or,
  ilike,
  like,
  not,
  inArray,
  asc,
  desc,
  lt,
  gt,
  lte,
  gte,
} from 'drizzle-orm'

export type DbClient = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0]

/**
 * Runs a Drizzle callback inside a transaction on drivers that support interactive `BEGIN`
 * transactions, and executes sequentially on Cloudflare D1 where `BEGIN` is unsupported.
 */
export async function runTransaction<T>(fn: (tx: DbClient) => Promise<T>): Promise<T> {
  const isWorkers = (globalThis as { navigator?: { userAgent?: string } }).navigator?.userAgent === 'Cloudflare-Workers'
  if (isWorkers) {
    return await fn(db)
  }
  return await db.transaction(async (tx) => await fn(tx))
}
