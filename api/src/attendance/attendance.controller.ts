import { Controller, Get, HttpCode, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Caller, Roles } from '../auth/auth.decorators';
import { Ctx } from '../common/context';
import { PageQuery } from '../common/paging';
import { ApiDoc } from '../openapi/api-doc.decorator';
import { pageExample } from '../openapi/examples';
import { AttendanceQuery } from './attendance.dto';
import {
  CHECK_IN_EXAMPLE,
  CHECKED_IN_EXAMPLE,
  CHECKED_OUT_EXAMPLE,
  MISSING_CHECK_OUT_EXAMPLE,
} from './attendance.examples';
import { AttendanceService } from './attendance.service';

@ApiTags('Attendance')
@Controller('api/v1/attendance')
export class AttendanceController {
  constructor(private readonly attendance: AttendanceService) {}

  @Post('check-in')
  @ApiDoc({
    summary: 'Check in for today',
    description:
      'Once a day, on any day of the week, with or without a shift. Orders that wait for someone move to a salesperson who may take them; the answer lists those, and counts the orders that still wait.',
    success: { status: 201, example: CHECK_IN_EXAMPLE },
    errors: [
      { status: 409, code: 'ALREADY_CHECKED_IN' },
      { status: 409, code: 'ON_LEAVE' },
    ],
  })
  checkIn(@Caller() ctx: Ctx) {
    return this.attendance.checkIn(ctx);
  }

  @Post('check-out')
  @HttpCode(200)
  @ApiDoc({
    summary: 'Check out for today',
    description: 'From then on the person does not count as at work, and gets no more orders today.',
    success: { status: 200, example: CHECKED_OUT_EXAMPLE },
    errors: [
      { status: 409, code: 'NOT_CHECKED_IN' },
      { status: 409, code: 'ALREADY_CHECKED_OUT' },
    ],
  })
  checkOut(@Caller() ctx: Ctx) {
    return this.attendance.checkOut(ctx);
  }

  @Get()
  @ApiDoc({
    summary: 'List the attendance of one day',
    description:
      'In the order people arrived. Salespeople and staff see only their own; the manager and the owner see everyone. A person with no check-out today is at work now. Sort by check_in_at.',
    success: { status: 200, example: pageExample(CHECKED_IN_EXAMPLE) },
    errors: [{ status: 422, code: 'VALIDATION_FAILED', fields: [{ field: 'date', code: 'INVALID' }] }],
  })
  list(@Caller() ctx: Ctx, @Query() query: AttendanceQuery) {
    return this.attendance.list(ctx, query);
  }

  @Get('missing-check-outs')
  @Roles('manager', 'owner')
  @ApiDoc({
    summary: 'List past days without a check-out, newest first',
    description: 'Today is not listed, because it is still open. Sort by check_in_at.',
    success: { status: 200, example: pageExample(MISSING_CHECK_OUT_EXAMPLE) },
    errors: [{ status: 422, code: 'VALIDATION_FAILED', fields: [{ field: 'sort', code: 'NOT_ALLOWED' }] }],
  })
  missingCheckOuts(@Query() query: PageQuery) {
    return this.attendance.missingCheckOuts(query);
  }
}
