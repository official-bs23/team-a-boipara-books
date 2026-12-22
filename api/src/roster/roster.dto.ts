import { ApiProperty } from '@nestjs/swagger';
import { IsDay } from '../common/validators';

export class RosterQuery {
  @ApiProperty({ description: 'The Sunday that starts the week.', example: '2026-12-27', format: 'date' })
  @IsDay()
  week!: string;
}
