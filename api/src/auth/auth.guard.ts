import { CanActivate, ExecutionContext, Inject, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { and, eq } from 'drizzle-orm';
import { Ctx, Role } from '../common/context';
import { forbidden, unauthenticated } from '../common/errors';
import { ApiRequest } from '../common/http';
import { isUuid } from '../common/ids';
import { DATABASE, Db } from '../database/database';
import { employees } from '../database/schema';
import { IS_PUBLIC, ROLES_KEY } from './auth.decorators';

/**
 * Closed by default: every route needs a valid access token unless it is marked @Public().
 * No token or a bad one answers 401; the wrong role answers 403. The role is read from the database,
 * so a role change or a deactivation counts from the next request.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    @Inject(DATABASE) private readonly db: Db,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, targets)) return true;
    const request = context.switchToHttp().getRequest<ApiRequest>();
    request.ctx = await this.identify(request.headers.authorization);
    const roles = this.reflector.getAllAndOverride<Role[] | undefined>(ROLES_KEY, targets);
    if (roles && !roles.includes(request.ctx.role)) throw forbidden();
    return true;
  }

  private async identify(header = ''): Promise<Ctx> {
    const [scheme, token] = header.split(' ');
    if (scheme !== 'Bearer' || !token) throw unauthenticated();
    const claims = await this.jwt.verifyAsync<{ sub?: unknown }>(token, { algorithms: ['HS256'] }).catch(() => null);
    if (!isUuid(claims?.sub)) throw unauthenticated();
    const [employee] = await this.db
      .select({ employeeId: employees.id, role: employees.role })
      .from(employees)
      .where(and(eq(employees.id, claims.sub), eq(employees.active, true)));
    if (!employee) throw unauthenticated();
    return employee;
  }
}
