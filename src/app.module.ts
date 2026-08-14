import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import configuration from './config/configuration';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { RedisModule } from './common/redis/redis.module';
import { PlatformConnectionModule } from './modules/platform-connection/platform-connection.module';
import { TiktokModule } from './modules/tiktok/tiktok.module';
import { ShopeeModule } from './modules/shopee/shopee.module';
import { ProductsModule } from './modules/products/products.module';
import { TrendingModule } from './modules/trending/trending.module';
import { SchedulerModule } from './modules/scheduler/scheduler.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
    }),
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres',
        host: config.get<string>('database.host'),
        port: config.get<number>('database.port'),
        username: config.get<string>('database.username'),
        password: config.get<string>('database.password'),
        database: config.get<string>('database.name'),
        entities: [__dirname + '/**/*.entity{.ts,.js}'],
        synchronize: true, // Auto sync schema in development
      }),
    }),
    RedisModule,
    PlatformConnectionModule,
    TiktokModule,
    ShopeeModule,
    ProductsModule,
    TrendingModule,
    SchedulerModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}