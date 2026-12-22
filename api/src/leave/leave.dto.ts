import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { PageQuery } from '../common/paging';
import { NormalizeText } from '../common/text';
import { IsDay } from '../common/validators';
import { LEAVE_STATUSES, LeaveStatus } from '../database/schema';
import { exampleId } from '../openapi/examples';

export class CreateLeaveDto {
  @ApiProperty({ description: 'First day of leave, today or later.', example: '2026-12-27', format: 'date' })
  @IsDay()
  start_on!: string;

  @ApiProperty({ description: 'Last day of leave, in the same year.', example: '2026-12-31', format: 'date' })
  @IsDay()
  end_on!: string;

  @ApiProperty({ example: 'Family wedding in Rajshahi', maxLength: 500 })
  @NormalizeText()
  @IsNotEmpty()
  @IsString()
  @MaxLength(500)
  reason!: string;
}

export class LeaveQuery extends PageQuery {
  @ApiPropertyOptional({ enum: LEAVE_STATUSES, example: 'pending' })
  @IsOptional()
  @IsIn(LEAVE_STATUSES)
  status?: LeaveStatus;

  @ApiPropertyOptional({ description: 'For the manager and the owner: one person.', example: exampleId(3) })
  @IsOptional()
  @IsUUID()
  employee_id?: string;
}
