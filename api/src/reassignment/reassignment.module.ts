import { Module } from '@nestjs/common';
import { SettingsModule } from '../employees/settings.module';
import { OwnershipService } from './ownership.service';
import { PresenceService } from './presence.service';
import { ReassignmentService } from './reassignment.service';
import { UnownedController } from './unowned.controller';

@Module({
  imports: [SettingsModule],
  controllers: [UnownedController],
  providers: [OwnershipService, PresenceService, ReassignmentService],
  exports: [OwnershipService, PresenceService, ReassignmentService],
})
export class ReassignmentModule {}
