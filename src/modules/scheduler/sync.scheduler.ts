import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { SyncLog } from './entities/sync-log.entity';
import { PlatformType } from '../../common/enums/platform-type.enum';
import { SyncStatus } from '../../common/enums/sync-status.enum';
import { PlatformConnectionService } from '../platform-connection/platform-connection.service';
import { TiktokService } from '../tiktok/tiktok.service';
import { TiktokAuthService } from '../tiktok/tiktok-auth.service';
import { ShopeeService } from '../shopee/shopee.service';
import { ShopeeAuthService } from '../shopee/shopee-auth.service';
import { ProductsService } from '../products/products.service';
import { TrendingService } from '../trending/trending.service';

@Injectable()
export class SyncScheduler {
  private readonly logger = new Logger(SyncScheduler.name);
  private isSyncing = false;

  constructor(
    @InjectRepository(SyncLog)
    private readonly syncLogRepo: Repository<SyncLog>,
    private readonly connectionService: PlatformConnectionService,
    private readonly tiktokService: TiktokService,
    private readonly tiktokAuthService: TiktokAuthService,
    private readonly shopeeService: ShopeeService,
    private readonly shopeeAuthService: ShopeeAuthService,
    private readonly productsService: ProductsService,
    private readonly trendingService: TrendingService,
  ) {}

  /**
   * Periodic cron synchronization (Every 2 hours)
   */
  @Cron(CronExpression.EVERY_2_HOURS)
  async handleCronSync() {
    this.logger.log('Scheduled sync cron triggered...');
    await this.syncAll();
  }

  /**
   * Sync all platforms (TikTok & Shopee)
   */
  async syncAll(): Promise<{
    tiktok: { synced: number; status: SyncStatus; error?: string };
    shopee: { synced: number; status: SyncStatus; error?: string };
  }> {
    if (this.isSyncing) {
      this.logger.warn('A sync process is already running. Skipping trigger.');
      return {
        tiktok: { synced: 0, status: SyncStatus.PARTIAL, error: 'Sync in progress' },
        shopee: { synced: 0, status: SyncStatus.PARTIAL, error: 'Sync in progress' },
      };
    }

    this.isSyncing = true;
    try {
      const tiktokResult = await this.syncTikTok();
      const shopeeResult = await this.syncShopee();

      // Recalculate trend scores after syncing products
      this.logger.log('Recalculating trend scores after sync...');
      await this.trendingService.recalculateAll(['24h', '7d']);

      return {
        tiktok: tiktokResult,
        shopee: shopeeResult,
      };
    } finally {
      this.isSyncing = false;
    }
  }

  /**
   * Synchronize TikTok Shop data
   */
  async syncTikTok(): Promise<{
    synced: number;
    status: SyncStatus;
    error?: string;
  }> {
    const startedAt = new Date();
    let itemsSynced = 0;
    let syncStatus = SyncStatus.SUCCESS;
    let errorMessage: string | undefined;

    try {
      let connections = await this.connectionService.getActiveConnections(
        PlatformType.TIKTOK,
      );

      // If no connections configured yet, create default simulation connection
      if (!connections.length) {
        this.logger.log(
          'No TikTok connections found. Initializing default demonstration connection...',
        );
        await this.tiktokAuthService.getAccessTokenByAuthCode(
          'demo_code',
          'default_tiktok_shop_vn',
        );
        connections = await this.connectionService.getActiveConnections(
          PlatformType.TIKTOK,
        );
      }

      for (const conn of connections) {
        try {
          const accessToken = await this.tiktokAuthService.getValidAccessToken(
            conn.externalShopId,
          );

          // 1. Fetch products
          const { products } = await this.tiktokService.fetchProducts(
            conn.externalShopId,
            accessToken,
            50,
          );

          if (!products.length) continue;

          // 2. Fetch video statistics for these products
          const productIds = products.map((p) => p.id);
          const videoStats = await this.tiktokService.fetchVideoStats(
            conn.externalShopId,
            accessToken,
            productIds,
          );

          // Group video stats by product ID
          const videoMap = new Map<string, typeof videoStats>();
          for (const stat of videoStats) {
            const list = videoMap.get(stat.product_id) || [];
            list.push(stat);
            videoMap.set(stat.product_id, list);
          }

          // 3. Upsert products & create snapshots
          for (const prodDto of products) {
            const vStats = videoMap.get(prodDto.id) || [];
            const totalViews = vStats.reduce((sum, v) => sum + v.views, 0);

            const { product } = await this.productsService.upsertProduct(
              PlatformType.TIKTOK,
              prodDto,
              totalViews,
              vStats.length,
            );

            if (vStats.length > 0) {
              await this.productsService.recordVideoStats(product.id, vStats);
            }

            itemsSynced++;
          }
        } catch (err: any) {
          this.logger.error(
            `Error syncing TikTok shop ${conn.externalShopId}: ${err.message}`,
          );
          syncStatus = SyncStatus.PARTIAL;
          errorMessage = err.message;
        }
      }
    } catch (err: any) {
      this.logger.error(`Critical TikTok sync error: ${err.message}`);
      syncStatus = SyncStatus.FAILED;
      errorMessage = err.message;
    }

    const finishedAt = new Date();
    await this.syncLogRepo.save(
      this.syncLogRepo.create({
        platform: PlatformType.TIKTOK,
        status: syncStatus,
        itemsSynced,
        errorMessage,
        startedAt,
        finishedAt,
      }),
    );

    return { synced: itemsSynced, status: syncStatus, error: errorMessage };
  }

