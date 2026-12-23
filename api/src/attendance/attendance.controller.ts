import { Controller, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Caller } from '../auth/auth.decorators';
import { Ctx } from '../common/context';
import { ApiDoc } from '../openapi/api-doc.decorator';
import { CHECK_IN_EXAMPLE } from './attendance.examples';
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
}
