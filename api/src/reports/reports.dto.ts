import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional } from 'class-validator';
import { IsMonth } from '../common/validators';

export class ReportQuery {
  @ApiPropertyOptional({
    description: 'A calendar month in Dhaka, not after this one. Left out, it is this month.',
    example: '2026-12',
    pattern: '^\\d{4}-(0[1-9]|1[0-2])$',
  })
  @IsOptional()
  @IsMonth()
  month?: string;
}
