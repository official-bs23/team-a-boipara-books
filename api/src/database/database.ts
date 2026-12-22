import { PGlite } from '@electric-sql/pglite';
import { btree_gist } from '@electric-sql/pglite/contrib/btree_gist';
import { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';
import { drizzle as drizzleNodePg } from 'drizzle-orm/node-postgres';
import { migrate as migrateNodePg } from 'drizzle-orm/node-postgres/migrator';
import { drizzle as drizzlePglite } from 'drizzle-orm/pglite';
import { migrate as migratePglite } from 'drizzle-orm/pglite/migrator';
import { join } from 'node:path';
import { Pool } from 'pg';
import * as schema from './schema';

export type Schema = typeof schema;
export type Db = PgDatabase<PgQueryResultHKT, Schema>;
/** An open transaction. A method that takes one joins it and never opens its own. */
export type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];

/** Injects the database: `@Inject(DATABASE) private readonly db: Db`. */
export const DATABASE = Symbol('DATABASE');

export const MIGRATIONS_FOLDER = join(__dirname, '..', '..', 'drizzle');

export interface DbHandle {
  db: Db;
  migrate(): Promise<void>;
  close(): Promise<void>;
}

/** Opens PostgreSQL from a URL, or an in-process PGlite database when the URL is "pglite". */
export function openDatabase(url: string): DbHandle {
  if (url === 'pglite') {
    const client = new PGlite({ extensions: { btree_gist } });
    const db = drizzlePglite(client, { schema });
    return {
      db: db as unknown as Db,
      migrate: () => migratePglite(db, { migrationsFolder: MIGRATIONS_FOLDER }),
      close: () => client.close(),
    };
  }
  const pool = new Pool({ connectionString: url, max: 10 });
  const db = drizzleNodePg(pool, { schema });
  return {
    db: db as unknown as Db,
    migrate: () => migrateNodePg(db, { migrationsFolder: MIGRATIONS_FOLDER }),
    close: () => pool.end(),
  };
}

const DEADLOCK = '40P01';
const MAX_TRIES = 3;

function isDeadlock(error: unknown): boolean {
  const { code, cause } = (error ?? {}) as { code?: string; cause?: { code?: string } };
  return code === DEADLOCK || cause?.code === DEADLOCK;
}

/** Runs `work` in one transaction: all of it is saved, or none. Tries again if two requests blocked each other. */
export async function inTransaction<T>(db: Db, work: (tx: Tx) => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await db.transaction(work);
    } catch (error) {
      if (attempt >= MAX_TRIES || !isDeadlock(error)) throw error;
    }
  }
}
