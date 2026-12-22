import { Body, Controller, Delete, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Caller, Roles } from '../auth/auth.decorators';
import { Ctx } from '../common/context';
import { ParseIdPipe } from '../common/validators';
import { ApiDoc } from '../openapi/api-doc.decorator';
import { CreateRosterEntryDto, RosterQuery } from './roster.dto';
import { CREATE_ROSTER_ENTRY_EXAMPLE, ROSTER_ENTRY_EXAMPLE, ROSTER_WEEK_EXAMPLE } from './roster.examples';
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

  @Post('roster-entries')
  @Roles('manager', 'owner')
  @ApiDoc({
    summary: 'Add a shift',
    description:
      'For an active employee, today or later, in the shop or at the book fair stall. A shift does not include its end time, so the next one can start then.',
    request: { type: CreateRosterEntryDto, example: CREATE_ROSTER_ENTRY_EXAMPLE },
    success: { status: 201, example: ROSTER_ENTRY_EXAMPLE },
    errors: [
      { status: 409, code: 'ROSTER_OVERLAP' },
      { status: 409, code: 'ON_LEAVE' },
      { status: 422, code: 'VALIDATION_FAILED', fields: [{ field: 'date', code: 'IN_THE_PAST' }] },
    ],
  })
  add(@Caller() ctx: Ctx, @Body() body: CreateRosterEntryDto) {
    return this.roster.add(ctx, body);
  }

  @Delete('roster-entries/:id')
  @HttpCode(204)
  @Roles('manager', 'owner')
  @ApiDoc({
    summary: 'Remove a shift',
    description: 'The removal is kept in the change history.',
    success: { status: 204, description: 'Removed' },
    errors: [{ status: 404, code: 'NOT_FOUND' }],
  })
  remove(@Caller() ctx: Ctx, @Param('id', ParseIdPipe) id: string): Promise<void> {
    return this.roster.remove(ctx, id);
  }
}
