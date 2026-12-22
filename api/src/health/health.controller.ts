import { Controller, Get, Inject } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { sql } from 'drizzle-orm';
import { Public } from '../auth/auth.decorators';
import { DATABASE, Db } from '../database/database';

/** Liveness and database check for container health checks; left out of the API documentation. */
@ApiExcludeController()
@Controller('api/v1/health')
export class HealthController {
  constructor(@Inject(DATABASE) private readonly db: Db) {}

  @Get()
  @Public()
  async check() {
    await this.db.execute(sql`select 1`);
    return { status: 'ok', database: 'up' };
  }
}
