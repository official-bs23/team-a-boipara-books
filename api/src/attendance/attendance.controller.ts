import { Controller, HttpCode, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Caller } from '../auth/auth.decorators';
import { Ctx } from '../common/context';
import { ApiDoc } from '../openapi/api-doc.decorator';
import { CHECK_IN_EXAMPLE, CHECKED_OUT_EXAMPLE } from './attendance.examples';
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
}
