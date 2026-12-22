import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Caller } from '../auth/auth.decorators';
import { Ctx } from '../common/context';
import { ApiDoc } from '../openapi/api-doc.decorator';
import { RosterQuery } from './roster.dto';
import { ROSTER_WEEK_EXAMPLE } from './roster.examples';
import { RosterService } from './roster.service';

@ApiTags('Roster')
@Controller('api/v1')
export class RosterController {
  constructor(private readonly roster: RosterService) {}

  @Get('roster')
  @ApiDoc({
    summary: 'Read the roster of one week',
    description:
      'Sunday to Saturday, in the order the shifts start. Salespeople and staff see only their own shifts; the manager and the owner see everyone.',
    success: { status: 200, example: ROSTER_WEEK_EXAMPLE },
    errors: [{ status: 422, code: 'VALIDATION_FAILED', fields: [{ field: 'week', code: 'NOT_A_SUNDAY' }] }],
  })
  week(@Caller() ctx: Ctx, @Query() query: RosterQuery) {
    return this.roster.week(ctx, query.week);
  }
}
