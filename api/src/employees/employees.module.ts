import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { ReassignmentModule } from '../reassignment/reassignment.module';
import { EmployeesController } from './employees.controller';
import { EmployeesService } from './employees.service';
import { SettingsModule } from './settings.module';

@Module({
  imports: [AuthModule, ReassignmentModule, SettingsModule],
  controllers: [EmployeesController],
  providers: [EmployeesService],
})
export class EmployeesModule {}
