import { Module } from '@nestjs/common';
import { ReassignmentModule } from '../reassignment/reassignment.module';
import { RosterModule } from '../roster/roster.module';
import { EnquiriesController } from './enquiries.controller';
import { EnquiriesService } from './enquiries.service';
import { FollowUpsController } from './follow-ups.controller';
import { FollowUpsService } from './follow-ups.service';

@Module({
  imports: [ReassignmentModule, RosterModule],
  controllers: [EnquiriesController, FollowUpsController],
  providers: [EnquiriesService, FollowUpsService],
  exports: [EnquiriesService, FollowUpsService],
})
export class EnquiriesModule {}
