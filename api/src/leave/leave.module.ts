import { Module } from '@nestjs/common';
import { ReassignmentModule } from '../reassignment/reassignment.module';
import { RosterModule } from '../roster/roster.module';
import { LeaveBalancesController } from './leave-balances.controller';
import { LeaveController } from './leave.controller';
import { LeaveService } from './leave.service';

@Module({
  imports: [ReassignmentModule, RosterModule],
  controllers: [LeaveController, LeaveBalancesController],
  providers: [LeaveService],
  exports: [LeaveService],
})
export class LeaveModule {}
