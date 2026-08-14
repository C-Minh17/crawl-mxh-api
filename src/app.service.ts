import { Injectable } from '@nestjs/common';

@Injectable()
export class AppService {
  getInfo() {
    return {
      name: 'TikTok & Shopee Trend Affiliate System API',
      version: '1.0.0',
      status: 'operational',
      documentation: '/api/docs',
      endpoints: {
        platformConnections: '/platform-connections',
        products: '/products',
        categories: '/products/categories',
        trending: '/trending',
        syncTrigger: '/sync/trigger',
        syncLogs: '/sync/logs',
        syncStatus: '/sync/status',
      },
    };
  }
}
