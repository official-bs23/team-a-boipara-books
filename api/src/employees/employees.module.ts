import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { LeaveModule } from '../leave/leave.module';
import { ReassignmentModule } from '../reassignment/reassignment.module';
import { RosterModule } from '../roster/roster.module';
import { EmployeesController } from './employees.controller';
import { EmployeesService } from './employees.service';
import { SettingsModule } from './settings.module';

@Module({
  imports: [AuthModule, LeaveModule, ReassignmentModule, RosterModule, SettingsModule],
  controllers: [EmployeesController],
  providers: [EmployeesService],
})
export class EmployeesModule {}
