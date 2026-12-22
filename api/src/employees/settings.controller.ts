import { Body, Controller, Get, Patch } from '@nestjs/common';
import { ApiProperty, ApiTags } from '@nestjs/swagger';
import { IsInt, Max, Min } from 'class-validator';
import { Caller, Roles } from '../auth/auth.decorators';
import { Ctx } from '../common/context';
import { ApiDoc } from '../openapi/api-doc.decorator';
import { SettingsService } from './settings.service';

export class UpdateSettingsDto {
  @ApiProperty({ minimum: 1, maximum: 100, example: 15 })
  @IsInt()
  @Min(1)
  @Max(100)
  open_orders_cap!: number;
}

@ApiTags('Settings')
@Controller('api/v1/settings')
@Roles('owner')
export class SettingsController {
  constructor(private readonly settings: SettingsService) {}

  @Get()
  @ApiDoc({ summary: 'Read the settings', success: { status: 200, example: { open_orders_cap: 15 } } })
  get() {
    return this.settings.get();
  }

  @Patch()
  @ApiDoc({
    summary: 'Change the settings',
    description: 'open_orders_cap is the most open orders one person holds before a moved order goes to the manager.',
    request: { type: UpdateSettingsDto, example: { open_orders_cap: 10 } },
    success: { status: 200, example: { open_orders_cap: 10 } },
    errors: [{ status: 422, code: 'VALIDATION_FAILED', fields: [{ field: 'open_orders_cap', code: 'OUT_OF_RANGE' }] }],
  })
  update(@Caller() ctx: Ctx, @Body() body: UpdateSettingsDto) {
    return this.settings.update(ctx, body);
  }
}
