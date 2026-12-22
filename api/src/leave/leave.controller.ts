import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Caller, Roles } from '../auth/auth.decorators';
import { Ctx } from '../common/context';
import { ParseIdPipe } from '../common/validators';
import { ApiDoc } from '../openapi/api-doc.decorator';
import { CreateLeaveDto } from './leave.dto';
import { CREATE_LEAVE_EXAMPLE, LEAVE_EXAMPLE } from './leave.examples';
import { LeaveService } from './leave.service';

@ApiTags('Leave')
@Controller('api/v1/leave-requests')
export class LeaveController {
  constructor(private readonly leave: LeaveService) {}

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
}
