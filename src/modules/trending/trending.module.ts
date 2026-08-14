import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TrendScore } from './entities/trend-score.entity';
import { Product } from '../products/entities/product.entity';
import { ProductSnapshot } from '../products/entities/product-snapshot.entity';
import { TrendingService } from './trending.service';
import { TrendingController } from './trending.controller';

@Module({
  imports: [TypeOrmModule.forFeature([TrendScore, Product, ProductSnapshot])],
  controllers: [TrendingController],
  providers: [TrendingService],
  exports: [TrendingService],
})
export class TrendingModule {}
