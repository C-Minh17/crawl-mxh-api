import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Product } from './entities/product.entity';
import { ProductSnapshot } from './entities/product-snapshot.entity';
import { VideoStat } from './entities/video-stat.entity';
import { PlatformType } from '../../common/enums/platform-type.enum';
import { QueryProductsDto } from './dto/query-products.dto';
import { TiktokProductDto } from '../tiktok/dto/tiktok-product.dto';
import { ShopeeProductDto } from '../shopee/dto/shopee-product.dto';
import { TiktokVideoStatDto } from '../tiktok/dto/tiktok-video-stat.dto';

@Injectable()
export class ProductsService {
  private readonly logger = new Logger(ProductsService.name);

  constructor(
    @InjectRepository(Product)
    private readonly productRepo: Repository<Product>,
    @InjectRepository(ProductSnapshot)
    private readonly snapshotRepo: Repository<ProductSnapshot>,
    @InjectRepository(VideoStat)
    private readonly videoStatRepo: Repository<VideoStat>,
  ) {}

  /**
   * Upsert product and create new time-series snapshot
   */
  async upsertProduct(
    platform: PlatformType,
    dto: TiktokProductDto | ShopeeProductDto,
    videoViews = 0,
    videoCount = 0,
  ): Promise<{ product: Product; snapshot: ProductSnapshot }> {
    let product = await this.productRepo.findOne({
      where: {
        platform,
        externalProductId: dto.id,
      },
    });

    if (product) {
      product.name = dto.title || product.name;
      product.category = dto.category_name || product.category;
      product.price = dto.price ?? product.price;
      product.currency = dto.currency || product.currency;
      product.thumbnailUrl = dto.main_image_url || product.thumbnailUrl;
      product.affiliateLink = dto.affiliate_url || product.affiliateLink;
      product.commissionRate = dto.commission_rate ?? product.commissionRate;
      product.salesCount = dto.sales_count ?? product.salesCount;
      product.rating = dto.rating ?? product.rating;
      product.rawData = dto.raw_data || product.rawData;
      product.isActive = true;
    } else {
      product = this.productRepo.create({
        platform,
        externalProductId: dto.id,
        name: dto.title,
        category: dto.category_name || 'General',
        price: dto.price || 0,
        currency: dto.currency || 'VND',
        thumbnailUrl: dto.main_image_url || '',
        affiliateLink: dto.affiliate_url || '',
        commissionRate: dto.commission_rate || 0,
        salesCount: dto.sales_count || 0,
        rating: dto.rating || 5,
        rawData: dto.raw_data || null,
        isActive: true,
      });
    }

    const savedProduct = await this.productRepo.save(product);

    // Create time-series snapshot record
    const snapshot = this.snapshotRepo.create({
      productId: savedProduct.id,
      salesCount: savedProduct.salesCount,
      price: savedProduct.price,
      videoViews,
      videoCount,
    });
    const savedSnapshot = await this.snapshotRepo.save(snapshot);

    return { product: savedProduct, snapshot: savedSnapshot };
  }

  /**
   * Save or update TikTok video stats
   */
  async recordVideoStats(
    productId: string,
    stats: TiktokVideoStatDto[],
  ): Promise<void> {
    if (!stats || !stats.length) return;

    for (const item of stats) {
      const statEntity = this.videoStatRepo.create({
        productId,
        externalVideoId: item.video_id,
        views: item.views,
        likes: item.likes,
        shares: item.shares,
        comments: item.comments,
      });
      await this.videoStatRepo.save(statEntity);
    }
  }

  /**
   * Get paginated products list with filtering and search
   */
  async findAll(query: QueryProductsDto) {
    const {
      platform,
      category,
      search,
      page = 1,
      limit = 20,
      sortBy = 'salesCount',
      sortOrder = 'DESC',
    } = query;

    const qb = this.productRepo.createQueryBuilder('product');

    if (platform) {
      qb.andWhere('product.platform = :platform', { platform });
    }

    if (category) {
      qb.andWhere('LOWER(product.category) LIKE LOWER(:category)', {
        category: `%${category}%`,
      });
    }

    if (search) {
      qb.andWhere(
        '(LOWER(product.name) LIKE LOWER(:search) OR LOWER(product.category) LIKE LOWER(:search))',
        { search: `%${search}%` },
      );
    }

    // Include latest trend score
    qb.leftJoinAndSelect('product.trendScores', 'trendScore');

    const validSortFields: Record<string, string> = {
      salesCount: 'product.salesCount',
      price: 'product.price',
      rating: 'product.rating',
      createdAt: 'product.createdAt',
      updatedAt: 'product.updatedAt',
    };

    const orderColumn = validSortFields[sortBy] || 'product.salesCount';
    qb.orderBy(orderColumn, sortOrder.toUpperCase() as 'ASC' | 'DESC');

    const skip = (page - 1) * limit;
    qb.skip(skip).take(limit);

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

  /**
   * Get single product details by ID
   */
  async findById(id: string): Promise<Product> {
    const product = await this.productRepo.findOne({
      where: { id },
      relations: {
        snapshots: true,
        videoStats: true,
        trendScores: true,
      },
    });

    if (!product) {
      throw new NotFoundException(`Product with ID "${id}" not found`);
    }

    return product;
  }

  /**
   * Get snapshot history of a single product
   */
  async getProductHistory(id: string, limit = 50): Promise<ProductSnapshot[]> {
    const product = await this.productRepo.findOne({ where: { id } });
    if (!product) {
      throw new NotFoundException(`Product with ID "${id}" not found`);
    }

    return this.snapshotRepo.find({
      where: { productId: id },
      order: { capturedAt: 'DESC' },
      take: limit,
    });
  }

  /**
   * Get distinct list of categories
   */
  async getCategories(): Promise<string[]> {
    const results = await this.productRepo
      .createQueryBuilder('p')
      .select('DISTINCT(p.category)', 'category')
      .where('p.category IS NOT NULL')
      .getRawMany();

    return results.map((r) => r.category);
  }
}
