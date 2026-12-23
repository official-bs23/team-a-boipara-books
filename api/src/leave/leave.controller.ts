import { Body, Controller, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Caller, Roles } from '../auth/auth.decorators';
import { Ctx } from '../common/context';
import { ParseIdPipe } from '../common/validators';
import { ApiDoc } from '../openapi/api-doc.decorator';
import { pageExample } from '../openapi/examples';
import { CreateLeaveDto, DecideLeaveDto, LeaveQuery } from './leave.dto';
import {
  APPROVAL_EXAMPLE,
  CANCELLED_LEAVE_EXAMPLE,
  CREATE_LEAVE_EXAMPLE,
  LEAVE_EXAMPLE,
  REFUSED_LEAVE_EXAMPLE,
} from './leave.examples';
import { LeaveService } from './leave.service';

const NOTE_EXAMPLE = { note: 'Book fair week' };
const WHO_DECIDES = 'The manager decides for salespeople and staff, the owner for everyone. Nobody decides their own.';

@ApiTags('Leave')
@Controller('api/v1/leave-requests')
export class LeaveController {
  constructor(private readonly leave: LeaveService) {}

  @Get()
  @ApiDoc({
    summary: 'List leave requests, newest first',
    description:
      'Salespeople and staff see only their own; the manager and the owner see everyone. Sort by created_at or start_on.',
    success: { status: 200, example: pageExample(LEAVE_EXAMPLE) },
    errors: [{ status: 422, code: 'VALIDATION_FAILED', fields: [{ field: 'status', code: 'NOT_ALLOWED' }] }],
  })
  list(@Caller() ctx: Ctx, @Query() query: LeaveQuery) {
    return this.leave.list(ctx, query);
  }

  @Post()
  @Roles('manager', 'salesperson', 'staff')
  @ApiDoc({
    summary: 'Ask for leave',
    description:
      'Counts working days only, Sunday to Thursday, and tells the manager, or the owner when the manager asks. The owner does not ask for leave.',
    request: { type: CreateLeaveDto, example: CREATE_LEAVE_EXAMPLE },
    success: { status: 201, example: LEAVE_EXAMPLE },
    errors: [
      { status: 409, code: 'LEAVE_OVERLAP' },
      { status: 422, code: 'VALIDATION_FAILED', fields: [{ field: 'end_on', code: 'CROSSES_YEAR' }] },
      {
        status: 422,
        code: 'LEAVE_EXCEEDS_BALANCE',
        fields: [{ field: 'end_on', code: 'LEAVE_EXCEEDS_BALANCE' }],
      },
    ],
  })
  request(@Caller() ctx: Ctx, @Body() body: CreateLeaveDto) {
    return this.leave.request(ctx, body);
  }

  @Get(':id')
  @ApiDoc({
    summary: 'Read one leave request',
    description: "A colleague's request answers 404 to salespeople and staff.",
    success: { status: 200, example: LEAVE_EXAMPLE },
    errors: [{ status: 404, code: 'NOT_FOUND' }],
  })
  get(@Caller() ctx: Ctx, @Param('id', ParseIdPipe) id: string) {
    return this.leave.get(ctx, id);
  }

  @Post(':id/approve')
  @HttpCode(200)
  @Roles('manager', 'owner')
  @ApiDoc({
    summary: 'Approve a leave request',
    description: `${WHO_DECIDES} In one step it removes the shifts on those days, moves the open orders of a salesperson to colleagues at work and tells the person who asked.`,
    request: { type: DecideLeaveDto, example: {} },
    success: { status: 200, example: APPROVAL_EXAMPLE },
    errors: [
      { status: 403, code: 'SELF_APPROVAL' },
      { status: 404, code: 'NOT_FOUND' },
      { status: 409, code: 'LEAVE_DECIDED' },
      { status: 409, code: 'LEAVE_ENDED' },
      { status: 422, code: 'LEAVE_EXCEEDS_BALANCE' },
    ],
  })
  approve(@Caller() ctx: Ctx, @Param('id', ParseIdPipe) id: string, @Body() body: DecideLeaveDto) {
    return this.leave.approve(ctx, id, body);
  }

  @Post(':id/refuse')
  @HttpCode(200)
  @Roles('manager', 'owner')
  @ApiDoc({
    summary: 'Refuse a leave request',
    description: `${WHO_DECIDES} The days stay in the balance, and the person who asked is told.`,
    request: { type: DecideLeaveDto, example: NOTE_EXAMPLE },
    success: { status: 200, example: REFUSED_LEAVE_EXAMPLE },
    errors: [
      { status: 403, code: 'SELF_APPROVAL' },
      { status: 404, code: 'NOT_FOUND' },
      { status: 409, code: 'LEAVE_DECIDED' },
      { status: 422, code: 'VALIDATION_FAILED', fields: [{ field: 'note', code: 'TOO_LONG' }] },
    ],
  })
  refuse(@Caller() ctx: Ctx, @Param('id', ParseIdPipe) id: string, @Body() body: DecideLeaveDto) {
    return this.leave.refuse(ctx, id, body);
  }

  @Post(':id/cancel')
  @HttpCode(200)
  @ApiDoc({
    summary: 'Cancel a leave request',
    description:
      'For the person who asked and for whoever may decide it: pending leave, or approved leave up to and including its last day. The working days before today count as taken and the rest return to the balance. Removed shifts and moved orders do not come back. The other side is told.',
    success: { status: 200, example: CANCELLED_LEAVE_EXAMPLE },
    errors: [
      { status: 404, code: 'NOT_FOUND' },
      { status: 409, code: 'LEAVE_DECIDED' },
      { status: 409, code: 'LEAVE_ENDED' },
    ],
  })
  cancel(@Caller() ctx: Ctx, @Param('id', ParseIdPipe) id: string) {
    return this.leave.cancel(ctx, id);
  }
}