  /**
   * Synchronize Shopee data
   */
  async syncShopee(): Promise<{
    synced: number;
    status: SyncStatus;
    error?: string;
  }> {
    const startedAt = new Date();
    let itemsSynced = 0;
    let syncStatus = SyncStatus.SUCCESS;
    let errorMessage: string | undefined;

    try {
      let connections = await this.connectionService.getActiveConnections(
        PlatformType.SHOPEE,
      );

      if (!connections.length) {
        this.logger.log(
          'No Shopee connections found. Initializing default demonstration connection...',
        );
        await this.shopeeAuthService.getAccessTokenByAuthCode(
          'demo_code',
          'default_shopee_shop_vn',
        );
        connections = await this.connectionService.getActiveConnections(
          PlatformType.SHOPEE,
        );
      }

      for (const conn of connections) {
        try {
          const accessToken = await this.shopeeAuthService.getValidAccessToken(
            conn.externalShopId,
          );

          const { products } = await this.shopeeService.fetchProducts(
            conn.externalShopId,
            accessToken,
            50,
          );

          for (const prodDto of products) {
            await this.productsService.upsertProduct(
              PlatformType.SHOPEE,
              prodDto,
            );
            itemsSynced++;
          }
        } catch (err: any) {
          this.logger.error(
            `Error syncing Shopee shop ${conn.externalShopId}: ${err.message}`,
          );
          syncStatus = SyncStatus.PARTIAL;
          errorMessage = err.message;
        }
      }
    } catch (err: any) {
      this.logger.error(`Critical Shopee sync error: ${err.message}`);
      syncStatus = SyncStatus.FAILED;
      errorMessage = err.message;
    }

    const finishedAt = new Date();
    await this.syncLogRepo.save(
      this.syncLogRepo.create({
        platform: PlatformType.SHOPEE,
        status: syncStatus,
        itemsSynced,
        errorMessage,
        startedAt,
        finishedAt,
      }),
    );

    return { synced: itemsSynced, status: syncStatus, error: errorMessage };
  }

  async getRecentLogs(query: {
    platform?: PlatformType;
    status?: SyncStatus;
    page?: number;
    limit?: number;
  }) {
    const { platform, status, page = 1, limit = 20 } = query;
    const qb = this.syncLogRepo.createQueryBuilder('log');

    if (platform) {
      qb.andWhere('log.platform = :platform', { platform });
    }
    if (status) {
      qb.andWhere('log.status = :status', { status });
    }

    qb.orderBy('log.startedAt', 'DESC');
    qb.skip((page - 1) * limit).take(limit);

    const [items, total] = await qb.getManyAndCount();

    return {
      items,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async getSyncStatus() {
    const lastTiktok = await this.syncLogRepo.findOne({
      where: { platform: PlatformType.TIKTOK },
      order: { startedAt: 'DESC' },
    });

    const lastShopee = await this.syncLogRepo.findOne({
      where: { platform: PlatformType.SHOPEE },
      order: { startedAt: 'DESC' },
    });

    return {
      isSyncing: this.isSyncing,
      lastSync: {
        tiktok: lastTiktok,
        shopee: lastShopee,
      },
    };
  }
}
