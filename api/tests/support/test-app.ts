import 'reflect-metadata';
import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import TestAgent from 'supertest/lib/agent';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/app.setup';
import { FixedClock } from '../../src/common/clock';
import { createLogger } from '../../src/common/logging';
import { AppConfig } from '../../src/config/config';
import { DATABASE, Db, inTransaction, Tx } from '../../src/database/database';

/** Tuesday 22 December 2026, 11:00 in Dhaka: a working day. */
export const DEFAULT_NOW = '2026-12-22T11:00:00+06:00';

export const TEST_CONFIG: AppConfig = {
  port: 0,
  corsOrigins: ['http://localhost:5173'],
  databaseUrl: 'pglite',
  jwtSecret: 'test-only-secret-not-used-anywhere-else',
  accessTokenTtlSeconds: 900,
  refreshTokenTtlDays: 7,
  cookieSecure: false,
  logLevel: 'info',
};

export interface TestApp {
  app: INestApplication;
  http: TestAgent;
  db: Db;
  clock: FixedClock;
  logLines: string[];
  tokenFor(employeeId: string, expiresIn?: number): string;
  /** A provider from the app, such as `t.get(OwnershipService)`. */
  get<T>(type: abstract new (...args: never[]) => T): T;
  tx<T>(work: (tx: Tx) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

/** The whole app on an in-memory PostgreSQL (PGlite) with the real migrations and a clock the test controls. */
export async function createTestApp(now: string = DEFAULT_NOW): Promise<TestApp> {
  const clock = new FixedClock(now);
  const moduleRef = await Test.createTestingModule({ imports: [AppModule.register(TEST_CONFIG, clock)] }).compile();
  const app = moduleRef.createNestApplication({ bodyParser: false, logger: false });
  const logLines: string[] = [];
  configureApp(app, TEST_CONFIG, createLogger('info', { write: (line: string) => logLines.push(line) }));
  await app.init();
  const jwt = app.get(JwtService);
  const db = app.get<Db>(DATABASE);
  return {
    app,
    http: request(app.getHttpServer()),
    db,
    clock,
    logLines,
    tokenFor: (sub, expiresIn = 900) => jwt.sign({ sub }, { expiresIn }),
    get: (type) => app.get(type, { strict: false }),
    tx: (work) => inTransaction(db, work),
    close: () => app.close(),
  };
}
