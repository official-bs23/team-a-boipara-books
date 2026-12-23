import { Controller, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Caller } from '../auth/auth.decorators';
import { Ctx } from '../common/context';
import { PageQuery } from '../common/paging';
import { ParseIdPipe } from '../common/validators';
import { ApiDoc } from '../openapi/api-doc.decorator';
import { pageExample } from '../openapi/examples';
import { NOTICE_EXAMPLE } from './notifications.examples';
import { NotificationsService } from './notifications.service';

/** Every employee has notices, and sees only their own. */
@ApiTags('Notifications')
@Controller('api/v1/notifications')
export class NotificationsController {
  constructor(private readonly notices: NotificationsService) {}

  @Get()
  @ApiDoc({
    summary: 'List my notices, newest first',
    description: 'What `payload` holds depends on `kind`: the ids to link to and enough text for one line.',
    success: { status: 200, example: pageExample(NOTICE_EXAMPLE) },
    errors: [{ status: 422, code: 'VALIDATION_FAILED', fields: [{ field: 'page_size', code: 'OUT_OF_RANGE' }] }],
  })
  list(@Caller() ctx: Ctx, @Query() query: PageQuery) {
    return this.notices.list(ctx, query);
  }

  @Get('unread-count')
  @ApiDoc({ summary: 'Count my unread notices', success: { status: 200, example: { unread_count: 2 } } })
  unreadCount(@Caller() ctx: Ctx) {
    return this.notices.unreadCount(ctx);
  }

  @Post('read-all')
  @HttpCode(204)
  @ApiDoc({
    summary: 'Mark all my notices as read',
    description: 'Changes only the unread notices of the caller. With none unread it changes nothing.',
    success: { status: 204, description: 'All read' },
  })
  markAllRead(@Caller() ctx: Ctx): Promise<void> {
    return this.notices.markAllRead(ctx);
  }

  @Post(':id/read')
  @HttpCode(204)
  @ApiDoc({
    summary: 'Mark one of my notices as read',
    description: 'Marking it again changes nothing. A notice for someone else answers 404.',
    success: { status: 204, description: 'Read' },
    errors: [{ status: 404, code: 'NOT_FOUND' }],
  })
  markRead(@Caller() ctx: Ctx, @Param('id', ParseIdPipe) id: string): Promise<void> {
    return this.notices.markRead(ctx, id);
  }
}
