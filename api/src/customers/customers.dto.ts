import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { IsEmail, IsIn, IsNotEmpty, IsOptional, IsString, MaxLength, ValidateBy } from 'class-validator';
import { PageQuery } from '../common/paging';
import { NormalizeEmail, NormalizeText } from '../common/text';
import { MayBeLeftOut } from '../common/validators';
import { CONTACT_KINDS, CUSTOMER_TYPES, CustomerType } from '../database/schema';

type ContactKind = (typeof CONTACT_KINDS)[number];

const BD_PHONE = /^(?:\+?88)?0(?:1[3-9]\d{8}|[2-9]\d{6,9})$/;

const isBangladeshiPhone = (value: unknown): boolean =>
  typeof value === 'string' && BD_PHONE.test(value.replace(/[\s-]/g, ''));

export class CreateCustomerDto {
  @ApiProperty({ example: 'Udayan School', maxLength: 120 })
  @NormalizeText()
  @IsNotEmpty()
  @IsString()
  @MaxLength(120)
  name!: string;

  @ApiProperty({ enum: CUSTOMER_TYPES, example: 'school' })
  @IsIn(CUSTOMER_TYPES)
  type!: CustomerType;

  @ApiProperty({ description: 'Bangladeshi mobile or landline number.', example: '01711000001', maxLength: 20 })
  @NormalizeText()
  @IsNotEmpty()
  @IsString()
  @MaxLength(20)
  @ValidateBy({ name: 'isBangladeshiPhone', validator: { validate: isBangladeshiPhone } })
  phone!: string;

  @ApiPropertyOptional({ example: 'office@udayan.test', maxLength: 254 })
  @MayBeLeftOut()
  @NormalizeEmail()
  @IsEmail()
  @MaxLength(254)
  email?: string;

  @ApiPropertyOptional({ example: 'Dhanmondi, Dhaka', maxLength: 300 })
  @MayBeLeftOut()
  @NormalizeText()
  @IsString()
  @MaxLength(300)
  address?: string;

  @ApiPropertyOptional({ example: 'Head teacher', maxLength: 120 })
  @MayBeLeftOut()
  @NormalizeText()
  @IsString()
  @MaxLength(120)
  contact_person?: string;
}

/** Every field may be left out, but a field that is sent must have a value. */
export class UpdateCustomerDto extends PartialType(CreateCustomerDto, { skipNullProperties: false }) {}

export class CustomerQuery extends PageQuery {
  @ApiPropertyOptional({ enum: CUSTOMER_TYPES, example: 'school' })
  @IsOptional()
  @IsIn(CUSTOMER_TYPES)
  type?: CustomerType;

  @ApiPropertyOptional({ description: 'Search in name or phone, English or Bangla.', example: 'রহমান', maxLength: 100 })
  @IsOptional()
  @NormalizeText()
  @IsString()
  @MaxLength(100)
  q?: string;
}

export class CreateContactDto {
  @ApiProperty({ enum: CONTACT_KINDS, example: 'call' })
  @IsIn(CONTACT_KINDS)
  kind!: ContactKind;

  @ApiProperty({ example: 'Asked for class six list', maxLength: 1000 })
  @NormalizeText()
  @IsNotEmpty()
  @IsString()
  @MaxLength(1000)
  note!: string;
}
