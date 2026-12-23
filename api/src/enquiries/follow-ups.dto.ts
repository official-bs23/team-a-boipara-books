import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { PageQuery } from '../common/paging';
import { NormalizeText } from '../common/text';
import { IsDay, IsWorkingDay, MayBeLeftOut } from '../common/validators';

export class CompleteFollowUpDto {
  @ApiProperty({ example: 'Sent price list', maxLength: 1000 })
  @NormalizeText()
  @IsNotEmpty()
  @IsString()
  @MaxLength(1000)
  outcome!: string;

  @ApiPropertyOptional({
    description: 'Working date after today. Required while the enquiry is open.',
    example: '2026-12-28',
  })
  @MayBeLeftOut()
  @IsDay()
  @IsWorkingDay()
  next_follow_up_on?: string;
}

export class FollowUpQuery extends PageQuery {
  @ApiPropertyOptional({ enum: ['today'], example: 'today' })
  @IsOptional()
  @IsIn(['today'])
  due?: 'today';
}
