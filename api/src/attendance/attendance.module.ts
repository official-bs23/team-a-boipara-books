import { Module } from '@nestjs/common';
import { ReassignmentModule } from '../reassignment/reassignment.module';
import { AttendanceController } from './attendance.controller';
import { AttendanceService } from './attendance.service';

@Module({
  imports: [ReassignmentModule],
  controllers: [AttendanceController],
  providers: [AttendanceService],
})
export class AttendanceModule {}
