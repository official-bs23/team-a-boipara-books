import { Module } from '@nestjs/common';
import { RosterController } from './roster.controller';
import { RosterService } from './roster.service';
import { StallService } from './stall.service';

@Module({
  controllers: [RosterController],
  providers: [RosterService, StallService],
  exports: [StallService],
})
export class RosterModule {}
