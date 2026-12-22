import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsUUID, Matches } from 'class-validator';
import { IsDay } from '../common/validators';
import { ROSTER_PLACES, RosterPlace } from '../database/schema';
import { exampleId } from '../openapi/examples';
import { HALF_HOUR } from './roster.rules';

export class RosterQuery {
  @ApiProperty({ description: 'The Sunday that starts the week.', example: '2026-12-27', format: 'date' })
  @IsDay()
  week!: string;
}

export class CreateRosterEntryDto {
  @ApiProperty({ description: 'An active employee.', example: exampleId(3), format: 'uuid' })
  @IsUUID()
  employee_id!: string;

  @ApiProperty({ description: 'Today or later, in Dhaka.', example: '2026-12-27', format: 'date' })
  @IsDay()
  date!: string;

  @ApiProperty({
    description: 'Dhaka time on the hour or the half hour.',
    example: '10:00',
    pattern: HALF_HOUR.source,
  })
  @Matches(HALF_HOUR)
  start_time!: string;

  @ApiProperty({
    description: 'After the start, on the hour or the half hour. The shift does not include this time.',
    example: '14:00',
    pattern: HALF_HOUR.source,
  })
  @Matches(HALF_HOUR)
  end_time!: string;

  @ApiProperty({ enum: ROSTER_PLACES, example: 'book_fair_stall' })
  @IsIn(ROSTER_PLACES)
  place!: RosterPlace;
}
