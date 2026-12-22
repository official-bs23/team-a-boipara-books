import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { NormalizeText } from '../common/text';
import { IsDay } from '../common/validators';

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
