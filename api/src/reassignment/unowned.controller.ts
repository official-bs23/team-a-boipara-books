import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Roles } from '../auth/auth.decorators';
import { PageQuery } from '../common/paging';
import { ApiDoc } from '../openapi/api-doc.decorator';
import { EXAMPLE_TIME, exampleId, pageExample } from '../openapi/examples';
import { ReassignmentService } from './reassignment.service';

const UNOWNED_EXAMPLE = {
  id: exampleId(41),
  title: '300 class-six textbooks',
  customer: { id: exampleId(21), name: 'Dhanmondi Model School', type: 'school' },
  source: 'phone',
  stage: 'quotation',
  estimated_value: 120000,
  next_follow_up_on: '2026-12-23',
  created_at: EXAMPLE_TIME,
};

@ApiTags('Enquiries')
@Controller('api/v1/enquiries')
@Roles('manager', 'owner')
export class UnownedController {
  constructor(private readonly reassignment: ReassignmentService) {}

  @Get('unowned')
  @ApiDoc({
    summary: 'List orders waiting for an owner, oldest first',
    description: 'Sort by created_at or next_follow_up.',
    success: { status: 200, example: pageExample(UNOWNED_EXAMPLE) },
    errors: [{ status: 422, code: 'VALIDATION_FAILED', fields: [{ field: 'sort', code: 'NOT_ALLOWED' }] }],
  })
  unowned(@Query() query: PageQuery) {
    return this.reassignment.unowned(query);
  }
}
