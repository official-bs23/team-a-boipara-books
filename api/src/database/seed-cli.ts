import { SystemClock } from '../common/clock';
import { loadConfig } from '../config/config';
import { openDatabase } from './database';
import { seed } from './seed';

/** Loads invented demo data into an empty database. The password comes from SEED_PASSWORD. */
async function main(): Promise<void> {
  const password = process.env.SEED_PASSWORD;
  if (!password || password.length < 10) throw new Error('Set SEED_PASSWORD (at least 10 characters)');
  const handle = openDatabase(loadConfig().databaseUrl);
  try {
    const added = await seed(handle.db, password, new SystemClock());
    process.stdout.write(added ? 'Demo data added\n' : 'Demo data skipped: the database is not empty\n');
  } finally {
    await handle.close();
  }
}

main().catch((error: unknown) => {
  process.stderr.write(`Seed failed: ${error instanceof Error ? error.message : 'unknown error'}\n`);
  process.exit(1);
});
