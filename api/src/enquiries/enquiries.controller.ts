import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Caller, Roles } from '../auth/auth.decorators';
import { Ctx } from '../common/context';
import { ParseIdPipe } from '../common/validators';
import { ApiDoc } from '../openapi/api-doc.decorator';
import { pageExample } from '../openapi/examples';
import { ChangeOwnerDto, ChangeStageDto, CreateEnquiryDto, EnquiryQuery } from './enquiries.dto';
import {
  CHANGE_OWNER_EXAMPLE,
  CHANGE_STAGE_EXAMPLE,
  CREATE_ENQUIRY_EXAMPLE,
  ENQUIRY_EXAMPLE,
  ENQUIRY_HISTORY_EXAMPLE,
} from './enquiries.examples';
import { EnquiriesService } from './enquiries.service';

@ApiTags('Enquiries')
@Controller('api/v1/enquiries')
@Roles('salesperson', 'manager', 'owner')
export class EnquiriesController {
  constructor(private readonly enquiries: EnquiriesService) {}

  @Get()
  @ApiDoc({
    summary: 'List enquiries with filters, sorted by next follow-up or creation date',
    success: { status: 200, example: pageExample(ENQUIRY_EXAMPLE) },
    errors: [{ status: 422, code: 'VALIDATION_FAILED', fields: [{ field: 'stage', code: 'NOT_ALLOWED' }] }],
  })
  list(@Caller() ctx: Ctx, @Query() query: EnquiryQuery) {
    return this.enquiries.list(ctx, query);
  }

  @Post()
  @ApiDoc({
    summary: 'Record a new enquiry with its first pending follow-up',
    request: { type: CreateEnquiryDto, example: CREATE_ENQUIRY_EXAMPLE },
    success: { status: 201, example: ENQUIRY_EXAMPLE },
    errors: [
      { status: 409, code: 'OWNER_NOT_ELIGIBLE' },
      {
        status: 422,
        code: 'VALIDATION_FAILED',
        fields: [{ field: 'first_follow_up_on', code: 'NOT_A_WORKING_DAY' }],
      },
    ],
  })
  create(@Caller() ctx: Ctx, @Body() body: CreateEnquiryDto) {
    return this.enquiries.create(ctx, body);
  }

  @Get(':id')
  @ApiDoc({
    summary: 'Read one enquiry (own records only for salespeople)',
    success: { status: 200, example: ENQUIRY_EXAMPLE },
    errors: [{ status: 404, code: 'NOT_FOUND' }],
  })
  get(@Caller() ctx: Ctx, @Param('id', ParseIdPipe) id: string) {
    return this.enquiries.get(ctx, id);
  }

  @Patch(':id/stage')
  @ApiDoc({
    summary: 'Move an enquiry to the next stage; winning or losing closes the pending follow-up',
    request: { type: ChangeStageDto, example: CHANGE_STAGE_EXAMPLE },
    success: { status: 200, example: { ...ENQUIRY_EXAMPLE, stage: 'quotation' } },
    errors: [
      { status: 404, code: 'NOT_FOUND' },
      { status: 409, code: 'INVALID_STAGE_CHANGE' },
      { status: 422, code: 'VALIDATION_FAILED', fields: [{ field: 'lost_reason', code: 'REQUIRED' }] },
    ],
  })
  changeStage(@Caller() ctx: Ctx, @Param('id', ParseIdPipe) id: string, @Body() body: ChangeStageDto) {
    return this.enquiries.changeStage(ctx, id, body);
  }

  @Patch(':id/owner')
  @Roles('manager', 'owner')
  @ApiDoc({
    summary: 'Change the owner of an open or waiting enquiry by hand',
    request: { type: ChangeOwnerDto, example: CHANGE_OWNER_EXAMPLE },
    success: { status: 200, example: ENQUIRY_EXAMPLE },
    errors: [
      { status: 404, code: 'NOT_FOUND' },
      { status: 409, code: 'OWNER_NOT_ELIGIBLE' },
      { status: 409, code: 'ENQUIRY_CLOSED' },
      { status: 422, code: 'VALIDATION_FAILED', fields: [{ field: 'owner_id', code: 'REQUIRED' }] },
    ],
  })
  changeOwner(@Caller() ctx: Ctx, @Param('id', ParseIdPipe) id: string, @Body() body: ChangeOwnerDto) {
    return this.enquiries.changeOwner(ctx, id, body);
  }

  @Get(':id/history')
  @ApiDoc({
    summary: 'Read owner changes and stage changes for an enquiry, newest first',
    success: { status: 200, example: ENQUIRY_HISTORY_EXAMPLE },
    errors: [{ status: 404, code: 'NOT_FOUND' }],
  })
  history(@Caller() ctx: Ctx, @Param('id', ParseIdPipe) id: string) {
    return this.enquiries.history(ctx, id);
  }
}
