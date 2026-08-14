import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ScheduleModule } from '@nestjs/schedule';
import { SyncLog } from './entities/sync-log.entity';
import { SyncScheduler } from './sync.scheduler';
import { SyncController } from './sync.controller';
import { PlatformConnectionModule } from '../platform-connection/platform-connection.module';
import { TiktokModule } from '../tiktok/tiktok.module';
import { ShopeeModule } from '../shopee/shopee.module';
import { ProductsModule } from '../products/products.module';
import { TrendingModule } from '../trending/trending.module';

@Module({
  imports: [
    ScheduleModule.forRoot(),
    TypeOrmModule.forFeature([SyncLog]),
    PlatformConnectionModule,
    TiktokModule,
    ShopeeModule,
    ProductsModule,
    TrendingModule,
  ],
  controllers: [SyncController],
  providers: [SyncScheduler],
  exports: [SyncScheduler],
})
export class SchedulerModule {}
