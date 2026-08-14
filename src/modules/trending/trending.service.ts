import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { LessThanOrEqual, Repository } from 'typeorm';
import { TrendScore } from './entities/trend-score.entity';
import { Product } from '../products/entities/product.entity';
import { ProductSnapshot } from '../products/entities/product-snapshot.entity';
import { QueryTrendingDto } from './dto/query-trending.dto';
import { PlatformType } from '../../common/enums/platform-type.enum';

@Injectable()
export class TrendingService {
  private readonly logger = new Logger(TrendingService.name);

  constructor(
    @InjectRepository(TrendScore)
    private readonly trendScoreRepo: Repository<TrendScore>,
    @InjectRepository(Product)
    private readonly productRepo: Repository<Product>,
    @InjectRepository(ProductSnapshot)
    private readonly snapshotRepo: Repository<ProductSnapshot>,
  ) {}

  /**
   * Recalculate trend scores for all active products for specified period(s)
   */
  async recalculateAll(periods: string[] = ['24h', '7d']): Promise<{
    processed: number;
    scoresCreated: number;
  }> {
    const products = await this.productRepo.find({
      where: { isActive: true },
    });

    let scoresCreated = 0;

    for (const period of periods) {
      const hours = period === '7d' ? 168 : 24;
      const targetTime = new Date(Date.now() - hours * 60 * 60 * 1000);

      for (const product of products) {
        const scoreRecord = await this.calculateProductTrend(
          product,
          period,
          targetTime,
        );
        if (scoreRecord) {
          scoresCreated++;
        }
      }
    }

    this.logger.log(
      `Trend score calculation finished: ${products.length} products processed, ${scoresCreated} scores recorded.`,
    );

    return {
      processed: products.length,
      scoresCreated,
    };
  }

  /**
   * Calculate trend score for a single product comparing current snapshot to snapshot around targetTime
   */
  async calculateProductTrend(
    product: Product,
    period: string,
    targetTime: Date,
  ): Promise<TrendScore | null> {
    // 1. Get latest snapshot
    const latestSnapshot = await this.snapshotRepo.findOne({
      where: { productId: product.id },
      order: { capturedAt: 'DESC' },
    });

    if (!latestSnapshot) return null;

    // 2. Get previous snapshot closest to targetTime (before or at targetTime)
    let prevSnapshot = await this.snapshotRepo.findOne({
      where: {
        productId: product.id,
        capturedAt: LessThanOrEqual(targetTime),
      },
      order: { capturedAt: 'DESC' },
    });

    // If no snapshot exists before targetTime, find the earliest available snapshot
    if (!prevSnapshot) {
      prevSnapshot = await this.snapshotRepo.findOne({
        where: { productId: product.id },
        order: { capturedAt: 'ASC' },
      });
    }

    const salesNow = Number(latestSnapshot.salesCount || product.salesCount || 0);
    const salesPrev = prevSnapshot
      ? Number(prevSnapshot.salesCount)
      : Math.floor(salesNow * 0.9); // Fallback assumption if single snapshot

    const viewsNow = Number(latestSnapshot.videoViews || 0);
    const viewsPrev = prevSnapshot ? Number(prevSnapshot.videoViews || 0) : 0;

    // Formula calculation
    // sales_growth_rate = (sales_now - sales_prev) / GREATEST(sales_prev, 1)
    const salesGrowthRate =
      (salesNow - salesPrev) / Math.max(salesPrev, 1);

    // view_growth_rate = (views_now - views_prev) / GREATEST(views_prev, 1)
    let viewGrowthRate = 0;
    if (viewsNow > 0 || viewsPrev > 0) {
      viewGrowthRate = (viewsNow - viewsPrev) / Math.max(viewsPrev, 1);
    }

    // Weighting:
    // TikTok with video stats: 70% sales + 30% views
    // Shopee / No video: 100% sales
    let rawScore = 0;
    if (product.platform === PlatformType.TIKTOK && viewsNow > 0) {
      rawScore = salesGrowthRate * 0.7 + viewGrowthRate * 0.3;
    } else {
      rawScore = salesGrowthRate * 1.0;
    }

    // Scaling raw score to a nice positive index (e.g. 0-100 base)
    // Positive growth gets bonus; minimum score is 0
    const normalizedScore = Number(
      Math.max(0, parseFloat((rawScore * 100).toFixed(4))),
    );

    const trendScore = this.trendScoreRepo.create({
      productId: product.id,
      score: normalizedScore,
      salesGrowthRate: Number(salesGrowthRate.toFixed(4)),
      viewGrowthRate: Number(viewGrowthRate.toFixed(4)),
      period,
    });

    return this.trendScoreRepo.save(trendScore);
  }

  /**
   * Query top trending products
   */
  async getTrending(query: QueryTrendingDto) {
    const {
      platform,
      category,
      period = '24h',
      page = 1,
      limit = 20,
      minSales = 0,
    } = query;

    // Build subquery or join to get latest trend score for each product in the period
    const qb = this.productRepo.createQueryBuilder('product');

    // Inner join with the latest trend score of specified period
    qb.innerJoinAndSelect(
      'product.trendScores',
      'trendScore',
      'trendScore.period = :period AND trendScore.calculated_at = (' +
        'SELECT MAX(ts.calculated_at) FROM trend_scores ts ' +
        'WHERE ts.product_id = product.id AND ts.period = :period' +
        ')',
      { period },
    );

    if (platform) {
      qb.andWhere('product.platform = :platform', { platform });
    }

    if (category) {
      qb.andWhere('LOWER(product.category) LIKE LOWER(:category)', {
        category: `%${category}%`,
      });
    }

    if (minSales > 0) {
      qb.andWhere('product.salesCount >= :minSales', { minSales });
    }

    qb.orderBy('trendScore.score', 'DESC');

    const skip = (page - 1) * limit;
    qb.skip(skip).take(limit);

    const [items, total] = await qb.getManyAndCount();

    const formattedItems = items.map((prod) => {
      const latestTrend = prod.trendScores?.[0];
      return {
        id: prod.id,
        platform: prod.platform,
        externalProductId: prod.externalProductId,
        name: prod.name,
        category: prod.category,
        price: prod.price,
        currency: prod.currency,
        thumbnailUrl: prod.thumbnailUrl,
        affiliateLink: prod.affiliateLink,
        commissionRate: prod.commissionRate,
        salesCount: prod.salesCount,
        rating: prod.rating,
        trend: latestTrend
          ? {
              score: Number(latestTrend.score),
              salesGrowthRate: Number(latestTrend.salesGrowthRate),
              viewGrowthRate: Number(latestTrend.viewGrowthRate),
              period: latestTrend.period,
              calculatedAt: latestTrend.calculatedAt,
            }
          : null,
      };
    });

    return {
      items: formattedItems,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
        period,
      },
    };
  }
}
