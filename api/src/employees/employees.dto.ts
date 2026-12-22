import { ApiProperty, ApiPropertyOptional, OmitType, PartialType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { Role, ROLES } from '../common/context';
import { PageQuery } from '../common/paging';
import { NormalizeEmail, NormalizeText } from '../common/text';
import { MayBeLeftOut } from '../common/validators';

export class CreateEmployeeDto {
  @ApiProperty({ example: 'Rahim Mia', maxLength: 120 })
  @NormalizeText()
  @IsNotEmpty()
  @IsString()
  @MaxLength(120)
  name!: string;

  @ApiProperty({ example: 'Sales', maxLength: 60 })
  @NormalizeText()
  @IsNotEmpty()
  @IsString()
  @MaxLength(60)
  department!: string;

  @ApiProperty({ enum: ROLES, example: 'salesperson' })
  @IsIn(ROLES)
  role!: Role;

  @ApiProperty({ example: 'rahim@boipara.test', maxLength: 254 })
  @NormalizeEmail()
  @IsNotEmpty()
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @ApiProperty({ example: 'demo-password-1', minLength: 10, maxLength: 200 })
  @IsNotEmpty()
  @IsString()
  @MinLength(10)
  @MaxLength(200)
  password!: string;

  @ApiPropertyOptional({ description: 'Only a salesperson can be trained for school accounts.', example: true })
  @MayBeLeftOut()
  @IsBoolean()
  trained_for_schools?: boolean;

  @ApiPropertyOptional({ description: 'Working days of leave a year; 20 if left out.', minimum: 0, maximum: 40 })
  @MayBeLeftOut()
  @IsInt()
  @Min(0)
  @Max(40)
  yearly_leave_days?: number;
}

/** Every field may be left out, but a field that is sent must have a value. */
export class UpdateEmployeeDto extends PartialType(OmitType(CreateEmployeeDto, ['password']), {
  skipNullProperties: false,
}) {}

export class EmployeeQuery extends PageQuery {
  @ApiPropertyOptional({ enum: ROLES, example: 'salesperson' })
  @IsOptional()
  @IsIn(ROLES)
  role?: Role;

  @ApiPropertyOptional({ enum: ['true', 'false'], example: 'true' })
  @IsOptional()
  @Transform(({ value }) => ({ true: true, false: false })[String(value)] ?? value)
  @IsBoolean()
  active?: boolean;

  @ApiPropertyOptional({ description: 'Search in the name, English or Bangla.', example: 'Rahim', maxLength: 100 })
  @IsOptional()
  @NormalizeText()
  @IsString()
  @MaxLength(100)
  q?: string;
}
