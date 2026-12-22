import { Module } from '@nestjs/common';
import { LeaveService } from './leave.service';

@Module({
  providers: [LeaveService],
})
export class LeaveModule {}
