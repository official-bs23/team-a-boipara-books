import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { configureApp } from './app.setup';
import { FixedClock, SystemClock } from './common/clock';
import { createLogger, PinoNestLogger } from './common/logging';
import { loadConfig } from './config/config';
import { DATABASE, Db } from './database/database';
import { seed } from './database/seed';

/**
 * The API with demo data in memory, for `make dev` and the browser tests: no database server and no .env.
 * Set DEMO_NOW to an ISO time to stop the clock there, so the browser tests see the same dates every run.
 */
async function bootstrap(): Promise<void> {
  const { DEMO_NOW, SEED_PASSWORD = 'demo-password-1' } = process.env;
  const config = loadConfig({
    LOG_LEVEL: 'warn',
    ...process.env,
    DATABASE_URL: 'pglite',
    JWT_SECRET: 'demo-server-only-not-a-real-secret',
  });
  const clock = DEMO_NOW ? new FixedClock(DEMO_NOW) : new SystemClock();
  const logger = createLogger(config.logLevel);
  const app = await NestFactory.create(AppModule.register(config, clock), {
    logger: new PinoNestLogger(logger),
    bodyParser: false,
  });
  configureApp(app, config, logger);
  await seed(app.get<Db>(DATABASE), SEED_PASSWORD, clock);
  await app.listen(config.port);
  process.stdout.write(`Demo API on http://localhost:${config.port}, docs at /api/docs\n`);
}

void bootstrap();
