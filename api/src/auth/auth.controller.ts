import { Body, Controller, Get, HttpCode, Inject, Post, Req, Res } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Request, Response } from 'express';
import { Ctx } from '../common/context';
import { APP_CONFIG, AppConfig } from '../config/config';
import { ApiDoc } from '../openapi/api-doc.decorator';
import { exampleId } from '../openapi/examples';
import { Caller, Public } from './auth.decorators';
import { LoginDto } from './auth.dto';
import { AuthService, Session } from './auth.service';
import { clearRefreshCookie, readRefreshCookie, setRefreshCookie } from './refresh-cookie';

const SESSION_EXAMPLE = { access_token: 'header.payload.signature', token_type: 'Bearer', expires_in: 900 };

@ApiTags('Sign-in')
@Controller('api/v1')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  @Post('auth/login')
  @Public()
  @HttpCode(200)
  @ApiDoc({
    summary: 'Sign in with email and password',
    description: 'Also sets the refresh token in an httpOnly cookie that only the /api/v1/auth endpoints receive.',
    public: true,
    request: { type: LoginDto, example: { email: 'rahim@boipara.test', password: 'demo-password-1' } },
    success: { status: 200, example: SESSION_EXAMPLE },
    errors: [
      { status: 401, code: 'INVALID_CREDENTIALS' },
      { status: 422, code: 'VALIDATION_FAILED', fields: [{ field: 'email', code: 'INVALID' }] },
      { status: 429, code: 'TOO_MANY_REQUESTS' },
    ],
  })
  async login(@Body() body: LoginDto, @Res({ passthrough: true }) response: Response) {
    return this.start(await this.auth.login(body.email, body.password), response);
  }

  @Post('auth/refresh')
  @Public()
  @HttpCode(200)
  @ApiDoc({
    summary: 'Get a new access token with the refresh cookie',
    description: 'The cookie is replaced each time, and the old one stops working.',
    public: true,
    success: { status: 200, example: SESSION_EXAMPLE },
    errors: [{ status: 401, code: 'UNAUTHENTICATED' }],
  })
  async refresh(@Req() request: Request, @Res({ passthrough: true }) response: Response) {
    return this.start(await this.auth.refresh(readRefreshCookie(request)), response);
  }

  @Post('auth/logout')
  @HttpCode(204)
  @ApiDoc({ summary: 'Sign out', success: { status: 204, description: 'Signed out; the refresh cookie is removed' } })
  async logout(@Req() request: Request, @Res({ passthrough: true }) response: Response): Promise<void> {
    await this.auth.logout(readRefreshCookie(request));
    clearRefreshCookie(response, this.config.cookieSecure);
  }

  @Get('me')
  @ApiDoc({
    summary: 'Who is signed in',
    success: {
      status: 200,
      example: {
        id: exampleId(3),
        name: 'Rahim Mia',
        email: 'rahim@boipara.test',
        role: 'salesperson',
        department: 'Sales',
        trained_for_schools: true,
      },
    },
  })
  me(@Caller() ctx: Ctx) {
    return this.auth.me(ctx);
  }

  private start(session: Session, response: Response): Session['body'] {
    setRefreshCookie(response, session, this.config.cookieSecure);
    return session.body;
  }
}
