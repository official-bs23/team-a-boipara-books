import { DynamicModule, Global, Module } from '@nestjs/common';
import { AttendanceModule } from './attendance/attendance.module';
import { AuditModule } from './audit/audit.module';
import { AuthModule } from './auth/auth.module';
import { Clock, SystemClock } from './common/clock';
import { APP_CONFIG, AppConfig } from './config/config';
import { CustomersModule } from './customers/customers.module';
import { DatabaseModule } from './database/database.module';
import { EmployeesModule } from './employees/employees.module';
import { EnquiriesModule } from './enquiries/enquiries.module';
import { HealthModule } from './health/health.module';
import { LeaveModule } from './leave/leave.module';
import { NotificationsModule } from './notifications/notifications.module';
import { ReassignmentModule } from './reassignment/reassignment.module';
import { ReportsModule } from './reports/reports.module';
import { RosterModule } from './roster/roster.module';

@Global()
@Module({})
class CoreModule {
  static register(config: AppConfig, clock: Clock): DynamicModule {
    return {
      module: CoreModule,
      providers: [
        { provide: APP_CONFIG, useValue: config },
        { provide: Clock, useValue: clock },
      ],
      exports: [APP_CONFIG, Clock],
    };
  }
}

@Module({})
export class AppModule {
  static register(config: AppConfig, clock: Clock = new SystemClock()): DynamicModule {
    return {
      module: AppModule,
      imports: [
        CoreModule.register(config, clock),
        DatabaseModule,
        AuditModule,
        NotificationsModule,
        AuthModule,
        HealthModule,
        EmployeesModule,
        // Before EnquiriesModule: /enquiries/unowned must not be read as /enquiries/{id}.
        ReassignmentModule,
        CustomersModule,
        EnquiriesModule,
        ReportsModule,
        LeaveModule,
        AttendanceModule,
        RosterModule,
      ],
    };
  }
}
