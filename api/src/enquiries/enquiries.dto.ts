import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsInt, IsNotEmpty, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';
import { MAX_TAKA } from '../common/money';
import { PageQuery } from '../common/paging';
import { NormalizeText } from '../common/text';
import { IsDay, IsWorkingDay, MayBeLeftOut } from '../common/validators';
import { ENQUIRY_SOURCES, ENQUIRY_STAGES, EnquiryStage, LOST_REASONS, LostReason } from '../database/schema';

type EnquirySource = (typeof ENQUIRY_SOURCES)[number];

export class CreateEnquiryDto {
  @ApiProperty({ example: '0194f000-0000-7000-8000-000000000010' })
  @IsNotEmpty()
  @IsUUID()
  customer_id!: string;

  @ApiProperty({ example: '300 class-six textbooks', maxLength: 200 })
  @NormalizeText()
  @IsNotEmpty()
  @IsString()
  @MaxLength(200)
  title!: string;

  @ApiProperty({ description: 'Whole taka, 0 or more.', example: 120_000, minimum: 0, maximum: MAX_TAKA })
  @IsInt()
  @Min(0)
  @Max(MAX_TAKA)
  estimated_value!: number;

  @ApiProperty({ enum: ENQUIRY_SOURCES, example: 'phone' })
  @IsIn(ENQUIRY_SOURCES)
  source!: EnquirySource;

  @ApiPropertyOptional({ description: 'Working date, today or later. Omit for book_fair.', example: '2026-12-27' })
  @MayBeLeftOut()
  @IsDay()
  @IsWorkingDay()
  first_follow_up_on?: string;

  @ApiPropertyOptional({
    description: 'Required when manager or owner creates a non-book-fair enquiry.',
    example: '0194f000-0000-7000-8000-000000000003',
  })
  @MayBeLeftOut()
  @IsUUID()
  owner_id?: string;
}

export class ChangeStageDto {
  @ApiProperty({ enum: ENQUIRY_STAGES, example: 'quotation' })
  @IsIn(ENQUIRY_STAGES)
  stage!: EnquiryStage;

  @ApiPropertyOptional({ description: 'Whole taka; required > 0 when moving to quotation if stored value is 0.' })
  @MayBeLeftOut()
  @IsInt()
  @Min(0)
  @Max(MAX_TAKA)
  estimated_value?: number;

  @ApiPropertyOptional({ enum: LOST_REASONS, example: 'price' })
  @MayBeLeftOut()
  @IsIn(LOST_REASONS)
  lost_reason?: LostReason;

  @ApiPropertyOptional({ description: 'Required when lost_reason is other.', maxLength: 500 })
  @MayBeLeftOut()
  @NormalizeText()
  @IsString()
  @MaxLength(500)
  lost_note?: string;
}

export class EnquiryQuery extends PageQuery {
  @ApiPropertyOptional({ enum: ENQUIRY_STAGES, example: 'quotation' })
  @IsOptional()
  @IsIn(ENQUIRY_STAGES)
  stage?: EnquiryStage;

  @ApiPropertyOptional({ description: 'Manager and owner only.', example: '0194f000-0000-7000-8000-000000000003' })
  @IsOptional()
  @IsUUID()
  owner_id?: string;

  @ApiPropertyOptional({ example: '0194f000-0000-7000-8000-000000000010' })
  @IsOptional()
  @IsUUID()
  customer_id?: string;

  @ApiPropertyOptional({ enum: ENQUIRY_SOURCES, example: 'phone' })
  @IsOptional()
  @IsIn(ENQUIRY_SOURCES)
  source?: EnquirySource;
}

export class ChangeOwnerDto {
  @ApiProperty({ example: '0194f000-0000-7000-8000-000000000003' })
  @IsNotEmpty()
  @IsUUID()
  owner_id!: string;
}
