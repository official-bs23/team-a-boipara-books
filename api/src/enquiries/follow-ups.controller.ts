import { Body, Controller, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Caller, Roles } from '../auth/auth.decorators';
import { Ctx } from '../common/context';
import { PageQuery } from '../common/paging';
import { ParseIdPipe } from '../common/validators';
import { ApiDoc } from '../openapi/api-doc.decorator';
import { pageExample } from '../openapi/examples';
import { CompleteFollowUpDto, FollowUpQuery } from './follow-ups.dto';
import {
  COMPLETE_FOLLOW_UP_EXAMPLE,
  COMPLETE_FOLLOW_UP_RESULT_EXAMPLE,
  FOLLOW_UP_EXAMPLE,
  LATE_FOLLOW_UP_EXAMPLE,
} from './follow-ups.examples';
import { FollowUpsService } from './follow-ups.service';

@ApiTags('Follow-ups')
@Controller('api/v1/follow-ups')
@Roles('salesperson', 'manager', 'owner')
export class FollowUpsController {
  constructor(private readonly followUps: FollowUpsService) {}

  @Get()
  @ApiDoc({
    summary: 'List pending follow-ups, oldest first (own records only for salespeople)',
    success: { status: 200, example: pageExample(FOLLOW_UP_EXAMPLE) },
    errors: [{ status: 422, code: 'VALIDATION_FAILED', fields: [{ field: 'sort', code: 'NOT_ALLOWED' }] }],
  })
  list(@Caller() ctx: Ctx, @Query() query: FollowUpQuery) {
    return this.followUps.list(ctx, query);
  }

  @Get('late')
  @Roles('manager', 'owner')
  @ApiDoc({
    summary: 'List pending follow-ups two or more working days late, oldest first',
    success: { status: 200, example: pageExample(LATE_FOLLOW_UP_EXAMPLE) },
    errors: [{ status: 422, code: 'VALIDATION_FAILED', fields: [{ field: 'sort', code: 'NOT_ALLOWED' }] }],
  })
  late(@Query() query: PageQuery) {
    return this.followUps.late(query);
  }

  @Post(':id/complete')
  @HttpCode(200)
  @ApiDoc({
    summary: 'Complete a pending follow-up and create the next one in the same transaction',
    request: { type: CompleteFollowUpDto, example: COMPLETE_FOLLOW_UP_EXAMPLE },
    success: { status: 200, example: COMPLETE_FOLLOW_UP_RESULT_EXAMPLE },
    errors: [
      { status: 404, code: 'NOT_FOUND' },
      { status: 409, code: 'FOLLOW_UP_CLOSED' },
      { status: 422, code: 'VALIDATION_FAILED', fields: [{ field: 'next_follow_up_on', code: 'NOT_A_WORKING_DAY' }] },
    ],
  })
  complete(@Caller() ctx: Ctx, @Param('id', ParseIdPipe) id: string, @Body() body: CompleteFollowUpDto) {
    return this.followUps.complete(ctx, id, body);
  }
}
