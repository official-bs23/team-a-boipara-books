import { Module } from '@nestjs/common';
import { ReassignmentModule } from '../reassignment/reassignment.module';
import { RosterModule } from '../roster/roster.module';
import { EnquiriesController } from './enquiries.controller';
import { EnquiriesService } from './enquiries.service';

@Module({
  imports: [ReassignmentModule, RosterModule],
  controllers: [EnquiriesController],
  providers: [EnquiriesService],
  exports: [EnquiriesService],
})
export class EnquiriesModule {}
