import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import { Ctx, Role } from '../common/context';
import { unauthenticated } from '../common/errors';
import { ApiRequest } from '../common/http';

export const IS_PUBLIC = 'boipara:isPublic';
export const ROLES_KEY = 'boipara:roles';

/** Marks a route that needs no token: sign-in, refresh and health only. */
export const Public = (): MethodDecorator & ClassDecorator => SetMetadata(IS_PUBLIC, true);

/** Limits a controller or route to these roles; anyone else gets 403. */
export const Roles = (...roles: Role[]): MethodDecorator & ClassDecorator => SetMetadata(ROLES_KEY, roles);

/** The signed-in employee: `list(@Caller() ctx: Ctx)`. */
export const Caller = createParamDecorator((_data: unknown, context: ExecutionContext): Ctx => {
  const { ctx } = context.switchToHttp().getRequest<ApiRequest>();
  if (!ctx) throw unauthenticated();
  return ctx;
});
