import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Caller } from '../auth/auth.decorators';
import { Ctx } from '../common/context';
import { ParseIdPipe } from '../common/validators';
import { ApiDoc } from '../openapi/api-doc.decorator';
import { BalanceQuery } from './leave.dto';
import { BALANCE_EXAMPLE } from './leave.examples';
import { LeaveService } from './leave.service';

@ApiTags('Leave')
@Controller('api/v1/leave-balances')
export class LeaveBalancesController {
  constructor(private readonly leave: LeaveService) {}

  @Get(':employee_id')
  @ApiDoc({
    summary: "Read a person's leave balance for one year",
    description:
      "Remaining is entitled less approved and pending days. A colleague's balance answers 404 to salespeople and staff.",
    success: { status: 200, example: BALANCE_EXAMPLE },
    errors: [
      { status: 404, code: 'NOT_FOUND' },
      { status: 422, code: 'VALIDATION_FAILED', fields: [{ field: 'year', code: 'OUT_OF_RANGE' }] },
    ],
  })
  balance(@Caller() ctx: Ctx, @Param('employee_id', ParseIdPipe) employeeId: string, @Query() query: BalanceQuery) {
    return this.leave.balance(ctx, employeeId, query.year);
  }
}
