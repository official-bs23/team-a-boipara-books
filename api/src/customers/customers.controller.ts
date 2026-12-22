import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Caller, Roles } from '../auth/auth.decorators';
import { Ctx } from '../common/context';
import { ParseIdPipe } from '../common/validators';
import { ApiDoc } from '../openapi/api-doc.decorator';
import { pageExample } from '../openapi/examples';
import { CreateContactDto, CreateCustomerDto, CustomerQuery, UpdateCustomerDto } from './customers.dto';
import {
  CONTACT_EXAMPLE,
  CREATE_CONTACT_EXAMPLE,
  CREATE_CUSTOMER_EXAMPLE,
  CUSTOMER_DETAIL_EXAMPLE,
  CUSTOMER_EXAMPLE,
} from './customers.examples';
import { CustomersService } from './customers.service';

@ApiTags('Customers')
@Controller('api/v1/customers')
@Roles('salesperson', 'manager', 'owner')
export class CustomersController {
  constructor(private readonly customers: CustomersService) {}

  @Get()
  @ApiDoc({
    summary: 'List customers, searched in English or Bangla and filtered by type',
    success: { status: 200, example: pageExample(CUSTOMER_EXAMPLE) },
    errors: [{ status: 422, code: 'VALIDATION_FAILED', fields: [{ field: 'type', code: 'NOT_ALLOWED' }] }],
  })
  list(@Query() query: CustomerQuery) {
    return this.customers.list(query);
  }

  @Post()
  @ApiDoc({
    summary: 'Add a customer',
    request: { type: CreateCustomerDto, example: CREATE_CUSTOMER_EXAMPLE },
    success: { status: 201, example: CUSTOMER_EXAMPLE },
    errors: [{ status: 422, code: 'VALIDATION_FAILED', fields: [{ field: 'name', code: 'REQUIRED' }] }],
  })
  create(@Caller() ctx: Ctx, @Body() body: CreateCustomerDto) {
    return this.customers.create(ctx, body);
  }

  @Get(':id')
  @ApiDoc({
    summary: 'Read a customer with its enquiries and contacts, newest first',
    success: { status: 200, example: CUSTOMER_DETAIL_EXAMPLE },
    errors: [{ status: 404, code: 'NOT_FOUND' }],
  })
  get(@Param('id', ParseIdPipe) id: string) {
    return this.customers.get(id);
  }

  @Patch(':id')
  @ApiDoc({
    summary: 'Update a customer',
    request: { type: UpdateCustomerDto, example: { address: 'Mirpur, Dhaka' } },
    success: { status: 200, example: CUSTOMER_EXAMPLE },
    errors: [
      { status: 404, code: 'NOT_FOUND' },
      { status: 422, code: 'VALIDATION_FAILED', fields: [{ field: 'phone', code: 'INVALID' }] },
    ],
  })
  update(@Caller() ctx: Ctx, @Param('id', ParseIdPipe) id: string, @Body() body: UpdateCustomerDto) {
    return this.customers.update(ctx, id, body);
  }

  @Post(':id/contacts')
  @ApiDoc({
    summary: 'Log a contact on a customer history',
    request: { type: CreateContactDto, example: CREATE_CONTACT_EXAMPLE },
    success: { status: 201, example: CONTACT_EXAMPLE },
    errors: [
      { status: 404, code: 'NOT_FOUND' },
      { status: 422, code: 'VALIDATION_FAILED', fields: [{ field: 'note', code: 'REQUIRED' }] },
    ],
  })
  addContact(@Caller() ctx: Ctx, @Param('id', ParseIdPipe) id: string, @Body() body: CreateContactDto) {
    return this.customers.addContact(ctx, id, body);
  }
}
