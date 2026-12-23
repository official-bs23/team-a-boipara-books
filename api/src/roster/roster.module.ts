import { Module } from '@nestjs/common';
import { SettingsModule } from '../employees/settings.module';
import { ReassignmentModule } from '../reassignment/reassignment.module';
import { RosterController } from './roster.controller';
import { RosterService } from './roster.service';
import { StallService } from './stall.service';

@Module({
  imports: [ReassignmentModule, SettingsModule],
  controllers: [RosterController],
  providers: [RosterService, StallService],
  exports: [RosterService, StallService],
})
export class RosterModule {}
