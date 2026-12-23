import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Caller, Roles } from '../auth/auth.decorators';
import { Ctx } from '../common/context';
import { ApiDoc } from '../openapi/api-doc.decorator';
import { ReportQuery } from './reports.dto';
import { REPORT_EXAMPLE } from './reports.examples';
import { ReportsService } from './reports.service';

@ApiTags('Reports')
@Controller('api/v1/reports')
@Roles('salesperson', 'manager', 'owner')
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Get('enquiries')
  @ApiDoc({
    summary: 'Read the monthly report',
    description:
      'Won and lost enquiries closed in the month, and those open at its end, or now for this month. The rows and `unowned` add up to `team`. A salesperson gets only their own row; `unowned` and `team` are then null.',
    success: { status: 200, example: REPORT_EXAMPLE },
    errors: [{ status: 422, code: 'VALIDATION_FAILED', fields: [{ field: 'month', code: 'IN_THE_FUTURE' }] }],
  })
  enquiries(@Caller() ctx: Ctx, @Query() query: ReportQuery) {
    return this.reports.enquiries(ctx, query.month);
  }
}
