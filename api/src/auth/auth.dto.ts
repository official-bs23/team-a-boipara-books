import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { NormalizeEmail } from '../common/text';

export class LoginDto {
  @ApiProperty({ example: 'rahim@boipara.test', maxLength: 254 })
  @NormalizeEmail()
  @IsNotEmpty()
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @ApiProperty({ example: 'demo-password-1', maxLength: 200 })
  @IsNotEmpty()
  @IsString()
  @MaxLength(200)
  password!: string;
}
