import { Inject, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { and, eq, isNull, SQL } from 'drizzle-orm';
import { Clock } from '../common/clock';
import { Ctx } from '../common/context';
import { AppError, notFound, unauthenticated } from '../common/errors';
import { uuidv7 } from '../common/ids';
import { APP_CONFIG, AppConfig } from '../config/config';
import { DATABASE, Db } from '../database/database';
import { employees, refreshTokens } from '../database/schema';
import { PasswordService } from './passwords';
import { SignInLimit } from './sign-in-limit';
import { hashToken, newRefreshToken } from './tokens';

const DAY_MS = 86_400_000;

export interface Session {
  /** The answer body. */
  body: { access_token: string; token_type: 'Bearer'; expires_in: number };
  /** Sent only in an httpOnly cookie. */
  refreshToken: string;
  refreshExpiresAt: Date;
}

@Injectable()
export class AuthService {
  constructor(
    @Inject(DATABASE) private readonly db: Db,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    private readonly jwt: JwtService,
    private readonly passwords: PasswordService,
    private readonly limit: SignInLimit,
    private readonly clock: Clock,
  ) {}

  /** One message for an unknown email, a wrong password and a deactivated account, so nobody learns which it was. */
  async login(email: string, password: string): Promise<Session> {
    this.limit.start(email);
    const [employee] = await this.db
      .select({ id: employees.id, passwordHash: employees.passwordHash })
      .from(employees)
      .where(and(eq(employees.email, email), eq(employees.active, true)));
    const valid = await this.passwords.verify(employee?.passwordHash, password);
    if (!employee || !valid) throw new AppError(401, 'INVALID_CREDENTIALS');
    this.limit.succeeded(email);
    return this.issue(employee.id, uuidv7());
  }

  /**
   * Swaps a refresh token for a new session. A token that was already swapped may have been stolen,
   * so using it again signs out everyone holding a token from the same sign-in.
   */
  async refresh(token: string | undefined): Promise<Session> {
    if (!token) throw unauthenticated();
    const [stored] = await this.db
      .select()
      .from(refreshTokens)
      .where(eq(refreshTokens.tokenHash, hashToken(token)));
    if (!stored || stored.expiresAt <= this.clock.now()) throw unauthenticated();
    const swapped = await this.revoke(eq(refreshTokens.id, stored.id));
    if (swapped === 0) {
      await this.revoke(eq(refreshTokens.familyId, stored.familyId));
      throw unauthenticated();
    }
    const [employee] = await this.db
      .select({ id: employees.id })
      .from(employees)
      .where(and(eq(employees.id, stored.employeeId), eq(employees.active, true)));
    if (!employee) throw unauthenticated();
    return this.issue(employee.id, stored.familyId);
  }

  async logout(token: string | undefined): Promise<void> {
    if (token) await this.revoke(eq(refreshTokens.tokenHash, hashToken(token)));
  }

  async me(ctx: Ctx) {
    const [employee] = await this.db
      .select({
        id: employees.id,
        name: employees.name,
        email: employees.email,
        role: employees.role,
        department: employees.department,
        trained_for_schools: employees.trainedForSchools,
      })
      .from(employees)
      .where(eq(employees.id, ctx.employeeId));
    if (!employee) throw notFound();
    return employee;
  }

  /** Revokes the matching tokens that are still live and answers how many there were. */
  private async revoke(which: SQL): Promise<number> {
    const rows = await this.db
      .update(refreshTokens)
      .set({ revokedAt: this.clock.now() })
      .where(and(which, isNull(refreshTokens.revokedAt)))
      .returning({ id: refreshTokens.id });
    return rows.length;
  }

  private async issue(employeeId: string, familyId: string): Promise<Session> {
    const expiresIn = this.config.accessTokenTtlSeconds;
    const accessToken = await this.jwt.signAsync({ sub: employeeId }, { expiresIn });
    const refreshToken = newRefreshToken();
    const expiresAt = new Date(this.clock.now().getTime() + this.config.refreshTokenTtlDays * DAY_MS);
    await this.db.insert(refreshTokens).values({ employeeId, familyId, tokenHash: hashToken(refreshToken), expiresAt });
    return {
      body: { access_token: accessToken, token_type: 'Bearer', expires_in: expiresIn },
      refreshToken,
      refreshExpiresAt: expiresAt,
    };
  }
}
