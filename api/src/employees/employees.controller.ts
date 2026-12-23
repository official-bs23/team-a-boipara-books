import { Body, Controller, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Caller, Roles } from '../auth/auth.decorators';
import { Ctx } from '../common/context';
import { ParseIdPipe } from '../common/validators';
import { ApiDoc } from '../openapi/api-doc.decorator';
import { pageExample } from '../openapi/examples';
import { CreateEmployeeDto, EmployeeQuery, UpdateEmployeeDto } from './employees.dto';
import { CREATE_EMPLOYEE_EXAMPLE, EMPLOYEE_EXAMPLE } from './employees.examples';
import { EmployeesService } from './employees.service';

@ApiTags('Employees')
@Controller('api/v1/employees')
@Roles('owner')
export class EmployeesController {
  constructor(private readonly employees: EmployeesService) {}

  @Get()
  @Roles('owner', 'manager')
  @ApiDoc({
    summary: 'List employees, filtered by role, by active or by name',
    success: { status: 200, example: pageExample(EMPLOYEE_EXAMPLE) },
    errors: [{ status: 422, code: 'VALIDATION_FAILED', fields: [{ field: 'role', code: 'NOT_ALLOWED' }] }],
  })
  list(@Query() query: EmployeeQuery) {
    return this.employees.list(query);
  }

  @Post()
  @ApiDoc({
    summary: 'Add an employee',
    request: { type: CreateEmployeeDto, example: CREATE_EMPLOYEE_EXAMPLE },
    success: { status: 201, example: EMPLOYEE_EXAMPLE },
    errors: [
      { status: 409, code: 'EMAIL_TAKEN' },
      {
        status: 422,
        code: 'VALIDATION_FAILED',
        fields: [{ field: 'trained_for_schools', code: 'ONLY_FOR_SALESPEOPLE' }],
      },
    ],
  })
  create(@Caller() ctx: Ctx, @Body() body: CreateEmployeeDto) {
    return this.employees.create(ctx, body);
  }

  @Patch(':id')
  @ApiDoc({
    summary: 'Change an employee',
    request: { type: UpdateEmployeeDto, example: { trained_for_schools: true } },
    success: { status: 200, example: EMPLOYEE_EXAMPLE },
    errors: [
      { status: 404, code: 'NOT_FOUND' },
      { status: 409, code: 'EMAIL_TAKEN' },
      { status: 409, code: 'HAS_OPEN_ENQUIRIES' },
      { status: 409, code: 'OWN_ACCOUNT' },
      { status: 422, code: 'VALIDATION_FAILED', fields: [{ field: 'name', code: 'REQUIRED' }] },
    ],
  })
  update(@Caller() ctx: Ctx, @Param('id', ParseIdPipe) id: string, @Body() body: UpdateEmployeeDto) {
    return this.employees.update(ctx, id, body);
  }

  @Post(':id/deactivate')
  @HttpCode(200)
  @ApiDoc({
    summary: 'Deactivate an employee: they can no longer sign in',
    description:
      'Their shifts from today on are removed and their pending leave is cancelled. Past shifts and approved leave stay.',
    success: { status: 200, example: { ...EMPLOYEE_EXAMPLE, active: false } },
    errors: [
      { status: 404, code: 'NOT_FOUND' },
      { status: 409, code: 'HAS_OPEN_ENQUIRIES' },
      { status: 409, code: 'OWN_ACCOUNT' },
    ],
  })
  deactivate(@Caller() ctx: Ctx, @Param('id', ParseIdPipe) id: string) {
    return this.employees.deactivate(ctx, id);
  }
}
