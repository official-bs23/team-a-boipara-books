import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional } from 'class-validator';
import { PageQuery } from '../common/paging';
import { IsDay } from '../common/validators';

export class AttendanceQuery extends PageQuery {
  @ApiPropertyOptional({ description: 'Today if left out.', example: '2026-12-22', format: 'date' })
  @IsOptional()
  @IsDay()
  date?: string;
}
