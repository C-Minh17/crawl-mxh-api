import { Controller, Get, Post, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { SyncScheduler } from './sync.scheduler';
import { QuerySyncLogDto } from './dto/query-sync-log.dto';
import { PlatformType } from '../../common/enums/platform-type.enum';

@ApiTags('Sync')
@Controller('sync')
export class SyncController {
  constructor(private readonly syncScheduler: SyncScheduler) { }

  @Post('trigger')
  @ApiOperation({
    summary: 'Manually trigger data synchronization from TikTok / Shopee',
  })
  @ApiResponse({ status: 200, description: 'Sync results summary' })
  async triggerSync(@Query('platform') platform?: PlatformType) {
    if (platform === PlatformType.TIKTOK) {
      const res = await this.syncScheduler.syncTikTok();
      return { tiktok: res };
    }
    if (platform === PlatformType.SHOPEE) {
      const res = await this.syncScheduler.syncShopee();
      return { shopee: res };
    }
    return this.syncScheduler.syncAll();
  }

  @Get('logs')
  @ApiOperation({ summary: 'View recent synchronization logs' })
  async getLogs(@Query() query: QuerySyncLogDto) {
    return this.syncScheduler.getRecentLogs(query);
  }

  @Get('status')
  @ApiOperation({ summary: 'Get current sync status and last run timestamps' })
  async getStatus() {
    return this.syncScheduler.getSyncStatus();
  }
}
